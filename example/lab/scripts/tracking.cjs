const assert = require('node:assert/strict');
const { wait, ids, checkOrder } = require('./checks.cjs');
const { point } = require('./pointer.cjs');

// A settled rectangle alone can miss one frame in an old scroll coordinate space.
async function tracking(page, lab, scenario, log) {
  const n = 100000;
  const { open, read, action, clear, until, stats, rest } = lab;
  for (const which of [
    'flat',
    'section',
    'flash',
    'legend',
    'live',
    'live-source'
  ]) {
    const row = which === 'live-source';
    const route = row ? 'live' : which;
    const mixed = route === 'live';
    await scenario('tracking/' + which, async () => {
      await open({ route, count: n, motionMode: process.env.MOTION });
      await clear();
      const key = mixed ? (row ? 6 : 0) : 2;
      const start = await point(page, 'card-' + key);
      if (mixed) {
        if (row) await action('begin', 'next', 2);
        else await action('begin', 'today', 0);
        await wait(140);
        await action('moveAt', 165, 315);
      } else await action('begin', 2);
      await until(s => s.driver.phase === 'dragging', 'pickup');
      await wait(380);
      const heldAt = await point(page, 'card-' + key);
      await page.mouse.move(heldAt.x, heldAt.y);
      await page.evaluate(id => {
        const selector = '[data-testid="card-' + id + '"]';
        const original = document.querySelector(selector);
        const box = original.getBoundingClientRect();
        const log = [];
        window.holds = log;
        const sample = t => {
          if (window.holds !== log) return;
          const nodes = document.querySelectorAll(selector);
          const b = nodes[0]?.getBoundingClientRect();
          const hit = document.elementFromPoint(
            box.x + box.width * 0.5,
            box.y + box.height * 0.5
          );
          log.push([
            Math.round(t),
            b ? b.top - box.top : null,
            nodes.length,
            nodes[0] === original,
            original.contains(hit)
          ]);
          requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      }, key);
      let held;
      let samples;
      try {
        for (let i = 0; i < 8; i++) {
          await page.mouse.wheel(0, 83);
          await wait(45);
        }
        await wait(180);
        const wheel = await read();
        log('wheel-active', {
          route,
          offset: mixed ? wheel.driver.offset : wheel.driver.scrollOffset
        });
        for (const target of [10000, 50004, 99996, 2, 65000, 22000, 0]) {
          if (mixed) await action('scrollTo', target);
          else await action('scrollToIndex', target);
          if (!mixed)
            await until(
              s => s.driver.visible.includes(target),
              'jump ' + target,
              8000
            );
          else
            await page
              .getByTestId('card-' + (target + 4))
              .waitFor({ state: 'visible', timeout: 6600 });
          await wait(230);
        }
        held = await read({ track: [key] });
      } finally {
        samples = await page.evaluate(() => {
          const data = window.holds;
          window.holds = null;
          return data;
        });
        await action('cancel');
      }
      const result = await rest(0);
      const errors = samples.filter(
        ([, dy, count, same, hit]) =>
          dy == null || Math.abs(dy) > 1.1 || count !== 1 || !same || !hit
      );
      const worst = Math.max(...samples.map(s => Math.abs(s[1])));
      log('held-frames', {
        route,
        start,
        heldAt,
        ...stats(held),
        frames: samples.length,
        errors: errors.length,
        worst,
        first: errors.slice(0, 10),
        actor: held.tracked[key],
        samples
      });
      assert.equal(held.tracked[key].unmount, 0);
      assert.equal(held.driver.phase, 'dragging');
      assert.equal(result.driver.phase, 'idle');
      assert.ok(held.peak < 512);
      assert.equal(
        errors.length,
        0,
        'unexpected motion ' + JSON.stringify(errors.slice(0, 3))
      );
      const groups = mixed
        ? [ids(4), ids(n, 4)]
        : route === 'section'
          ? [ids(n / 2), [], ids(n / 2, n / 2)]
          : [ids(n)];
      checkOrder(result, groups);
    });
  }
}
module.exports = { tracking };
