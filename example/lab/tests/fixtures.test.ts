import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeData, makeSections, layoutFor } from '../app/catalog';
import { makeSession, preview } from '../app/lab/session';

test('long-list verifier catches lost, duplicated, reordered and misplaced keys', () => {
  const data = makeData(100000);
  const before = preview({ data }, [0, 99999], true);
  assert.equal(before.valid, true);
  assert.deepEqual(before.sections[0].at, [0, 99999]);
  const moved = data.slice();
  moved.push(moved.shift()!);
  assert.notEqual(
    preview({ data: moved }, [], true).fingerprint,
    before.fingerprint
  );
  assert.equal(preview({ data: moved }, [], true).valid, true);
  assert.equal(preview({ data: [0, 1, 1] }, [], true).valid, false);
  assert.equal(preview({ data: [0, 3, 2] }, [], true).valid, false);
  const sections = makeSections(100000);
  assert.equal(preview({ sections }, [], true).valid, true);
  assert.notEqual(
    preview({ sections }, [], true).fingerprint,
    before.fingerprint
  );
});

test('instrumentation is bounded regardless of scroll distance', () => {
  const session = makeSession({ route: 'flat', count: 100000 });
  session.probe.bridge = {
    inspect: () => null,
    invoke: () => {},
    read: () => ({ data: [0, 1] }),
    revision: () => 1
  };
  for (let i = 0; i < 100000; i++) {
    session.probe.event('mount', i);
    session.probe.event('unmount', i);
  }
  const a = session.read({ op: 'read', track: [0, 99999] });
  assert.equal(a.live, 0);
  assert.equal(a.peak, 1);
  assert.equal(a.tracked[0].mount, 1);
  assert.equal(a.tracked[99999].mount, 0);
  session.clear();
  assert.equal(session.read({ op: 'read', track: [0] }).totals.mount, 0);
});

test('fixture grid rounds towards the inside on narrow, wide and fractional viewports', () => {
  for (const count of [6, 12, 16, 100, 400]) {
    for (const width of [284, 336, 360.5, 428]) {
      const { cols, gap, w, h } = layoutFor(
        { route: 'grid', count },
        width,
        480
      );
      assert.ok(w * cols + gap * (cols - 1) <= width);
      assert.ok(h > 0);
    }
  }
});
