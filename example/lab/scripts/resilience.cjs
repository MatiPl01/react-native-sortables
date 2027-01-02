const assert = require('node:assert/strict');
const { wait, ids, reorder, checkOrder } = require('./checks.cjs');

function rect(state, key) {
  const found = state.rectangles[key];
  assert.equal(found?.length, 1, 'expected one physical owner for ' + key);
  assert.ok(
    found[0].width > 0 && found[0].height > 0,
    'empty layout for ' + key
  );
  return found[0];
}
function difference(a, b) {
  return Math.max(
    ...['x', 'y', 'width', 'height'].map(k => Math.abs(a[k] - b[k]))
  );
}

async function resilience(lab, run, scenario, log, page) {
  const { open, read, clear, action, rest, until, stats } = lab;
  const lists = ['flat', 'section', 'flash', 'legend'];
  const routes = ['grid', ...lists, 'board', 'live'];
  for (const route of routes) {
    for (const focused of [true, false]) {
      const group = route === 'board' || route === 'live';
      await scenario(
        'focus/' + route + '/' + (focused ? 'active' : 'sibling'),
        async () => {
          await open({
            route,
            count: route === 'grid' ? 12 : 48,
            editable: true
          });
          const field = page?.getByTestId('edit-1');
          if (field) await field.fill('custom name');
          else await run({ op: 'editor', action: 'focus' });
          await until(s => s.focused, 'focus before move');
          await wait(480);
          await clear();
          const before = await read({ track: [1] });
          if (group) await action('drag', 'today', focused ? 1 : 0, 'next', 0);
          else await action('drag', focused ? 1 : 0, 4);
          await rest();
          const result = await read({ track: [1] });
          const value = field ? await field.inputValue() : undefined;
          log('focus', {
            route,
            focused,
            before: rect(before, 1),
            after: rect(result, 1),
            ...stats(result),
            keptFocus: result.focused,
            tracked: result.tracked[1],
            value
          });
          await run({ op: 'editor', action: 'blur' });
          await wait(400);
          assert.equal(result.tracked[1].unmount, 0, 'input remounted');
          if (field) assert.equal(value, 'custom name');
          assert.equal(result.focused, true, 'focus did not survive the move');
          assert.equal(result.tracked[1].blur, 0, 'transient blur');
        }
      );
    }
  }
  for (const route of ['grid', ...lists]) {
    await scenario('hold/' + route, async () => {
      await open({
        route,
        count: route === 'grid' ? 12 : 48,
        decision: 'delay',
        delay: 2000,
        timeout: 4000
      });
      await clear();
      const start = await read({ track: [0, 4] });
      const target = rect(start, 4);
      await action('begin', 0);
      await until(s => s.driver.phase === 'dragging', 'pickup');
      await action('moveTo', 4);
      await wait(2150);
      const held = await read({ track: [0, 4] });
      const before = rect(held, 0);
      await action('release');
      await until(s => s.changes.length === 1, 'order request');
      await wait(1550);
      const pending = await read({ track: [0] });
      const middle = rect(pending, 0);
      const result = await rest();
      const end = rect(result, 0);
      const errors = [before, middle, end].map(box => difference(box, target));
      log('long-hold', {
        route,
        target,
        before,
        middle,
        end,
        errors,
        pending: pending.driver.phase,
        ...stats(result)
      });
      assert.equal(held.changes.length, 0);
      assert.equal(pending.revision, 0);
      assert.equal(result.revision, 1);
      assert.equal(result.tracked[0].unmount, 0);
      assert.ok(
        Math.max(...errors) < 1.1,
        'mismatched target ' + JSON.stringify(errors)
      );
      await clear();
      await wait(1500);
      await action('drag', 4, 0);
      const again = await rest();
      assert.equal(again.changes[0].key, '0');
      assert.ok(difference(rect(start, 0), rect(again, 0)) < 1.1);
    });
    await scenario('rollback/' + route, async () => {
      await open({ route, count: 48, decision: 'ignore', timeout: 450 });
      const start = await read({ track: [0] });
      await clear();
      await action('drag', 0, 4);
      const end = await rest();
      log('rejected', {
        route,
        ...stats(end),
        box: rect(end, 0),
        origin: rect(start, 0)
      });
      assert.equal(end.revision, 0);
      assert.ok(difference(rect(start, 0), rect(end, 0)) < 1.1);
      await clear();
      await action('begin', 0);
      await until(s => s.driver.phase === 'dragging', 'second pickup');
      await action('cancel');
      await rest(0);
    });
    if (route === 'section') continue;
    for (const mode of ['remove', 'append', 'reorder', 'same']) {
      await scenario('external/' + route + '/' + mode, async () => {
        const n = route === 'grid' || mode === 'remove' ? 12 : 10000;
        await open({ route, count: n });
        if (route !== 'grid' && mode === 'remove') await lab.scroll(n - 1);
        await clear();
        await action('begin', n > 20 ? 2 : 11);
        await until(s => s.driver.phase === 'dragging', 'pickup');
        await action('moveTo', 4);
        await wait(200);
        const next =
          mode === 'remove'
            ? ids(n - 1)
            : mode === 'append'
              ? ids(n + 1)
              : mode === 'reorder'
                ? reorder(ids(n), 0, 3)
                : ids(n);
        await run({ op: 'replace', data: next });
        await wait(370);
        const state = await read({ verify: true });
        log('external-change', { mode, route, ...stats(state) });
        if (mode === 'same' && state.driver.phase === 'dragging')
          await action('cancel');
        const end = await rest(0);
        checkOrder(end, [next]);
        assert.equal(end.revision, 1);
        if (end.driver.retained) assert.deepEqual(end.driver.retained, []);
        await clear();
        await action('drag', 1, 3);
        const after = await rest();
        checkOrder(after, [reorder(next, 1, 3)]);
      });
    }
  }
}
module.exports = { resilience, difference, rect };
