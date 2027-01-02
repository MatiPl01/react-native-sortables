const assert = require('node:assert/strict');
const { wait, ids, reorder, checkOrder } = require('./checks.cjs');

async function focusPin(lab, run, scenario, log, page) {
  const { open, read, clear, action, until, scroll, rest, stats } = lab;
  const key = 35001,
    target = 85000,
    count = 100000;
  await scenario('focuspin/live/roundtrip', async () => {
    const at = 35000;
    await open({ route: 'live', count, editable: true });
    await action('scrollTo', at);
    await until(s => s.driver.offset > 1700000, 'scroll to insertion zone');
    await wait(300);
    if (page) await page.getByTestId('edit-1').fill('keep this edit');
    else await run({ op: 'editor', action: 'focus' });
    await until(s => s.focused, 'focus grid field');
    await wait(450);
    await clear();
    // Focusing an input nested in a ScrollView can scroll it into view.
    await action('scrollTo', at);
    await wait(300);
    await action('drag', 'today', 1, 'next', at);
    const accepted = await rest();
    assert.equal(accepted.sections[0].count, 3);
    await action('scrollTo', target);
    await until(s => s.driver.offset > 4300000, 'move away from editor');
    await wait(360);
    const away = await read({ track: [1, at + 4] });
    await action('scrollTo', at);
    await wait(450);
    const back = await read({ track: [1] });
    await action('drag', 'next', at, 'today', 1);
    const returned = await rest(2);
    const states = [accepted, away, back, returned].map(s => ({
      focus: s.focused,
      draft: s.draft,
      tracked: s.tracked[1],
      rect: s.rectangles[1],
      offset: s.driver.offset
    }));
    log('editor-roundtrip', { states });
    if (returned.focused) await run({ op: 'editor', action: 'blur' });
    await wait(390);
    assert.equal(away.rectangles[at + 4].length, 0, 'neighbor did not recycle');
    for (const state of states) {
      assert.equal(state.rect.length, 1, 'expected one physical editor');
      assert.equal(state.focus, true, 'input lost focus');
      assert.equal(state.tracked.unmount, 0, 'input remounted');
      assert.equal(state.tracked.blur, 0, 'transient blur');
      if (page) assert.equal(state.draft, 'keep this edit');
    }
    checkOrder(returned, [ids(4), ids(count, 4)]);
  });
  for (const route of ['flat', 'section', 'flash', 'legend']) {
    for (const focused of [true, false]) {
      await scenario(
        'focuspin/' + route + '/' + (focused ? 'active' : 'sibling'),
        async () => {
          await open({ route, count, editable: true, editorKey: key });
          const source = focused ? key : key - 1;
          await scroll(source);
          await until(s => s.driver.visible.includes(key), 'editor visible');
          if (page) await page.getByTestId('edit-' + key).fill('live draft');
          else await run({ op: 'editor', action: 'focus' });
          await until(s => s.focused, 'focus visible input');
          await wait(410);
          await read({ track: [key, source] });
          await clear();
          await action('begin', source);
          await until(
            s => s.driver.phase === 'dragging',
            'pickup after editing'
          );
          await action('moveTo', target);
          await until(
            s => s.driver.visible.includes(target),
            'target window',
            12000
          );
          await wait(210);
          const held = await read({ track: [key, source] });
          await action('release');
          await rest();
          const end = await read({ track: [key, source], verify: true });
          const states = [held, end].map(s => ({
            ...stats(s),
            editor: s.tracked[key],
            focused: s.focused,
            draft: s.draft,
            retained: s.driver.retained,
            hosts: s.rectangles[key].length,
            originalBound: s.driver.mounted.includes(key)
          }));
          log('focus-pin', { route, focused, states });
          if (end.focused) await run({ op: 'editor', action: 'blur' });
          await wait(450);
          const after = await read({ track: [key] });
          log('unpin', {
            route,
            focused,
            retained: after.driver.retained,
            owners: after.rectangles[key].length
          });
          for (const state of states) {
            assert.equal(state.hosts, 1, 'expected one input owner');
            assert.equal(
              state.editor.unmount,
              0,
              'input lost during recycling'
            );
            assert.equal(state.editor.blur, 0, 'transient blur');
            assert.equal(state.focused, true, 'focus not preserved');
            if (page) assert.equal(state.draft, 'live draft');
          }
          assert.equal(
            states[0].originalBound,
            false,
            'source slot still bound'
          );
          assert.deepEqual(after.driver.retained, []);
          assert.equal(
            after.rectangles[key].length,
            focused ? 1 : 0,
            'wrong owner count after blur'
          );
          const expected = reorder(ids(count), source, target);
          checkOrder(
            end,
            route === 'section'
              ? [expected.slice(0, 49999), [], expected.slice(49999)]
              : [expected]
          );
        }
      );
    }
  }
}
module.exports = { focusPin };
