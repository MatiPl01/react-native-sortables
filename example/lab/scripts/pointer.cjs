const assert = require('node:assert/strict');
const { wait, ids, reorder, checkOrder } = require('./checks.cjs');

async function point(page, id, x = 0.45, y = 0.5) {
  const card = page.getByTestId(id);
  await card.first().waitFor({ state: 'visible', timeout: 3000 });
  assert.equal(await card.count(), 1, 'expected one visible owner for ' + id);
  const r = await card.boundingBox();
  if (!r) throw new Error('Missing bounds ' + id);
  return { x: r.x + r.width * x, y: r.y + r.height * y };
}
async function drag(page, from, to, hold = 100, during) {
  const m = page.mouse;
  await m.move(from.x, from.y);
  await m.down();
  try {
    await wait(240);
    for (let i = 1; i <= 16; i++) {
      await m.move(
        from.x + ((to.x - from.x) * i) / 16,
        from.y + ((to.y - from.y) * i) / 16
      );
      await wait(12);
    }
    await wait(hold);
    if (during) await during();
  } finally {
    await m.up();
  }
}
async function pointerTests(page, lab, scenario, log) {
  const { open, read, clear, rest, stats } = lab;
  const p = (n, x, y) => point(page, 'card-' + n, x, y);
  for (const route of ['grid', 'flat', 'section', 'flash', 'legend']) {
    await scenario('pointer/' + route, async () => {
      await open({ route, count: route === 'grid' ? 12 : 10000 });
      await clear();
      const a = await p(0);
      const b = await p(4);
      let held;
      await drag(page, a, b, 120, async () => {
        held = await read();
        log('held-pointer', {
          ...stats(held),
          from: held.driver.fromIndex,
          to: held.driver.toIndex
        });
      });
      const result = await rest();
      log('actual-pointer', stats(result));
      assert.equal(held.driver.phase, 'dragging');
      assert.equal(held.changes.length, 0);
      assert.equal(result.changes[0].fromIndex, 0);
      assert.equal(result.changes[0].toIndex, 4);
      assert.equal(result.tracked[0].unmount, 0);
      if (route === 'section')
        checkOrder(result, [reorder(ids(5000), 0, 4), [], ids(5000, 5000)]);
      else
        checkOrder(result, [reorder(ids(route === 'grid' ? 12 : 10000), 0, 4)]);
      const after = await p(0);
      assert.ok(
        Math.hypot(after.x - b.x, after.y - b.y) < 2,
        'incorrect final hit target'
      );
      const check = page.getByTestId('press-0');
      await check.click({ timeout: 1800 });
      await wait(180);
      const tapped = await read({ track: [0] });
      assert.equal(
        tapped.tracked[0].press,
        1,
        'post-drop press not delivered once'
      );
      assert.equal(tapped.changes.length, 1, 'tap started an extra drag');
    });
  }
  if ((process.env.BROWSER ?? 'chromium') === 'chromium') {
    for (const route of ['grid', 'flat', 'section', 'flash', 'legend']) {
      await scenario('pointer/up-only/' + route, async () => {
        await open({ route, count: route === 'grid' ? 12 : 10000 });
        await clear();
        const from = await p(0);
        const last = await p(2);
        const up = await p(4);
        // A release can cross another slot without an intervening MOVE.
        const cdp = await page.context().newCDPSession(page);
        try {
          await drag(page, from, last, 200, async () => {
            assert.equal((await read()).driver.toIndex, 2);
            await cdp.send('Input.dispatchMouseEvent', {
              type: 'mouseReleased',
              button: 'left',
              buttons: 0,
              clickCount: 1,
              ...up
            });
          });
        } finally {
          await cdp.detach();
        }
        const result = await rest();
        assert.equal(result.valid, true);
        assert.equal(result.changes[0].toIndex, 4);
        assert.equal(result.sections[0].head[4], 0);
      });
    }
  }
  await scenario('pointer/editor', async () => {
    await open({ route: 'grid', count: 12, editable: true });
    const input = page.getByTestId('edit-1');
    await input.fill('live text');
    await input.evaluate(el => el.setSelectionRange(1, 4, 'backward'));
    await clear();
    await lab.action('drag', 1, 5);
    await wait(700);
    const result = await read({ verify: true, track: [1] });
    const editing = await input.evaluate(el => [
      document.activeElement === el,
      el.value,
      el.selectionStart,
      el.selectionEnd
    ]);
    log('editor', { ...stats(result), editing });
    assert.deepEqual(editing, [true, 'live text', 1, 4]);
    assert.equal(result.totals.unmount, 0);
    await input.blur();
  });
  await scenario('pointer/board-moving-divider', async () => {
    await open({ route: 'board', count: 10000 });
    await clear();
    // At phone width the middle section wraps onto another row during
    // hover. The original center of the next row becomes a divider.
    const target = await p(6, 0.4, 0.7);
    let slot;
    await drag(page, await p(0), target, 260, async () => {
      const header = await page
        .getByTestId('transfer-header-next')
        .boundingBox();
      const held = await read();
      slot = held.driver.toIndex;
      log('moving-divider', {
        target,
        header,
        slot,
        section: held.driver.toSection
      });
      assert.ok(target.y >= header.y && target.y < header.y + header.height);
      assert.equal(held.driver.toSection, 'later');
      assert.equal(held.changes.length, 0);
    });
    const result = await rest();
    assert.equal(result.valid, true);
    assert.equal(result.changes.length, 1);
    assert.equal(result.changes[0].toSection, 'later');
    assert.equal(result.changes[0].toIndex, slot);
    assert.equal(result.sections[1].head[slot], 0);
  });
  for (const route of ['board', 'mixed', 'live']) {
    await scenario('pointer/' + route, async () => {
      await open({ route, count: 10000 });
      await clear();
      const source = await p(0);
      // Aim past the extra row the wrapping section can open on the way.
      const target = await p(route !== 'board' ? 5 : 7, 0.4, 0.7);
      await drag(page, source, target, 150);
      const result = await rest();
      log('transfer-pointer', {
        ...stats(result),
        sections: result.sections.map(s => s.head)
      });
      assert.equal(result.valid, true);
      assert.equal(result.changes[0].fromSection, 'today');
      assert.equal(result.changes[0].toSection, 'next');
      assert.ok(result.sections.at(-1).head.includes(0));
    });
  }
}
module.exports = { pointerTests, point, drag };
