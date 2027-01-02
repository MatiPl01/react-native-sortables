const assert = require('node:assert/strict');
const { wait, ids, reorder, checkOrder } = require('./checks.cjs');
const { point, drag } = require('./pointer.cjs');

// Press the actual checkbox during a short drop. Keep the remaining motion
// smaller than the hit target so a miss is distinct from sliding off the button.
async function dropInput(page, lab, scenario, log) {
  const { open, read, clear, rest } = lab;
  for (const route of ['grid', 'flat', 'section', 'flash', 'legend']) {
    for (const overlap of [false, true]) {
      const mode = overlap ? 'through-commit' : 'during';
      await scenario('shortdrop/' + route + '/' + mode, async () => {
        const count = route === 'grid' ? 12 : 100000;
        await open({ route, count, duration: 160, nestedTap: true });
        await clear();
        const a = await point(page, 'card-0');
        const b = await point(page, 'card-4');
        await drag(page, a, { x: b.x, y: b.y + 7 }, 16, async () => {
          await page.evaluate(() => {
            document.addEventListener(
              'pointerup',
              () => {
                const start = performance.now();
                const node = document.querySelector('[data-testid="press-0"]');
                const event = event => ({
                  dt: performance.now() - start,
                  hit: node.contains(event.target)
                });
                const data = (window.shortDrop = {});
                document.addEventListener(
                  'pointerdown',
                  e => (data.down = event(e)),
                  { capture: true, once: true }
                );
                document.addEventListener(
                  'pointerup',
                  e => (data.up = event(e)),
                  { capture: true, once: true }
                );
              },
              { capture: true, once: true }
            );
          });
        });
        await wait(overlap ? 83 : 26);
        const box = await page.evaluate(() => {
          const b = document
            .querySelector('[data-testid="press-0"]')
            .getBoundingClientRect();
          return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
        });
        await page.mouse.move(box.x, box.y);
        await page.mouse.down();
        let pressed, beforeUp;
        try {
          pressed = await read({ track: [0] });
          await wait(overlap ? 105 : 32);
          beforeUp = await read({ track: [0] });
        } finally {
          await page.mouse.up();
        }
        const events = await page.evaluate(() => window.shortDrop);
        const end = await rest();
        const final = end.tracked[0];
        log('short-press', {
          route,
          mode,
          events,
          down: pressed.driver.phase,
          up: beforeUp.driver.phase,
          interactions: end.interactions,
          changes: end.changes,
          final
        });
        assert.equal(
          pressed.driver.phase,
          'settling',
          'press started outside drop'
        );
        if (overlap) assert.ok(events.up.dt > 160, 'press ended too early');
        else assert.equal(beforeUp.revision, 0, 'press ended after the commit');
        assert.equal(events.down.hit, true);
        assert.equal(events.up.hit, true);
        assert.equal(final.unmount, 0);
        assert.equal(final.press, 1);
        assert.equal(final.tap, 1);
        assert.equal(
          await page.getByTestId('press-0').getAttribute('aria-checked'),
          'true'
        );
        checkOrder(
          end,
          route === 'section'
            ? [reorder(ids(count / 2), 0, 4), [], ids(count / 2, count / 2)]
            : [reorder(ids(count), 0, 4)]
        );
      });
    }
  }
}
module.exports = { dropInput };
