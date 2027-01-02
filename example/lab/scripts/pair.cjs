const assert = require('node:assert/strict');
const { wait, ids, checkOrder } = require('./checks.cjs');
const { point, drag } = require('./pointer.cjs');

function move(data, source, from, dest, to) {
  data[dest].splice(to, 0, ...data[source].splice(from, 1));
}
function snapshot(s) {
  const { preview, panes, toSection, toIndex } = s.driver;
  return {
    preview,
    toSection,
    toIndex,
    live: s.live,
    peak: s.peak,
    panes: panes.map(p => ({
      key: p.key,
      offset: p.offset,
      slots: p.mounted.length,
      retained: p.retained
    })),
    actor: s.tracked[1]
  };
}
function clean(s) {
  assert.ok(!s.driver.preview, 'preview left behind');
  assert.equal(s.driver.phase, 'idle');
  assert.ok(s.peak < 512, 'unbounded window');
  for (const p of s.driver.panes)
    assert.deepEqual(p.retained, [], 'retained rows in ' + p.key);
}

async function pair(lab, run, scenario, log, page) {
  const { open, clear, action, rest, until, read } = lab;
  const n = 100000;
  async function setup(options = {}) {
    await open({ route: 'pair', count: n, ...options });
    await until(
      s =>
        s.driver.panes[0].mounted.length &&
        (options.emptyRight || s.driver.panes[1].mounted.length),
      'both panes'
    );
    const data = [ids(n), options.emptyRight ? [] : ids(n, n)];
    checkOrder(await read({ verify: true }), data);
    await clear();
    return data;
  }
  await scenario('pair/reorder', async () => {
    const data = await setup();
    await action('drag', 'today', 1, 'today', 4);
    const result = await rest();
    move(data, 0, 1, 0, 4);
    log('same-pane', snapshot(result));
    checkOrder(result, data);
    clean(result);
    assert.equal(result.tracked[1].unmount, 0);
    assert.equal(result.tracked[1].renderItem, 0);
  });
  await scenario('pair/empty', async () => {
    const data = await setup({ emptyRight: true });
    await action('drag', 'today', 1, 'next', 0);
    const first = await rest();
    move(data, 0, 1, 1, 0);
    checkOrder(first, data);
    log('first-insertion', snapshot(first));
    clean(first);
    await clear();
    await action('drag', 'next', 0, 'today', 1);
    const back = await rest();
    move(data, 1, 0, 0, 1);
    checkOrder(back, data);
    clean(back);
  });
  for (const decision of ['cancel', 'ignore', 'delay']) {
    await scenario('pair/' + decision, async () => {
      const data = await setup({ decision, timeout: 850, delay: 480 });
      await action('begin', 'today', 1);
      await until(s => s.driver.preview, 'preview visible');
      await action('moveTo', 'next', 2);
      await wait(250);
      await action(decision === 'cancel' ? 'cancel' : 'release');
      if (decision === 'delay') {
        await until(s => s.changes.length > 0, 'waiting for owner');
        const pending = await read();
        log('pair-pending', snapshot(pending));
        assert.ok(pending.driver.preview);
        move(data, 0, 1, 1, 2);
      }
      const result = await rest(decision === 'cancel' ? 0 : 1);
      log('pair-recovery', snapshot(result));
      checkOrder(result, data);
      clean(result);
    });
  }
  await scenario('pair/distant', async () => {
    const data = await setup();
    for (const to of [70000, 99994, 89, 50000]) {
      await clear();
      await action('begin', 'today', 1);
      await until(s => s.driver.preview, 'source pin');
      for (const row of [32000, 67000, to]) {
        await action('moveTo', 'next', row);
        await until(
          s => s.driver.panes[1].mounted.includes(row),
          'destination row ' + row,
          8500
        );
        const held = await read({ track: [1] });
        assert.equal(held.driver.panes[0].offset, 0);
        assert.equal(held.tracked[1].unmount, 0);
        assert.equal(held.changes.length, 0);
        assert.equal(held.driver.toIndex, row);
        assert.ok(held.driver.preview);
        log('pair-hold', snapshot(held));
      }
      await action('release');
      const result = await rest();
      move(data, 0, 1, 1, to);
      log('pair-drop', snapshot(result));
      checkOrder(result, data);
      clean(result);
      await clear();
      await action('drag', 'next', to, 'today', 1);
      const back = await rest();
      move(data, 1, to, 0, 1);
      checkOrder(back, data);
      clean(back);
    }
  });
  if (!page) return;
  await scenario('pair/source-tail', async () => {
    const data = await setup();
    const card = i => point(page, 'card-' + i);
    await action('scrollTo', n - 1, 'today');
    await until(s => s.driver.panes[0].mounted.includes(n - 1), 'source tail');
    await wait(240);
    const bottom = await card(n - 1);
    const previous = await card(n - 2);
    const offset = (await read()).driver.panes[0].offset;
    await drag(page, bottom, await card(n + 2), 260, async () => {
      const held = await read();
      const replacement = await card(n - 2);
      log('source-tail', { bottom, previous, replacement });
      assert.equal(held.driver.toSection, 'next');
      assert.equal(held.driver.panes[0].offset, offset);
      assert.equal(held.changes.length, 0);
      assert.ok(Math.abs(replacement.y - bottom.y) < 1);
      // Leaving the board must undo both the shift and the projected scroll.
      await page.mouse.move(1, bottom.y);
    });
    const end = await rest(0);
    checkOrder(end, data);
    clean(end);
    assert.deepEqual(await card(n - 2), previous);
    assert.equal(end.driver.panes[0].offset, offset);
  });
  await scenario('pair/pointer', async () => {
    const data = await setup();
    const input = page.getByTestId('press-1');
    const card = i => point(page, 'card-' + i, 0.4, 0.4);
    await input.click({ timeout: 3000 });
    assert.equal(await input.getAttribute('aria-checked'), 'true');
    await clear();
    await action('scrollTo', 70000, 'next');
    await until(
      s => s.driver.panes[1].mounted.includes(70000),
      'distant target'
    );
    await wait(240);
    const dest = await card(n + 70000);
    let held;
    await drag(page, await card(1), dest, 150, async () => {
      held = await read({ track: [1] });
      log('pair-pointer-preview', snapshot(held));
      const marker = await point(page, 'transfer-preview');
      assert.ok(
        Math.abs(marker.x - dest.x) < 22 && Math.abs(marker.y - dest.y) < 18
      );
      assert.equal(held.tracked[1].unmount, 0);
      assert.ok(held.driver.preview);
    });
    const result = await rest();
    const to = result.changes[0].toIndex;
    assert.equal(result.changes[0].toSection, 'next');
    assert.ok(Math.abs(to - 70000) <= 1);
    move(data, 0, 1, 1, to);
    checkOrder(result, data);
    clean(result);
    log('pair-pointer-accepted', snapshot(result));
    assert.equal(
      await input.getAttribute('aria-checked', { timeout: 2400 }),
      'true'
    );
    await clear();
    await drag(page, await card(1), await card(3));
    const back = await rest();
    const evt = back.changes[0];
    assert.equal(evt.key, '1');
    assert.equal(evt.toSection, 'today');
    move(data, 1, to, 0, evt.toIndex);
    checkOrder(back, data);
    clean(back);
    assert.equal(
      await input.getAttribute('aria-checked', { timeout: 2400 }),
      'true'
    );
    await input.click();
    assert.equal(await input.getAttribute('aria-checked'), 'false');
  });
  await scenario('pair/scroll', async () => {
    await setup();
    for (const p of [0, 1]) {
      const target = await point(page, 'card-' + (n * p + 2));
      const before = (await read()).driver.panes;
      await page.mouse.move(target.x, target.y);
      for (let i = 0; i < 5; i++) {
        await page.mouse.wheel(0, 125);
        await wait(85);
      }
      await wait(250);
      const after = (await read()).driver.panes;
      assert.ok(after[p].offset - before[p].offset > 400);
      assert.equal(after[1 - p].offset, before[1 - p].offset);
    }
  });
}
module.exports = { pair };
