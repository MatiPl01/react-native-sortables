const assert = require('node:assert/strict');
const { wait, ids, reorder, checkOrder } = require('./checks.cjs');
const { point, drag } = require('./pointer.cjs');

async function gestures(page, lab, scenario, log) {
  const { open, clear, read, rest, action, stats } = lab;
  const p = id => point(page, 'card-' + id, 0.4, 0.55);
  const lists = ['flat', 'section', 'flash', 'legend'];
  const click = async where => {
    await page.mouse.click(where.x, where.y, { delay: 50 });
    await wait(60);
  };
  for (const route of ['grid', ...lists, 'board', 'live']) {
    await scenario('gesture/' + route, async () => {
      await open({
        route,
        count: route === 'grid' ? 12 : 10000,
        nestedTap: true,
        duration: 800
      });
      const a = await p(0);
      const b = await p(route === 'board' ? 6 : route === 'live' ? 5 : 4);
      await clear();
      await click(a);
      assert.equal(
        (await read({ track: [0] })).tracked[0].tap,
        1,
        'control tap missed'
      );
      await clear();
      await drag(
        page,
        a,
        { x: b.x + (route === 'grid' ? 28 : 0), y: b.y + 14 },
        16
      );
      await wait(140);
      const moving = await read({ track: [0] });
      const place = await p(0);
      await click(place);
      const after = await read({ track: [0] });
      const end = await rest();
      await click(await p(0));
      const final = await read({ track: [0] });
      log('nested-tap', {
        route,
        at: moving.driver.phase,
        place,
        moving: moving.tracked[0],
        pressed: after.tracked[0],
        final: final.tracked[0],
        ...stats(end)
      });
      assert.equal(moving.driver.phase, 'settling');
      assert.equal(moving.tracked[0].tap, 0, 'drag counted as tap');
      assert.equal(after.tracked[0].tap, 1, 'moving item missed recognizer');
      assert.equal(final.tracked[0].tap, 2, 'settled item missed recognizer');
      assert.equal(final.tracked[0].unmount, 0);
      assert.equal(final.changes.length, 1);
      if (route === 'grid') checkOrder(end, [reorder(ids(12), 0, 4)]);
      await clear();
      await drag(page, await p(0), a);
      const back = await rest();
      assert.equal(
        back.changes[0].key,
        '0',
        'subsequent drag hit the previous slot'
      );
      log('regrab', { route, ...stats(back) });
    });
  }
  for (const route of lists) {
    await scenario('gesture/stale-' + route, async () => {
      await open({ route, count: 10000 });
      await clear();
      const a = await p(1);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      try {
        await wait(18);
        await action('scrollToIndex', 5000);
        await wait(330);
        await page.mouse.move(a.x, a.y + 160, { steps: 10 });
      } finally {
        await page.mouse.up();
      }
      await wait(640);
      const result = await read();
      log('stale-grab', stats(result));
      assert.ok(result.driver.scrollOffset > 10000);
      assert.equal(result.driver.phase, 'idle');
      assert.equal(
        result.changes.length,
        0,
        'stale pickup reordered another row'
      );
    });
  }
  await scenario('gesture/stale-grid', async () => {
    await open({ route: 'grid', count: 12 });
    await clear();
    const a = await p(1);
    await page.mouse.move(a.x, a.y);
    await page.mouse.down();
    const data = reorder(ids(12), 1, 5);
    try {
      await wait(15);
      await page.evaluate(
        data => globalThis.__sortables({ op: 'replace', data }),
        data
      );
      await wait(280);
      await page.mouse.move(a.x, a.y + 135, { steps: 10 });
    } finally {
      await page.mouse.up();
    }
    await wait(350);
    const result = await read({ verify: true });
    checkOrder(result, [data]);
    assert.equal(result.changes.length, 0);
  });
}
module.exports = { gestures };
