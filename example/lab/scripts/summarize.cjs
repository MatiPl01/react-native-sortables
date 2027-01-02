const fs = require('node:fs');
const { summary } = require('./travel.cjs');
const quantile = (values, p) =>
  values.slice().sort((a, b) => a - b)[Math.ceil(values.length * p) - 1];
const round = n => (Number.isFinite(n) ? Number(n.toFixed(2)) : undefined);
for (const file of process.argv.slice(2)) {
  const rows = fs.readFileSync(file, 'utf8').trim().split('\n').map(JSON.parse);
  console.log(file);
  if (rows[0]?.legacy != null) {
    const comparison = [];
    for (const count of new Set(rows.map(r => r.count))) {
      for (const legacy of [true, false]) {
        const tests = rows.filter(
          r => r.legacy === legacy && r.count === count && r.round > 0
        );
        if (!tests.length) continue;
        const gaps = tests.flatMap(t => t.gaps);
        const timing = summary(gaps);
        comparison.push({
          count,
          build: legacy ? 'v1' : 'v2',
          n: tests.length,
          mountMedian: round(
            quantile(
              tests.map(t => t.mountToLast),
              0.5
            )
          ),
          renders:
            tests.reduce((n, t) => n + t.totals.renderItem, 0) / tests.length,
          content: tests.reduce((n, t) => n + t.totals.body, 0) / tests.length,
          frames: timing.frames,
          p95: round(timing.p95),
          p99: round(timing.p99),
          over25: timing.over25,
          error: round(Math.max(...tests.map(t => t.finalError ?? t.error)))
        });
      }
    }
    console.table(comparison);
    continue;
  }
  const tests = rows.filter(r => r.type === 'pass').length;
  const failures = rows.filter(r => r.type === 'fail').map(r => r.case);
  console.log({
    tests,
    failures,
    version: rows.find(r => r.type === 'version')?.version
  });
  const observations = [];
  for (const name of new Set(rows.map(r => r.case))) {
    if (!name) continue;
    const group = rows.filter(r => r.case === name);
    const ofKind = type => group.filter(r => r.type === type);
    const gestures = ofKind('cycle');
    const sweeps = ofKind('sweep');
    for (const previewClock of [false, true]) {
      const subset = sweeps.filter(s => !!s.previewClock === previewClock);
      if (!subset.length) continue;
      const frames = summary(subset.flatMap(s => s.gaps));
      observations.push({
        name,
        clock: previewClock ? 'batch' : 'timing',
        trials: subset.length,
        frames: frames.frames,
        skips: frames.over25,
        p95: round(frames.p95),
        max: round(frames.max),
        worst: round(Math.max(...subset.map(s => s.error)))
      });
    }
    for (const kind of ['profile', 'thresholds']) {
      const runs = ofKind(kind);
      if (!runs.length) continue;
      const frames = summary(runs.flatMap(s => s.gaps));
      observations.push({
        name,
        trials: runs.length,
        frames: frames.frames,
        skips: frames.over25,
        p95: round(frames.p95),
        max: round(frames.max),
        peak: Math.max(...runs.map(s => s.peak)),
        activeRenders: runs.reduce((n, r) => n + r.active.renderItem, 0)
      });
    }
    const follow = ofKind('follow')[0];
    const tracking = ofKind('held-frames')[0];
    const time = ofKind('timing')[0];
    if (gestures.length)
      observations.push({
        name,
        cycles: gestures.length,
        holds: ofKind('recycled').length,
        hits: ofKind('held-rect').filter(r => r.hit).length,
        peak: Math.max(...group.map(r => r.peak ?? 0))
      });
    if (follow)
      observations.push({
        name,
        frames: follow.frames,
        worst: round(follow.worst),
        missing: follow.missing,
        activeRenders: follow.heldKey?.renderItem
      });
    if (tracking)
      observations.push({
        name,
        frames: tracking.frames,
        worst: round(tracking.worst),
        errors: tracking.errors,
        activeRenders: tracking.actor?.renderItem
      });
    if (time)
      observations.push({
        name,
        frames: time.frames,
        p95: round(time.p95),
        skips: time.over25
      });
  }
  if (observations.length) console.table(observations);
}
