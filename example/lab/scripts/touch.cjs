const assert = require('node:assert/strict');
const { wait, ids, reorder, checkOrder } = require('./checks.cjs');
const { point } = require('./pointer.cjs');

async function touchTests(page, lab, scenario, log) {
  const { open, read, clear, stats } = lab;
  const touch = await page.context().newCDPSession(page);
  const send = (type, at) =>
    touch.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: at
        ? [{ ...at, radiusX: 2, radiusY: 2, force: 1, id: 0 }]
        : []
    });
  const pos = i => point(page, 'card-' + i, 0.35, 0.5);
  async function gesture(a, b, { long = true, cancel = false, gap } = {}) {
    await send('touchStart', a);
    await wait(long ? 320 : 20);
    if (long) log('activation', { phase: (await read()).driver.phase });
    const n = long ? 15 : 6;
    for (let i = 1; i <= n; i++) {
      await send('touchMove', {
        x: a.x + ((b.x - a.x) * i) / n,
        y: a.y + ((b.y - a.y) * i) / n
      });
      await wait(long ? 19 : 8);
    }
    await wait(long ? 110 : 25);
    const held = await read({ track: [0] });
    if (gap) {
      await send('touchMove', gap);
      await wait(180);
      const { driver, changes } = await read();
      assert.equal(driver.phase, 'dragging');
      assert.equal(driver.toSection, held.driver.toSection);
      assert.equal(driver.toIndex, held.driver.toIndex);
      assert.equal(changes.length, 0);
    }
    await send(cancel ? 'touchCancel' : 'touchEnd');
    await wait(680);
    const end = await read({ track: [0], verify: true });
    log('touch', {
      held: held.driver.phase,
      target: held.driver.toIndex,
      ...stats(end),
      actor: end.tracked[0]
    });
    return { held, end };
  }
  try {
    for (const route of [
      'grid',
      'flat',
      'section',
      'flash',
      'legend',
      'board',
      'live',
      'pair'
    ]) {
      await scenario('touch/' + route, async () => {
        await open({ route, count: route === 'grid' ? 12 : 10000 });
        await page.getByTestId('press-0').tap({ timeout: 2000 });
        await wait(80);
        assert.equal(
          await page.getByTestId('press-0').getAttribute('aria-checked'),
          'true'
        );
        await clear();
        // The middle section can wrap across the first row's old position.
        const expected = { board: 7, live: 5, pair: 10002 }[route] ?? 4;
        const { held, end } = await gesture(await pos(0), await pos(expected));
        assert.equal(
          held.driver.phase,
          'dragging',
          'long press did not turn into a drag'
        );
        assert.equal(end.changes.length, 1);
        assert.equal(end.changes[0].key, '0');
        assert.equal(end.driver.phase, 'idle');
        assert.equal(end.valid, true);
        if (['board', 'live', 'pair'].includes(route))
          assert.equal(end.changes[0].toSection, 'next');
        else {
          const n = route === 'grid' ? 12 : 10000;
          checkOrder(
            end,
            route === 'section'
              ? [reorder(ids(5000), 0, 4), [], ids(5000, 5000)]
              : [reorder(ids(n), 0, 4)]
          );
        }
        assert.equal(
          await page
            .getByTestId('press-0')
            .getAttribute('aria-checked', { timeout: 1400 }),
          'true'
        );
      });
      if (['board', 'live', 'pair'].includes(route)) {
        await scenario('touch-gap/' + route, async () => {
          await open({ route, count: 10000 });
          await clear();
          const a = await pos(0);
          const b = await pos({ board: 7, live: 5, pair: 10001 }[route]);
          const gap =
            route === 'pair'
              ? await point(page, 'transfer', 0.5, 0.6)
              : await point(page, 'transfer-header-next');
          for (const cancel of [true, false]) {
            const { held, end } = await gesture(a, b, { gap, cancel });
            assert.equal(held.driver.toSection, 'next');
            assert.equal(held.driver.toIndex, 1);
            assert.equal(end.driver.phase, 'idle');
            assert.equal(end.valid, true);
            assert.equal(end.changes.length, cancel ? 0 : 1);
            if (!cancel) {
              assert.equal(end.changes[0].toSection, 'next');
              assert.equal(end.changes[0].toIndex, 1);
            }
          }
        });
      }
      if (route === 'grid' || route === 'board') continue;
      await scenario('touch-scroll/' + route, async () => {
        await open({ route, count: 10000 });
        await clear();
        const a = await pos(route === 'live' ? 8 : 5);
        const b = await pos(route === 'live' ? 5 : 1);
        const { end } = await gesture(a, b, { long: false });
        const offset =
          end.driver.scrollOffset ??
          end.driver.panes?.[0]?.offset ??
          end.driver.offset;
        assert.equal(end.changes.length, 0);
        assert.equal(end.driver.phase, 'idle');
        assert.ok(offset > 60, 'normal quick swipe did not scroll ' + offset);
      });
    }
    await scenario('touch-cancel/grid', async () => {
      await open({ route: 'grid', count: 12 });
      await clear();
      const { held, end } = await gesture(await pos(0), await pos(5), {
        cancel: true
      });
      assert.equal(held.driver.phase, 'dragging');
      assert.equal(end.changes.length, 0);
      assert.equal(end.driver.phase, 'idle');
      checkOrder(end, [ids(12)]);
    });
  } finally {
    await touch.detach();
  }
}
module.exports = { touchTests };
