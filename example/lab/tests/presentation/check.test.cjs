const { test } = require('node:test');
const assert = require('node:assert/strict');
const { check } = require('./check.cjs');

const header =
  'ms\tstate\tscale\tgridX\tgridY\tx\ty\trawX\trawY\ttx\tty\tmodelX\tmodelY\twidth\theight\talpha\thost\tcard';
function trace(...steps) {
  const rows = steps.map((step, i) => {
    if (typeof step === 'string') return i * 16 + '\t' + step;
    const [x, raw = x, y = 0, id = 4] = step;
    return [
      i * 16,
      'draw',
      3,
      5,
      9,
      5 + x,
      9 + y,
      raw,
      0,
      x - raw,
      0,
      5 + x,
      9 + y,
      12,
      12,
      1,
      1,
      id
    ].join('\t');
  });
  return [header, ...rows].join('\n');
}

test('transform preview and settled raw position can render the same endpoint', () => {
  const path = trace([0], [20, 0], [40, 0], [40], [22, 40], [1, 40], [0]);
  assert.equal(check(path, 0, 0, 40, 0, 2).pass, true);
});
test('detect a reversal, off-line frame, missing card or identity change', () => {
  for (const step of [
    [5],
    [30, 30, 3],
    'missing',
    'unavailable',
    [33, 33, 0, 99]
  ]) {
    assert.equal(
      check(trace([0], [20], step, [40]), 0, 0, 40, 0, 1).pass,
      false
    );
  }
});
test('a visual endpoint with residual translation is insufficient', () => {
  assert.equal(check(trace([0], [40, 0]), 0, 0, 40, 0, 1).restError, 40);
});
