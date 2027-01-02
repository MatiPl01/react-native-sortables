// JSON lines over stdin keep the test fixture open during real touch input.
// Only accepts the same bounded actions that are built into app/lab.
const { createInterface } = require('node:readline');
const { bridge } = require('./bridge.cjs');
const { checks, ids, reorder, checkOrder, wait } = require('./checks.cjs');
const { summary } = require('./travel.cjs');
const fs = require('node:fs');

async function main() {
  const platform = process.argv[2];
  if (!['ios', 'android'].includes(platform))
    throw Error('Choose ios or android');
  const s = await bridge();
  const run = s.command(platform);
  const lab = checks(run, () => {});
  let benchmark;
  const reader = createInterface({ input: process.stdin, terminal: false });
  console.log('Ready. Send one JSON object per line, or exit.');
  try {
    for await (const line of reader) {
      if (line.trim() === 'exit') break;
      if (!line.trim()) continue;
      try {
        const cmd = JSON.parse(line);
        if (cmd.op === 'draft') {
          const route = cmd.route ?? 'grid';
          await lab.open({
            route,
            count: route === 'grid' ? 12 : 48,
            editable: true,
            duration: 190
          });
          await run({ op: 'editor', action: 'focus' });
          await lab.until(s => s.focused, 'focus');
          await wait(450);
          await run({ op: 'editor', action: 'select', start: 0, end: 12 });
          await wait(240);
          console.log(JSON.stringify({ ready: true, route }));
        } else if (cmd.op === 'moveDraft') {
          const s = await lab.read();
          if (!s.focused || s.draft !== '1234')
            throw Error('Expected the focused draft 1234');
          await run({ op: 'editor', action: 'select', start: 1, end: 3 });
          await wait(220);
          await lab.clear();
          if (!cmd.control) {
            await lab.action('drag', ...cmd.args);
            await lab.rest();
          }
          const end = await lab.read({ track: [1], verify: true });
          console.log(
            JSON.stringify({
              draft: end.draft,
              focus: end.focused,
              valid: end.valid,
              events: end.changes,
              tracked: end.tracked[1]
            })
          );
        } else if (cmd.op === 'prepare') {
          const { count, round, legacy } = cmd;
          const fixture = {
            route: 'grid',
            count,
            columns: Math.sqrt(count),
            previewClock: cmd.previewClock,
            legacy,
            duration: 160
          };
          await lab.open(fixture);
          await wait(650);
          const before = await lab.read({ track: [0, count - 1] });
          const origin = before.rectangles[0][0];
          const target = before.rectangles[count - 1][0];
          if (!origin || !target || !target.width || !target.height)
            throw Error('Missing start or target');
          benchmark = { round, legacy, count, origin, target };
          await lab.clear();
          console.log(JSON.stringify({ ready: benchmark }));
        } else if (cmd.op === 'finish') {
          const gaps = await run({ op: 'frames', active: false });
          const { count, target } = benchmark;
          const s = await lab.read({ track: [0, count - 1], verify: true });
          const rect = s.rectangles[0]?.[0];
          const error = rect
            ? Math.hypot(rect.x - target.x, rect.y - target.y)
            : null;
          let reason;
          try {
            checkOrder(s, [reorder(ids(count), 0, count - 1)]);
            if (s.changes.length !== 1 || error == null || error > 1.5)
              throw Error('Unexpected event or position');
          } catch (e) {
            reason = String(e).slice(0, 200);
          }
          const log = {
            platform,
            ...benchmark,
            rect,
            error,
            ...summary(gaps),
            reason,
            totals: s.totals,
            changes: s.changes,
            valid: s.valid
          };
          if (process.env.PAIRED_TRACE)
            fs.appendFileSync(
              process.env.PAIRED_TRACE,
              JSON.stringify({ ...log, gaps }) + '\n'
            );
          console.log(JSON.stringify(log));
        } else if (cmd.op === 'open') {
          await lab.open(cmd.fixture);
          console.log(JSON.stringify({ ready: cmd.fixture }));
        } else if (cmd.op === 'status') {
          const r = await lab.read({
            track: cmd.track ?? [0, 1],
            verify: true
          });
          const { phase, fromIndex, toIndex, offset, scrollOffset, panes } =
            r.driver ?? {};
          console.log(
            JSON.stringify({
              valid: r.valid,
              revision: r.revision,
              events: r.changes,
              interactions: r.interactions,
              phase,
              fromIndex,
              toIndex,
              offset: scrollOffset ?? offset,
              panes: panes?.map(p => p.offset),
              focus: r.focused,
              counts: r.totals,
              draft: r.draft,
              selection: r.selection,
              ended: r.ended,
              live: r.live,
              peak: r.peak,
              heads: r.sections.map(t => t.head),
              boxes: r.rectangles,
              tracked: r.tracked
            })
          );
        } else console.log(JSON.stringify(await run(cmd)));
      } catch (error) {
        console.error(String(error));
      }
    }
  } finally {
    reader.close();
    s.stop();
  }
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
