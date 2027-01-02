const assert = require('node:assert/strict');
const { wait, ids, reorder, checkOrder } = require('./checks.cjs');
const { summary } = require('./travel.cjs');
const { rect, difference } = require('./resilience.cjs');

// Used on every platform. Avoid reading full data or layout on a movement frame.
async function sustained(lab, run, scenario, log) {
  const { open, clear, action, rest, read, until, stats } = lab;
  const frames = active => run({ op: 'frames', active });
  const n = Number(process.env.ITEMS || 100000);
  const rounds = Number(process.env.PASSES || 3);
  const crossings = Number(process.env.CROSSINGS || 240);
  for (const route of ['grid', 'flat', 'section', 'flash', 'legend']) {
    await scenario('threshold/' + route, async () => {
      await open({
        route,
        count: route === 'grid' ? 100 : n,
        motionMode: process.env.MOTION
      });
      await clear();
      const origin = await read({ track: [1, 4] });
      await action('begin', 1);
      await until(s => s.driver.phase === 'dragging', 'pickup');
      await frames(true);
      for (let i = 0; i < crossings; i++) {
        await action('moveTo', i % 2 === 0 ? 4 : 1);
        await wait(21);
      }
      await action('moveTo', 4);
      await wait(220);
      const held = await read({ track: [1] });
      const gaps = await frames(false);
      log('thresholds', {
        route,
        crossings,
        ...stats(held),
        active: held.tracked[1],
        ...summary(gaps),
        motion: process.env.MOTION ?? 'top',
        gaps
      });
      assert.equal(held.driver.phase, 'dragging');
      assert.equal(held.driver.toIndex, 4);
      assert.equal(held.changes.length, 0);
      assert.equal(held.revision, 0);
      assert.equal(held.tracked[1].renderItem, 0);
      assert.equal(held.tracked[1].unmount, 0);
      assert.ok(
        difference(rect(origin, 4), rect(held, 1)) < 1.1,
        'wrong preview position'
      );
      await action('release');
      const end = await rest();
      log('threshold-end', { route, ...stats(end), active: end.tracked[1] });
      assert.ok(
        difference(rect(origin, 4), rect(end, 1)) < 1.1,
        'wrong drop position'
      );
      assert.equal(end.revision, 1);
      assert.equal(end.tracked[1].unmount, 0);
      const count = route === 'grid' ? 100 : n;
      const split = Math.ceil(count / 2);
      checkOrder(
        end,
        route === 'section'
          ? [reorder(ids(split), 1, 4), [], ids(count - split, split)]
          : [reorder(ids(count), 1, 4)]
      );
    });
    if (route === 'grid') continue;
    for (const mode of ['top', 'transform']) {
      await scenario('profile/' + route + '/' + mode, async () => {
        for (let i = 0; i < rounds; i++) {
          await open({ route, count: n, motionMode: mode });
          await clear();
          const first = await read({ track: [2] });
          await action('begin', 2);
          await until(s => s.driver.phase === 'dragging', 'pickup');
          await frames(true);
          const header = route === 'section' ? 34 : 0;
          const delta = 480 - 30 - 2.5 * 62 - header;
          await action('moveBy', delta);
          await wait(Number(process.env.HOLD_MS ?? 3800));
          const held = await read({ track: [2] });
          await action('moveBy', -110);
          await wait(150);
          await action('release');
          const result = await rest();
          const gaps = await frames(false);
          const box = rect(held, 2);
          const distance = Math.abs(rect(first, 2).y + delta - box.y);
          const finalSlot = result.changes[0].toIndex;
          const finalError = Math.abs(
            rect(first, 2).y +
              (finalSlot - 2) * 62 -
              result.driver.scrollOffset -
              rect(result, 2).y
          );
          log('profile', {
            route,
            mode,
            i,
            distance,
            finalError,
            held: held.driver.scrollOffset,
            ...stats(result),
            active: result.tracked[2],
            ...summary(gaps),
            gaps
          });
          assert.ok(held.driver.scrollOffset > 450);
          assert.equal(result.changes[0].key, '2');
          assert.equal(result.tracked[2].unmount, 0);
          assert.ok(result.peak < 512);
          assert.ok(finalError <= 1.1, 'incorrect resting row ' + finalError);
          const split = Math.ceil(n / 2);
          checkOrder(
            result,
            route === 'section'
              ? [reorder(ids(split), 2, finalSlot), [], ids(n - split, split)]
              : [reorder(ids(n), 2, finalSlot)]
          );
        }
      });
    }
  }
}
module.exports = { sustained };
