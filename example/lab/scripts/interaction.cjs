const assert = require('node:assert/strict');
const { wait, ids, checkOrder, reorder } = require('./checks.cjs');
const { point, drag } = require('./pointer.cjs');

async function interactions(page, lab, scenario, log) {
  const { open, read, action, rest, clear, stats } = lab;
  async function checked(id) {
    const value = await page
      .getByTestId('press-' + id)
      .getAttribute('aria-checked', { timeout: 1500 });
    assert.equal(value, 'true', 'check mark did not follow card ' + id);
  }
  async function check(id) {
    await page.getByTestId('press-' + id).click({ timeout: 2000 });
    await wait(100);
    await checked(id);
  }
  const pos = id => point(page, 'card-' + id);
  await scenario('interaction/layout-budget', async () => {
    const count = 400;
    await open({ route: 'grid', count, columns: 20 });
    await clear();
    // Measure the actual private wrappers and restore the test hooks before
    // reading final rectangles. RNGH can still measure its own container.
    await page.evaluate(() => {
      window.reads = 0;
      const wrappers = Array.from(
        document.querySelectorAll('[data-testid^="grid-"]')
      );
      window.unwatch = () => {
        for (const node of wrappers) delete node.getBoundingClientRect;
        return { count: wrappers.length, reads: window.reads };
      };
      for (const node of wrappers) {
        const measure = node.getBoundingClientRect.bind(node);
        node.getBoundingClientRect = () => {
          window.reads++;
          return measure();
        };
      }
    });
    let budget;
    try {
      await action('drag', 0, count - 1);
      await lab.until(
        s => s.revision === 1 && s.driver.phase === 'idle',
        'exact accepted order'
      );
    } finally {
      budget = await page.evaluate(() => window.unwatch());
    }
    const end = await rest();
    log('wrapper-reads', { ...budget, ...stats(end) });
    checkOrder(end, [reorder(ids(count), 0, count - 1)]);
    assert.equal(end.totals.body, 0);
    assert.equal(budget.count, count);
    assert.equal(
      budget.reads,
      0,
      'accepted drops should skip wrapper measurements'
    );
  });
  await scenario('interaction/state', async () => {
    await open({ route: 'live', count: 100000 });
    await check(0);
    for (const move of [
      ['today', 0, 'next', 1],
      ['next', 1, 'today', 1]
    ]) {
      await clear();
      await action('drag', ...move);
      const end = await rest();
      log('state', { ...stats(end), tracked: end.tracked[0] });
      assert.equal(end.tracked[0].mount + end.tracked[0].unmount, 0);
      await checked(0);
    }
    await check(4);
    await clear();
    await action('drag', 'next', 0, 'today', 0);
    const result = await rest();
    await checked(4);
    assert.equal(result.changes[0].key, '4');
  });
  await scenario('interaction/scroll', async () => {
    await open({ route: 'live', count: 100000 });
    const start = await pos(0);
    await check(0);
    const rows = [523, 40123, 99997, 4, 0];
    for (const index of rows) {
      await action('scrollTo', index);
      await wait(400);
      const actual = await pos(0);
      const d = Math.hypot(start.x - actual.x, start.y - actual.y);
      const mid = await read({ detail: false, track: [0] });
      const loc = await pos(index + 4);
      log('scroll-position', {
        index,
        start,
        actual,
        d,
        loc,
        offset: mid.driver.offset,
        peak: mid.peak
      });
      assert.ok(d < 1.01, 'sticky grid drift at rest ' + d);
      assert.ok(loc.y > 258 && loc.y < 566, 'target not visible at ' + index);
      assert.ok(mid.peak < 512);
      await checked(0);
    }
    await page.evaluate(() => {
      const card = document.querySelector('[data-testid="card-0"]');
      const y = card.getBoundingClientRect().top;
      window.deltas = [];
      window.watch = true;
      function measure() {
        window.deltas.push(card.getBoundingClientRect().top - y);
        if (window.watch) requestAnimationFrame(measure);
      }
      requestAnimationFrame(measure);
    });
    await page.mouse.move(186, 430);
    for (let i = 0; i < 15; i++) {
      await page.mouse.wheel(0, 89);
      await wait(25);
    }
    await wait(360);
    const deltas = await page.evaluate(() => {
      window.watch = false;
      return window.deltas;
    });
    const worst = Math.max(...deltas.map(Math.abs));
    const after = await read();
    log('scroll-frames', { deltas, worst, offset: after.driver.offset });
    assert.ok(
      after.driver.offset > 300,
      'wheel did not reach nested scroll surface'
    );
    assert.ok(worst <= 1, 'grid shifted during wheel by ' + worst);
  });
  await scenario('interaction/drag-scroll', async () => {
    await open({ route: 'live', count: 100000 });
    await check(0);
    await clear();
    await action('scrollTo', 70000);
    await wait(400);
    const target = await pos(70004);
    const source = await pos(0);
    const before = (await read()).driver.offset;
    let offset;
    await drag(page, source, target, 120, async () => {
      const current = await read();
      offset = current.driver.offset;
      log('distant-hold', { before, offset, driver: current.driver });
    });
    const end = await rest();
    log('distant-transfer', { ...stats(end), target, tracked: end.tracked[0] });
    assert.equal(end.changes[0].toSection, 'next');
    // The pointer crosses the edge zone. Compare to the actual scroll offset at release.
    const expected = Math.floor(70000.5 + (offset - before) / 52);
    assert.equal(end.changes[0].toIndex, expected);
    assert.equal(end.tracked[0].unmount, 0);
    await checked(0);
    await clear();
    await drag(page, await pos(0), await pos(2));
    const back = await rest();
    log('distant-return', { ...stats(back), tracked: back.tracked[0] });
    assert.equal(back.changes[0].key, '0');
    assert.equal(back.changes[0].toSection, 'today');
    assert.equal(back.tracked[0].unmount, 0);
    await checked(0);
  });
  await scenario('interaction/editing', async () => {
    await open({ route: 'grid', count: 12, editable: true });
    const field = page.getByTestId('edit-1');
    await field.fill('custom');
    await clear();
    await drag(page, await pos(0), await pos(4));
    await wait(600);
    const end = await read({ track: [1] });
    log('editing-gesture', { ...stats(end), value: await field.inputValue() });
    assert.equal(await field.inputValue(), 'custom');
    assert.equal(end.totals.unmount, 0);
    await field.blur();
  });
  for (const progress of [80, 250, 450]) {
    await scenario('interaction/drop-press-' + progress, async () => {
      await open({ route: 'grid', count: 12, duration: 800 });
      await clear();
      const a = await pos(0);
      const b = await pos(7);
      await drag(page, a, { x: b.x + 43, y: b.y + 34 }, 10);
      await wait(progress);
      const live = await read({ detail: true });
      const hit = await point(page, 'press-0', 0.5, 0.5);
      await page.mouse.move(hit.x, hit.y);
      await page.mouse.down();
      await wait(90);
      await page.mouse.up();
      const result = await rest();
      log('drop-press', {
        progress,
        atPress: live.driver.phase,
        hit,
        ...stats(result)
      });
      assert.equal(live.driver.phase, 'settling');
      assert.equal(
        result.tracked[0].press,
        1,
        'moving checkbox missed the press'
      );
      await checked(0);
      checkOrder(result, [reorder(ids(12), 0, 7)]);
    });
  }
}
module.exports = { interactions };
