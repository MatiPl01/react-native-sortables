const assert = require('node:assert/strict');
const { wait, ids, checkOrder } = require('./checks.cjs');

async function soak(lab, run, scenario, log, page) {
  const count = Number(process.env.ITEMS || 100000);
  const rounds = Number(process.env.ROUNDS || 10);
  const { open, read, clear, action, until, rest, stats } = lab;
  for (const route of ['flat', 'section', 'flash', 'legend']) {
    await scenario('soak/' + route, async () => {
      await open({
        route,
        count,
        duration: 90,
        motionMode: process.env.MOTION
      });
      const split = Math.ceil(count / 2);
      const buckets =
        route === 'section'
          ? [ids(split), [], ids(count - split, split)]
          : [ids(count)];
      const locate = index => {
        let i = index;
        for (let g = 0; g < buckets.length; g++) {
          if (i < buckets[g].length) return [g, i];
          i -= buckets[g].length;
        }
        throw new Error('Bad index');
      };
      let from = 1;
      const start = await read({ track: [0, 1] });
      assert.equal(start.rectangles[0].length, 1);
      const firstTop =
        start.rectangles[0][0].y - (route === 'section' ? 34 : 0);
      for (let iteration = 0; iteration < rounds; iteration++) {
        const [src, local] = locate(from);
        const target =
          iteration % 2 === 0
            ? count - 5 - (iteration % 17)
            : 3 + (iteration % 13);
        const [dest, incoming] = locate(target);
        await clear();
        await action('begin', from);
        await until(
          s => s.driver.phase === 'dragging',
          'pickup after previous drop'
        );
        let releaseOffset;
        for (const i of [
          Math.floor(count * 0.33),
          Math.floor(count * 0.67),
          target
        ]) {
          await action('moveTo', i);
          await until(
            s => s.driver.visible.includes(i),
            'recycled window around ' + i,
            12000
          );
          await wait(100);
          const held = await read({ track: [1] });
          const d = held.driver;
          releaseOffset = d.scrollOffset;
          log('recycled', { iteration, i, ...stats(held) });
          assert.equal(
            held.tracked[1].unmount,
            0,
            'card disappeared crossing windows'
          );
          assert.equal(held.tracked[1].mount, 0, 'card remounted during drag');
          assert.equal(held.changes.length, 0);
          assert.equal(d.toIndex, i);
          assert.ok(
            d.activeTop > -1 && d.activeTop + 62 < d.viewportHeight + 1,
            'card outside viewport'
          );
          const nodes = held.rectangles[1];
          assert.equal(
            nodes.length,
            1,
            'expected one active native or DOM view'
          );
          const error = Math.abs(nodes[0].y - firstTop - d.activeTop);
          log('measured-position', {
            iteration,
            i,
            active: d.activeTop,
            firstTop,
            box: nodes[0],
            error
          });
          assert.ok(error <= 2, 'observed host vs driver drift ' + error);
          if (page) {
            const rect = await page.evaluate(() => {
              const nodes = document.querySelectorAll('[data-testid="card-1"]');
              const parent = document.querySelector('[data-testid="subject"]');
              if (!nodes.length) return null;
              const r = nodes[0].getBoundingClientRect();
              const hit = document.elementFromPoint(
                r.left + r.width / 2,
                r.top + r.height / 2
              );
              return {
                nodes: nodes.length,
                top: r.top - parent.getBoundingClientRect().top,
                hit: nodes[0].contains(hit),
                height: r.height
              };
            });
            assert.ok(rect, 'missing card node');
            log('held-rect', { iteration, i, active: d.activeTop, ...rect });
            assert.equal(rect.nodes, 1, 'duplicate active owner');
            assert.ok(
              Math.abs(rect.top - 3 - d.activeTop) < 1.1,
              'card did not track actual viewport'
            );
            assert.ok(rect.hit, 'dragged item obscured');
          }
        }
        if (iteration % 3 === 0) await run({ op: 'stall', ms: 100 });
        await action('release');
        const end = await rest();
        const [item] = buckets[src].splice(local, 1);
        buckets[dest].splice(incoming + (dest > src ? 1 : 0), 0, item);
        checkOrder(end, buckets);
        assert.equal(
          end.tracked[1].unmount,
          0,
          'active owner did not survive drop'
        );
        assert.equal(end.driver.retained.length, 0);
        log('cycle', { iteration, from, target, releaseOffset, ...stats(end) });
        assert.ok(
          Math.abs(end.driver.scrollOffset - releaseOffset) <= 1,
          'scroll jumped after release from ' +
            releaseOffset +
            ' to ' +
            end.driver.scrollOffset
        );
        assert.ok(end.peak < 512, 'mounted ' + end.peak + ' card bodies');
        from = target;
      }
    });
  }
}
module.exports = { soak };
