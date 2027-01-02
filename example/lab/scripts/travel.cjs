const assert = require('node:assert/strict');
const { wait, ids, reorder, checkOrder } = require('./checks.cjs');
const { rect, difference } = require('./resilience.cjs');

function summary(values) {
  const sorted = values.slice().sort((a, b) => a - b);
  const p = q => sorted[Math.max(0, Math.ceil(q * sorted.length) - 1)];
  return {
    frames: sorted.length,
    p50: p(0.5),
    p95: p(0.95),
    p99: p(0.99),
    max: p(1),
    over25: sorted.filter(n => n > 25).length
  };
}

async function travel(lab, run, scenario, log, page) {
  const { open, clear, action, rest, read, stats, until } = lab;
  for (const name of [
    'standard',
    'stationary',
    'rtl',
    'zero',
    'busy',
    'control'
  ]) {
    await scenario('travel/' + name, async () => {
      const count = 12;
      const n = Number(process.env.TRIPS ?? 10);
      const fixture = {
        route: 'grid',
        count,
        traceColor: true,
        rtl: name === 'rtl',
        mode: name === 'control' ? 'control' : 'handoff',
        duration: name === 'zero' ? 0 : 250
      };
      await open(fixture);
      const start = await read({ track: [0, 8] });
      const [a, b] = [rect(start, 0), rect(start, 8)];
      log('origin', { a, b, fixture, n });
      let data = ids(count);
      if (page)
        await page.evaluate(() => {
          const card = document.querySelector('[data-testid="card-0"]');
          const samples = [];
          window.travel = samples;
          const sample = now => {
            if (window.travel !== samples) return;
            const box = card.getBoundingClientRect();
            samples.push([now, box.x, box.y, card.isConnected]);
            requestAnimationFrame(sample);
          };
          requestAnimationFrame(sample);
        });
      await wait(550);
      await run({ op: 'frames', active: true });
      for (let i = 0; i < n; i++) {
        const [from, to] = i % 2 ? [8, 0] : [0, 8];
        await clear();
        if (name === 'stationary') {
          await action('begin', from);
          await until(s => s.driver.phase === 'dragging', 'pickup');
          await action('moveTo', to);
          await wait(400);
          await action('release');
        } else await action('drag', from, to);
        if (name === 'busy') {
          await wait(90);
          await run({ op: 'stall', ms: 330 });
        }
        const result = await rest();
        data = reorder(data, from, to);
        const box = rect(result, 0);
        const error = difference(box, to ? b : a);
        log('trip', { i, from, to, box, error, ...stats(result) });
        assert.ok(error <= 1.05, 'wrong resting coordinates ' + error);
        assert.equal(
          result.totals.renderItem + result.totals.body + result.totals.unmount,
          0
        );
        assert.equal(result.changes[0].key, '0');
        checkOrder(result, [data]);
        await wait(100);
      }
      const gaps = await run({ op: 'frames', active: false });
      log('timing', { ...summary(gaps), gaps });
      if (page) {
        const samples = await page.evaluate(() => {
          const s = window.travel;
          window.travel = null;
          return s;
        });
        let previous = 0;
        let traversals = 0;
        const flags = [];
        for (const [t, x, y, connected] of samples) {
          const dx = (x - a.x) / (b.x - a.x);
          const lineError = Math.abs(y - a.y - dx * (b.y - a.y));
          const dir = traversals % 2 ? -1 : 1;
          // Allow a subpixel remainder after crossing the destination threshold.
          if (
            !connected ||
            lineError > 1.25 ||
            dx < -0.006 ||
            dx > 1.006 ||
            (dx - previous) * dir < -0.006
          ) {
            flags.push({ t, x, y, lineError, previous, traversals });
          }
          if (dir > 0 ? dx >= 0.996 : dx <= 0.004) traversals++;
          previous = dx;
        }
        log('trajectory', {
          frames: samples.length,
          traversals,
          flags: flags.slice(0, 12),
          samples
        });
        assert.equal(traversals, n);
        assert.equal(
          flags.length,
          0,
          'unexpected motion ' + JSON.stringify(flags[0])
        );
      }
    });
  }
}
module.exports = { travel, summary };
