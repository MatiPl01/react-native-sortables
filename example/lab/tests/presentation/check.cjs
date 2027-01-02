// Analyze one alternating travel fixture. Coordinates are relative to the grid.
const fs = require('node:fs');

function check(tsv, ax = 0, ay = 0, bx = 228, by = 200, expected = 10) {
  const dx = bx - ax,
    dy = by - ay,
    length = Math.hypot(dx, dy);
  const tolerance = 1.25;
  if (
    !(length > tolerance * 2) ||
    !Number.isInteger(expected) ||
    expected < 1
  ) {
    throw Error('Expected two distinct stops and a positive trip count');
  }
  const [header, ...lines] = tsv.trim().split(/\r?\n/);
  const fields = header.split('\t');
  const flags = [];
  const hosts = new Set(),
    cards = new Set();
  let previous = 0,
    trips = 0,
    samples = 0,
    last,
    startMS,
    peakModelGap = 0;
  for (const line of lines) {
    const values = line.split('\t');
    const [ms, state] = values;
    if (state === 'unavailable' && !samples) continue;
    if (state !== 'draw' && state !== 'present') {
      flags.push({ ms, state });
      continue;
    }
    const p = Object.fromEntries(
      fields.map((field, i) => [field, Number(values[i])])
    );
    const x = p.x - p.gridX,
      y = p.y - p.gridY;
    const dist = ((x - ax) * dx + (y - ay) * dy) / length;
    const offLine = Math.abs((x - ax) * dy - (y - ay) * dx) / length;
    const rawError = Math.max(
      Math.abs(p.rawX + p.tx + p.gridX - p.modelX),
      Math.abs(p.rawY + p.ty + p.gridY - p.modelY)
    );
    const direction = trips % 2 ? -1 : 1;
    const end = direction < 0 ? 0 : length;
    if (
      !Number.isFinite(dist + rawError + p.ms + p.alpha + p.host + p.card) ||
      p.alpha < 0.99 ||
      offLine > tolerance ||
      dist < -tolerance ||
      dist > length + tolerance ||
      rawError > tolerance ||
      (dist - previous) * direction < -tolerance ||
      (!samples && Math.abs(dist) > tolerance)
    ) {
      flags.push({
        ms,
        state,
        x,
        y,
        offLine,
        dist,
        previous,
        rawError,
        alpha: p.alpha
      });
    }
    if (Math.abs(dist - end) <= tolerance) trips++;
    startMS ??= p.ms;
    peakModelGap = Math.max(
      peakModelGap,
      Math.hypot(p.x - p.modelX, p.y - p.modelY)
    );
    hosts.add(values[fields.indexOf('host')]);
    cards.add(values[fields.indexOf('card')]);
    previous = dist;
    samples++;
    last = { ms: p.ms, x, y, rawX: p.rawX, rawY: p.rawY, tx: p.tx, ty: p.ty };
  }
  if (!last) throw Error('No observed grid frames');
  const targetX = expected % 2 ? bx : ax,
    targetY = expected % 2 ? by : ay;
  const restError = Math.max(
    Math.abs(last.x - targetX),
    Math.abs(last.y - targetY),
    Math.abs(last.rawX - targetX),
    Math.abs(last.rawY - targetY),
    Math.abs(last.tx),
    Math.abs(last.ty)
  );
  const pass =
    !flags.length &&
    trips === expected &&
    hosts.size === 1 &&
    cards.size === 1 &&
    restError <= tolerance;
  return {
    pass,
    samples,
    trips,
    expected,
    hosts: hosts.size,
    cards: cards.size,
    startMS,
    last,
    restError,
    peakModelGap,
    flagged: flags.length,
    flags: flags.slice(0, 10)
  };
}

if (require.main === module) {
  const [file, ...args] = process.argv.slice(2);
  if (!file || (args.length && args.length !== 5)) {
    throw Error(
      'Usage: node check.cjs trace.tsv [startX startY targetX targetY trips]'
    );
  }
  const result = check(fs.readFileSync(file, 'utf8'), ...args.map(Number));
  console.log(JSON.stringify(result, null, 2));
  if (!result.pass) process.exitCode = 1;
}
module.exports = { check };
