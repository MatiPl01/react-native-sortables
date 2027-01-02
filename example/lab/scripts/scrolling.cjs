const assert = require('node:assert/strict');
const { wait, ids, checkOrder, reorder } = require('./checks.cjs');
const { point, drag } = require('./pointer.cjs');

async function scrolling(page, lab, scenario, log) {
  const count = 100000;
  const { open, clear, read, rest, action, stats } = lab;
  for (const route of ['flat', 'section', 'flash', 'legend']) {
    await scenario('continuous/' + route, async () => {
      await open({ route, count, motionMode: process.env.MOTION });
      await page.getByTestId('press-2').click({ timeout: 4000 });
      await wait(140);
      await clear();
      const a = await point(page, 'card-2', 0.5);
      const holder = await page.getByTestId('list').boundingBox();
      const b = { x: a.x, y: holder.y + holder.height - 31 };
      let held;
      await drag(page, a, b, 240, async () => {
        const samples = await page.evaluate(
          async ({ y, ms }) => {
            const selector = '[data-testid="card-2"]';
            const original = document.querySelector(selector);
            const start = performance.now();
            const frames = [];
            await new Promise(resolve => {
              function sample(t) {
                const set = document.querySelectorAll(selector);
                const card = set[0];
                const box = card?.getBoundingClientRect();
                const hit =
                  box && document.elementFromPoint(box.x + box.width * 0.5, y);
                frames.push([
                  t - start,
                  set.length,
                  original === card,
                  !!card?.contains(hit),
                  box ? box.top + box.height / 2 - y : null
                ]);
                if (t - start >= ms) resolve();
                else requestAnimationFrame(sample);
              }
              requestAnimationFrame(sample);
            });
            return frames;
          },
          { y: b.y, ms: Number(process.env.EDGE_MS ?? 6000) }
        );
        held = await read({ track: [2] });
        const gaps = samples.map(s => Math.abs(s[4])).sort((a, b) => a - b);
        const worst = gaps.at(-1);
        const p95 = gaps[Math.floor(gaps.length * 0.95)];
        const missing = samples.filter(
          s => s[1] !== 1 || !s[2] || !s[3] || s[4] === null
        );
        log('follow', {
          ...stats(held),
          duration: samples.at(-1)[0],
          frames: samples.length,
          worst,
          p95,
          missing: missing.length,
          heldKey: held.tracked[2],
          to: held.driver.toIndex,
          samples
        });
        assert.equal(held.driver.phase, 'dragging');
        assert.equal(held.changes.length, 0);
        assert.equal(held.tracked[2].unmount + held.tracked[2].renderItem, 0);
        assert.equal(
          missing.length,
          0,
          'lost the pressed card ' + JSON.stringify(missing.slice(0, 2))
        );
        assert.ok(
          held.driver.scrollOffset > 400,
          'continuous drag did not scroll enough'
        );
        assert.ok(held.peak < 512);
        assert.ok(worst <= 1.1, 'card drifted while held ' + worst);
        // Edge scrolling can advance between the last held sample and lift.
        // Use the browser offset at pointerup as the baseline for the commit.
        await page.evaluate(() => {
          const list = [
            ...document.querySelectorAll('[data-testid="list"] *')
          ].find(el => el.scrollTop > 0);
          window.releaseOffset = null;
          window.addEventListener(
            'pointerup',
            () => {
              window.releaseOffset = list.scrollTop;
            },
            { capture: true, once: true }
          );
        });
      });
      const end = await rest();
      const to = end.changes[0].toIndex;
      const releaseOffset = await page.evaluate(() => window.releaseOffset);
      log('continuous-drop', {
        ...stats(end),
        tracked: end.tracked[2],
        to,
        releaseOffset
      });
      assert.ok(
        releaseOffset > 0 &&
          Math.abs(releaseOffset - end.driver.scrollOffset) <= 1,
        'viewport moved after pointerup'
      );
      assert.equal(end.changes[0].key, '2');
      assert.equal(end.tracked[2].unmount, 0);
      const rows =
        route === 'section'
          ? [reorder(ids(count / 2), 2, to), [], ids(count / 2, count / 2)]
          : [reorder(ids(count), 2, to)];
      checkOrder(end, rows);
      const input = page.getByTestId('press-2');
      assert.equal(
        await input.getAttribute('aria-checked', { timeout: 1400 }),
        'true'
      );
      const tail = await read();
      assert.equal(tail.driver.scrollOffset, end.driver.scrollOffset);
      await action('scrollToIndex', 0);
    });
  }
  await scenario('continuous/live-tail', async () => {
    await open({ route: 'live', count });
    await action('scrollTo', count - 1);
    await wait(560);
    const source = await point(page, 'card-0');
    const holder = await page.getByTestId('transfer').boundingBox();
    const target = {
      x: holder.x + holder.width / 2,
      y: holder.y + holder.height - 10
    };
    await clear();
    await drag(page, source, target, 1200, async () => {
      const held = await read({ track: [0] });
      log('incoming-tail', { ...held.driver, box: held.rectangles[0] });
      assert.equal(held.driver.toIndex, count);
    });
    const end = await rest();
    log('tail-drop', { ...stats(end), rect: end.rectangles[0] });
    checkOrder(end, [[1, 2, 3], ids(count, 4).concat(0)]);
    assert.equal(end.tracked[0].unmount, 0);
    const row = await point(page, 'card-0');
    assert.ok(row.y < holder.y + holder.height && row.y > holder.y);
    await clear();
    const previous = 'card-' + (count + 3);
    await drag(page, row, await point(page, 'card-1'), 260, async () => {
      const replacement = await point(page, previous);
      log('live-source-tail', { row, replacement });
      assert.ok(
        Math.abs(replacement.y - row.y) < 1,
        'empty last row while dragging'
      );
    });
    const back = await rest();
    log('tail-return', { ...stats(back), rect: back.rectangles[0] });
    assert.equal(back.changes[0].key, '0');
    assert.equal(back.changes[0].toSection, 'today');
    assert.equal(back.tracked[0].unmount, 0);
    assert.ok(
      Math.abs((await point(page, previous)).y - row.y) < 1,
      'tail moved on release'
    );
  });
}
module.exports = { scrolling };
