import assert from 'node:assert/strict';
import type { TestContext } from 'node:test';
import { test } from 'node:test';

import type { SharedValue } from 'react-native-reanimated';

import { exposed, pose, stage } from '../../motion/utils';
import {
  begin,
  cancel,
  commit,
  dragTo,
  matches,
  moveBy,
  moveTo,
  release
} from './drag';
import {
  destination,
  displacement,
  hit,
  keysFor,
  move,
  nearest,
  origin,
  sameOrder,
  validateLayout
} from './geometry';
import type { Frame, PreviewClock, Runtime } from './runtime';

const grid = {
  columns: 4,
  itemWidth: 75.5,
  itemHeight: 47.25,
  gap: 5.25,
  rtl: false
};
const indices = (length: number) => Array.from({ length }, (_, i) => i);

test('physical pointer coordinates select the same logical slots in LTR and RTL', () => {
  for (const rtl of [false, true]) {
    const layout = { ...grid, rtl };
    for (let from = 0; from < 11; from++) {
      const o = origin(from, layout);
      assert.equal(hit(o.x + 0.1, o.y + 0.1, layout, 11), from);
      assert.equal(hit(o.x + layout.itemWidth, o.y, layout, 11), -1);
      assert.equal(hit(o.x, o.y + layout.itemHeight, layout, 11), -1);
      for (let to = 0; to < 11; to++) {
        const d = displacement(from, to, layout);
        assert.equal(nearest(from, d.x, d.y, layout, 11), to);
      }
    }
    const empty = origin(11, layout);
    assert.equal(hit(empty.x, empty.y, layout, 11), -1);
    assert.equal(hit(-1, 0, layout, 11), -1);
    assert.equal(nearest(0, rtl ? -1e5 : 1e5, 1e5, layout, 11), 10);
  }
});

test('horizontal and vertical switches resist noisy reversals, including RTL', () => {
  for (const rtl of [false, true]) {
    const layout = { ...grid, itemWidth: 90, itemHeight: 90, gap: 8, rtl };
    for (const vertical of [false, true]) {
      const step = vertical ? layout.columns : 1;
      let current = 0;
      const path = [50, 48, 55, 50, 48, 43].map(offset => {
        const x = vertical ? 0 : rtl ? -offset : offset;
        current = nearest(0, x, vertical ? offset : 0, layout, 11, current);
        return current;
      });
      assert.deepEqual(path, [0, 0, step, step, step, 0]);
    }
  }
});

test('insertion projections match immutable order, preserve references and reject duplicate keys', () => {
  const data = indices(13).map(id => ({ id }));
  for (const from of indices(data.length)) {
    for (const to of indices(data.length)) {
      const next = move(data, from, to);
      assert.equal(data === next, from === to);
      data.forEach((v, i) => assert.equal(next[destination(i, from, to)], v));
      assert.equal(
        sameOrder(
          keysFor(next, x => String(x.id)),
          keysFor(data, x => String(x.id))
        ),
        from === to
      );
    }
  }
  assert.throws(() => keysFor([1, 1], String), /Duplicate/);
  assert.throws(() => validateLayout({ ...grid, itemWidth: 0 }));
  assert.throws(() => validateLayout({ ...grid, columns: 2.5 }));
});

test('the staged displacement holds before and after each mask direction', () => {
  for (const masked of [true, false]) {
    for (const dx of [-180.5, 0, 170]) {
      for (const dy of [-40, 0, 55.25]) {
        const staged = stage(dx, dy, masked, 1);
        const old = exposed(staged, masked);
        const next = exposed(staged, !masked);
        assert.equal(old.tx, dx);
        assert.equal(old.ty, dy);
        assert.equal(next.tx, 0);
        assert.equal(next.ty, 0);
      }
    }
  }
});

// Drive the actual UI state machine with fake channels, immediate preview
// displacements and a virtual animation clock. No native timing claims.
const channel = <T>(value: T) => ({ value }) as SharedValue<T>;
function fixture(t: TestContext, count = 8, duration = 48) {
  const original = globalThis.requestAnimationFrame;
  const queue: FrameRequestCallback[] = [];
  let now = 0;
  globalThis.requestAnimationFrame = cb => queue.push(cb);
  t.after(() => {
    globalThis.requestAnimationFrame = original;
  });
  const tick = () => {
    now += 16;
    for (const callback of queue.splice(0)) callback(now);
  };
  const flush = () => {
    let n = 0;
    while (queue.length) {
      assert.ok(n++ < 100, 'UI loop failed to settle');
      tick();
    }
  };
  const frame: Frame = {
    layout: grid,
    revision: 1,
    duration,
    driver: 'relative',
    cells: indices(count).map(() => ({
      motion: channel(pose()),
      masked: false
    }))
  };
  const requests: number[][] = [];
  let writes = 0;
  const rt: Runtime = {
    frame: channel<Frame | null>(frame),
    drag: channel<Runtime['drag']['value']>(null),
    sequence: channel(0),
    request: (...args) => {
      requests.push(args);
    },
    displace: (motion, target) => {
      motion.value = target;
      writes++;
    }
  };
  return { rt, tick, flush, requests, writes: () => writes };
}

test('one preview clock retargets only the crossed range and releases its queue', t => {
  const { rt, tick, flush, requests } = fixture(t, 100, 64);
  const clock = channel<PreviewClock['value']>(null);
  rt.clock = clock;
  const cells = rt.frame.value!.cells;
  begin(rt, 0);
  moveTo(rt, 99);
  assert.equal(clock.value?.slides.size, 99);
  tick();
  tick();
  const prior = cells[2].motion.value;
  assert.notDeepEqual(prior, pose());
  moveTo(rt, 1);
  assert.deepEqual(cells[2].motion.value, prior);
  tick();
  tick();
  assert.ok(Math.abs(cells[2].motion.value.tx) < Math.abs(prior.tx));
  flush();
  assert.equal(clock.value, null);
  for (let i = 2; i < 100; i++) assert.deepEqual(cells[i].motion.value, pose());
  moveTo(rt, 90);
  tick();
  release(rt);
  flush();
  assert.equal(clock.value, null);
  assert.equal(requests.length, 1);
  assert.equal(requests[0][3], 90);
});

function reordered(frame: Frame, oldSlots: number[]): Frame {
  return {
    ...frame,
    revision: frame.revision + 1,
    cells: oldSlots.map((i, j) => {
      const cell = frame.cells[i];
      return {
        motion: cell.motion,
        masked: i === j ? cell.masked : !cell.masked
      };
    })
  };
}

function assertClear(rt: Runtime) {
  assert.equal(rt.drag.value, null);
  for (const cell of rt.frame.value!.cells)
    assert.deepEqual(cell.motion.value, pose());
}

for (const duration of [0, 48]) {
  const kind = duration ? 'already-settled' : 'zero-duration';
  test(`${kind} relative drop has a cancellable staging frame before publication`, t => {
    const { rt, requests, tick, flush } = fixture(t, 2, duration);
    const dx = grid.itemWidth + grid.gap;
    const drop = () => {
      const id = begin(rt, 0);
      moveBy(rt, id, duration ? dx : dx + 2, 0);
      release(rt, id);
      assert.equal(rt.drag.value?.phase, 'settling');
      return id;
    };

    cancel(rt, drop());
    flush();
    assertClear(rt);
    assert.deepEqual(requests, []);

    const rejected = drop();
    tick();
    cancel(rt, rejected);
    flush();
    assertClear(rt);
    assert.deepEqual(requests, []);

    const accepted = drop();
    tick();
    // At the mapper finalizer boundary no request may have been published.
    assert.equal(rt.drag.value?.phase, 'pending');
    assert.deepEqual(
      rt.frame.value!.cells[0].motion.value,
      stage(dx, 0, false, 1)
    );
    assert.deepEqual(requests, []);
    tick();
    assert.deepEqual(requests, [[1, accepted, 0, 1]]);
  });
}

test('a timed relative drop publishes on the frame immediately after its final tween', t => {
  const { rt, tick, requests } = fixture(t, 2, 32);
  dragTo(rt, 0, 1);
  tick(); // start
  tick(); // 16 ms
  tick(); // 32 ms
  assert.equal(rt.drag.value?.phase, 'pending');
  assert.deepEqual(requests, []);
  tick();
  assert.deepEqual(requests, [[1, 1, 0, 1]]);
});

test('web and control drops without animation publish immediately', t => {
  const { rt, requests } = fixture(t, 2, 0);
  for (const driver of ['web', 'control'] as const) {
    rt.frame.value!.driver = driver;
    dragTo(rt, 0, 1);
    assert.deepEqual(requests.pop(), [1, rt.drag.value!.id, 0, 1]);
    cancel(rt);
    assertClear(rt);
  }
});

test('repeated long and adjacent moves hold the target through alternating phases and zero every pose', t => {
  const { rt, requests, flush } = fixture(t, 100, 32);
  for (let i = 0; i < 128; i++) {
    const old = rt.frame.value!;
    const from = (37 * i) % 100;
    const to = (from + (i % 3 ? 1 : 63)) % 100;
    dragTo(rt, from, to);
    assert.equal(requests.length, i);
    flush();
    const id = rt.drag.value!.id;
    assert.deepEqual(requests[i], [old.revision, id, from, to]);
    const next = reordered(old, move(indices(100), from, to));
    assert.ok(matches(old, next, { from, to }));
    for (const [j, cell] of old.cells.entries()) {
      const delta = displacement(j, destination(j, from, to), grid);
      const held = exposed(cell.motion.value, cell.masked);
      assert.ok(held.tx === delta.x && held.ty === delta.y);
    }
    commit(rt, next, id);
    assert.equal(rt.drag.value?.phase, 'resetting');
    for (const cell of next.cells) {
      const held = exposed(cell.motion.value, cell.masked);
      assert.ok(held.tx === 0 && held.ty === 0);
    }
    flush();
    assertClear(rt);
  }
});

test('invalid coordinates cancel only the gesture that owns the grid', t => {
  const { rt, requests, flush } = fixture(t);
  for (const [dx, dy] of [
    [NaN, 0],
    [1, Infinity],
    [-Infinity, 2]
  ]) {
    const id = begin(rt, 1);
    moveTo(rt, 5);
    moveBy(rt, id - 1, dx, dy);
    assert.equal(rt.drag.value?.phase, 'dragging');
    moveBy(rt, id, dx, dy);
    release(rt, id);
    flush();
    assertClear(rt);
    assert.deepEqual(requests, []);
  }
});

test('only crossed siblings receive preview writes. Retracing cannot leave stale offsets', t => {
  const { rt, requests, writes, flush } = fixture(t, 400);
  const id = begin(rt, 1);
  const active = rt.frame.value!.cells[1].motion;
  moveBy(rt, id, 3, 5);
  const first = active.value;
  for (let i = 0; i < 1000; i++) moveBy(rt, id, 3, 5);
  assert.equal(active.value, first);
  assert.equal(writes(), 0);
  moveTo(rt, 3);
  assert.equal(writes(), 2);
  moveTo(rt, 0);
  assert.equal(writes(), 5);
  assert.deepEqual(requests, []);
  release(rt);
  release(rt);
  flush();
  assert.equal(requests.length, 1);
  cancel(rt, id);
  flush();
  assertClear(rt);
});

test('a long retrace leaves settled siblings untouched during cleanup', t => {
  const { rt, flush } = fixture(t, 400);
  for (const outcome of ['accepted', 'cancelled', 'external']) {
    const frame = rt.frame.value!;
    const id = begin(rt, 0);
    moveTo(rt, 399);
    moveTo(rt, 1);
    const settled = frame.cells.slice(2).map(cell => cell.motion.value);
    if (outcome === 'cancelled') cancel(rt, id);
    else if (outcome === 'external') {
      const slots = indices(400);
      commit(rt, reordered(frame, slots), 0);
    } else {
      release(rt, id);
      flush();
      commit(rt, reordered(frame, move(indices(400), 0, 1)), id);
    }
    flush();
    assertClear(rt);
    settled.forEach((value, i) =>
      assert.equal(frame.cells[i + 2].motion.value, value)
    );
  }
});

test('a replaced target corrects siblings that never changed committed index', t => {
  const { rt, flush } = fixture(t, 4);
  dragTo(rt, 0, 3);
  flush();
  const old = rt.frame.value!;
  const oldSlots = [1, 0, 2, 3];
  const next = reordered(old, oldSlots);
  assert.ok(!matches(old, next, { from: 0, to: 3 }));
  commit(rt, next, 0);
  assert.equal(rt.drag.value?.phase, 'rollback');
  assert.ok(next.cells[2].motion.value.tx !== 0);
  assert.ok(next.cells[3].motion.value.tx !== 0);
  flush();
  assertClear(rt);
});

test('resize, key replacement and stale phase cannot qualify as an exact acknowledgment', t => {
  const { rt, requests, tick, flush } = fixture(t);
  dragTo(rt, 1, 6);
  tick();
  const old = rt.frame.value!;
  const intent = { from: 1, to: 6 };
  const oldSlots = move(indices(8), 1, 6);
  const next = reordered(old, oldSlots);
  const resized = { ...next, layout: { ...grid, columns: 3 } };
  assert.ok(!matches(old, resized, intent));
  const rebound = reordered(old, oldSlots);
  rebound.cells[1].motion = channel(pose());
  assert.ok(!matches(old, rebound, intent));
  next.cells[2].masked = !next.cells[2].masked;
  assert.ok(!matches(old, next, intent));
  commit(rt, resized, 0);
  flush();
  assertClear(rt);
  assert.deepEqual(requests, []);
});

test('interruption, rejection, stale callbacks and disposal retire only the current owner', t => {
  const { rt, requests, tick, flush } = fixture(t);
  dragTo(rt, 0, 5);
  const first = rt.drag.value!.id;
  tick();
  assert.equal(begin(rt, 2), 0);
  cancel(rt, first);
  flush();
  assertClear(rt);
  assert.equal(requests.length, 0);
  const second = begin(rt, 4);
  moveTo(rt, 2);
  cancel(rt, first);
  release(rt, first);
  assert.equal(rt.drag.value?.id, second);
  release(rt, second);
  flush();
  assert.equal(requests.length, 1);
  cancel(rt, second);
  flush();
  assertClear(rt);
  const old = rt.frame.value!;
  dragTo(rt, 2, 3);
  tick();
  commit(rt, null, 0);
  flush();
  assert.equal(requests.length, 1);
  for (const cell of old.cells) assert.deepEqual(cell.motion.value, pose());
});

test('a second external commit before reset cannot release an obsolete layout', t => {
  const { rt, flush } = fixture(t, 4);
  dragTo(rt, 0, 3);
  flush();
  const next = reordered(rt.frame.value!, [1, 2, 3, 0]);
  commit(rt, next, rt.drag.value!.id);
  const slots = [0, 2, 1, 3];
  commit(rt, reordered(next, slots), 0);
  flush();
  assertClear(rt);
});
