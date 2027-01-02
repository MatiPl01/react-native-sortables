// Paired browser route. Timing includes gesture handling on each library's real JS path.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { startBrowser } = require('./browser.cjs');
const { point, drag } = require('./pointer.cjs');
const { wait, ids, checkOrder, reorder } = require('./checks.cjs');
const directory = process.env.RESULTS ?? path.join(__dirname, '../traces');
fs.mkdirSync(directory, { recursive: true });
const file = path.join(
  directory,
  process.env.RUN ?? 'paired-' + Date.now() + '.jsonl'
);
const rounds = Number(process.env.ROUNDS ?? 5);
const sizes = (process.env.SIZES ?? '16,100').split(',').map(Number);
const quantile = (values, p) =>
  values.slice().sort((a, b) => a - b)[Math.ceil(values.length * p) - 1];
function stats(gaps) {
  return {
    frames: gaps.length,
    p50: quantile(gaps, 0.5),
    p95: quantile(gaps, 0.95),
    p99: quantile(gaps, 0.99),
    over25: gaps.filter(n => n > 25).length
  };
}
function record(row) {
  fs.appendFileSync(file, JSON.stringify(row) + '\n');
}
async function sample(ctx, legacy, count, round) {
  const { run, page } = ctx;
  const fixture = {
    route: 'grid',
    legacy,
    count,
    duration: 160,
    columns: Math.sqrt(count)
  };
  const last = count - 1;
  const move = [0, last];
  const before = Date.now();
  await run({ op: 'open', fixture });
  await page
    .getByTestId('card-' + last)
    .first()
    .waitFor({ state: 'visible', timeout: 8500 });
  const mountToLast = Date.now() - before;
  await wait(800);
  const firstAt = await point(page, 'card-0');
  const lastAt = await point(page, 'card-' + last);
  await run({ op: 'clear' });
  await page.evaluate(() => {
    document.documentElement.style.userSelect = 'none';
    window.gaps = [];
    window.upAt = null;
    window.atRest = [];
    window.active = true;
    let previous;
    const step = t => {
      if (!window.active) return;
      if (previous != null) window.gaps.push(t - previous);
      previous = t;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
    document.addEventListener(
      'pointerup',
      () => {
        window.upAt = performance.now();
      },
      { once: true, capture: true }
    );
  });
  let preview;
  await drag(page, firstAt, lastAt, 120, async () => {
    preview = await run({ op: 'read' });
  });
  await wait(700);
  const frames = await page.evaluate(() => {
    window.active = false;
    return { gaps: window.gaps, up: window.upAt };
  });
  const end = await run({ op: 'read', verify: true });
  const position = await point(page, 'card-0');
  const error = Math.hypot(position.x - lastAt.x, position.y - lastAt.y);
  const row = {
    count,
    round,
    legacy,
    mountToLast,
    preview: preview.totals,
    totals: end.totals,
    events: end.changes,
    finalError: error,
    ...stats(frames.gaps),
    valid: end.valid,
    phase: end.driver?.phase,
    gaps: frames.gaps,
    version: ctx.version
  };
  record(row);
  console.log(
    legacy ? 'v1' : 'v2',
    count,
    round,
    'calls',
    row.totals.renderItem,
    'p95',
    row.p95,
    'over25',
    row.over25,
    'error',
    row.finalError
  );
  assert.equal(preview.changes.length, 0);
  assert.equal(end.changes.length, 1);
  checkOrder(end, [reorder(ids(count), ...move)]);
  assert.ok(error < 1.01, 'incorrect final position');
  if (!legacy) assert.equal(end.totals.renderItem, 0);
}
async function main() {
  const ctx = await startBrowser('lab');
  try {
    for (const n of sizes)
      for (let i = 0; i <= rounds; i++) {
        for (const legacy of i % 2 ? [false, true] : [true, false])
          await sample(ctx, legacy, n, i);
      }
    assert.equal(ctx.errors.length, 0);
    console.log('Recorded', file);
  } finally {
    await ctx.close();
  }
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
