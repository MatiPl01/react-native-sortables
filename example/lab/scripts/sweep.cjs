const assert = require('node:assert/strict');
const { wait, ids, reorder, checkOrder } = require('./checks.cjs');
const { summary } = require('./travel.cjs');
const { rect, difference } = require('./resilience.cjs');
const { gfx } = require('./gfx.cjs');

// A controller-only comparison for separating drag work from touch injection.
// One command per new diagonal slot. Do not query the native view tree while moving.
async function sweep(lab, run, scenario, log) {
  const { open, read, clear, action, until, stats } = lab;
  const frames = active => run({ op: 'frames', active });
  const rounds = Number(process.env.PASSES ?? 3);
  const measure = process.argv[2] === 'android' && process.env.GFX === '1';
  for (const columns of (process.env.COLUMNS_LIST ?? '4,10,20')
    .split(',')
    .map(Number)) {
    const count = columns ** 2;
    await scenario('sweep/' + count, async () => {
      const modes =
        process.env.CLOCK === 'both'
          ? [false, true, true, false]
          : process.env.CLOCK === 'reverse'
            ? [true, false, false, true]
            : [process.env.CLOCK === 'batch'];
      for (const [block, previewClock] of modes.entries()) {
        await open({
          route: 'grid',
          count,
          columns,
          duration: 160,
          previewClock
        });
        const before = await read({ track: [0, count - 1] });
        const first = rect(before, 0),
          last = rect(before, count - 1);
        let order = ids(count);
        if (measure) gfx(true);
        for (let i = 0; i < rounds * 2; i++) {
          const forward = i % 2 === 0;
          const src = forward ? 0 : count - 1;
          const dst = forward ? count - 1 : 0;
          await clear();
          await frames(true);
          await action('begin', src);
          for (let j = 1; j < columns; j++) {
            const index = (columns + 1) * j;
            await action('moveTo', forward ? index : count - 1 - index);
            await wait(Math.max(0, 560 / (columns - 1) - 10));
          }
          await wait(125);
          await action('release');
          await until(
            s => s.driver.phase === 'idle' && s.changes.length > 0,
            'complete span'
          );
          await wait(130);
          const gaps = await frames(false);
          const result = await read({ track: [0], verify: true });
          const error = difference(rect(result, 0), forward ? last : first);
          log('sweep', {
            count,
            i,
            block,
            previewClock,
            forward,
            error,
            ...stats(result),
            ...summary(gaps),
            gaps
          });
          assert.equal(result.changes.length, 1);
          assert.equal(result.changes[0].key, '0');
          assert.equal(result.totals.renderItem, 0);
          assert.equal(result.totals.body, 0);
          assert.equal(result.totals.unmount, 0);
          assert.ok(error < 1.1, 'wrong resting coordinates');
          order = reorder(order, src, dst);
          checkOrder(result, [order]);
        }
        if (measure)
          log('gfx', {
            count,
            block,
            previewClock,
            trips: rounds * 2,
            ...gfx()
          });
      }
    });
  }
}
module.exports = { sweep };
