const { wait } = require('./checks.cjs');
const assert = require('node:assert/strict');
async function focusStage(lab, run, scenario, log) {
  const { open, clear, action, rest, read, until } = lab;
  for (const route of [
    'grid',
    'flat',
    'section',
    'flash',
    'legend',
    'board',
    'live'
  ])
    for (const focused of [true, false]) {
      await scenario(
        'focusstage/' + route + '/' + (focused ? 'active' : 'sibling'),
        async () => {
          await open({
            route,
            count: route === 'grid' ? 12 : 48,
            editable: true,
            decision: 'delay',
            delay: 490,
            protectFocus: process.env.PROTECT !== 'off',
            duration: 220
          });
          await run({ op: 'editor', action: 'focus' });
          await until(s => s.focused, 'focus before move');
          await wait(340);
          const seen = [];
          async function note(stage) {
            const s = await read({ track: [1] });
            seen.push([
              stage,
              s.focused,
              s.totals.blur,
              s.driver.phase,
              s.revision
            ]);
          }
          await note('before');
          await clear();
          const group = route === 'board' || route === 'live';
          const from = focused ? 1 : 0;
          if (group) await action('begin', 'today', from);
          else await action('begin', from);
          await wait(190);
          await note('pickup');
          if (group) await action('moveTo', 'next', 0);
          else await action('moveTo', 4);
          await wait(290);
          await note('preview');
          await action('release');
          await until(s => s.changes.length > 0, 'waiting for approval');
          await wait(150);
          await note('pending');
          await rest();
          await note('accepted');
          log('focus-stages', { route, focused, seen });
          await run({ op: 'editor', action: 'blur' });
          await wait(320);
          assert.ok(
            seen.every(s => s[1] && !s[2]),
            JSON.stringify(seen)
          );
        }
      );
    }
}
module.exports = { focusStage };
