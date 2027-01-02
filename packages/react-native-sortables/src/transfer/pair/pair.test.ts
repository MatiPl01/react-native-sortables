import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import type { SharedValue } from 'react-native-reanimated';

import { moveBetween } from '../../shared/moveBetween';
import { createWindow } from '../../virtualization/window/registry';
import { createRetention } from '../retention';
import { canMove } from '../slotUtils';
import type { Intent } from '../types';
import {
  begin,
  cancel,
  type Frame,
  hit,
  install,
  jump,
  moveAt,
  moveTo,
  ready,
  release,
  run,
  type Runtime
} from './engine';
import { pairLayout, pendingBox, pick, rememberPair } from './model';

const left = {
  key: 'left',
  data: [1, 2, 3],
  columns: 1,
  virtual: { height: 240 },
  itemHeight: 48
};
const right = { ...left, key: 'right', data: [4, 5], itemHeight: 60 };
const props = { width: 332, sections: [left, right], keyExtractor: String };
const box = <T>(value: T) => ({ value }) as SharedValue<T>;

function setup(t: TestContext, a = 100_000, b = 100_000) {
  const layout = pairLayout(props, 40);
  layout.lanes[0].count = a;
  layout.lanes[1].count = b;
  const queue: FrameRequestCallback[] = [];
  const raf = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = callback => queue.push(callback);
  t.after(() => {
    globalThis.requestAnimationFrame = raf;
  });
  let now = 0;
  function tick(step = 10) {
    now += step;
    queue.shift()!(now);
  }
  function flush() {
    let count = 0;
    while (queue.length) {
      if (++count > 50) throw new Error('Unbounded frame callbacks');
      tick();
    }
  }
  const changes: Intent[] = [];
  const retired: number[] = [];
  const lifts: number[] = [];
  const rt: Runtime = {
    sequence: box(0),
    frame: box<Frame | null>({ ...layout, revision: 1 }),
    point: box({ x: 0, y: 0 }),
    box: box({ x: 0, y: 0, width: 0, height: 0 }),
    held: box<string | null>(null),
    drag: box<Runtime['drag']['value']>(null),
    panes: [0, 1].map(() => ({ offset: box(0), edge: box(0), jump: box(-1) })),
    lift: (_, id) => lifts.push(id),
    publish: (_, id, move) => changes.push(move),
    retire: id => retired.push(id)
  };
  return { rt, changes, retired, lifts, tick, flush };
}

test('independent long scroll offsets resolve both directions and the preview survives delayed acceptance', t => {
  const { rt, changes, flush, retired } = setup(t);
  const a = { section: 0, index: 90_000 };
  const b = { section: 1, index: 70_000 };
  for (const to of [a, b]) {
    const pane = rt.panes[to.section];
    jump(rt, to);
    pane.offset.value = pane.jump.value;
  }
  const from = { x: 20, y: 152 };
  const to = { x: 200, y: 152 };
  assert.deepEqual(hit(rt, from), a);
  assert.deepEqual(hit(rt, to), b);
  const id = begin(rt, a, from);
  moveAt(rt, to, id);
  release(rt, id);
  flush();
  assert.equal(rt.held.value, null);
  assert.equal(changes.length, 0);
  ready(rt, id, 'body');
  flush();
  assert.equal(rt.drag.value?.phase, 'pending');
  assert.equal(rt.held.value, 'body');
  assert.deepEqual(changes, [{ from: a, to: b }]);
  assert.deepEqual(rt.box.value, { x: 172, y: 122, width: 160, height: 60 });
  install(rt, { ...rt.frame.value!, revision: 2 });
  assert.equal(rt.held.value, null);
  assert.deepEqual(retired, [id]);
  run(rt, { from: b, to: a });
  ready(rt, id + 1, 'body');
  flush();
  assert.deepEqual(changes[1], { from: b, to: a });
  cancel(rt);
  flush();
  assert.equal(rt.drag.value, null);
  assert.equal(rt.held.value, null);
  assert.deepEqual(retired, [id, id + 1]);
});

test('a final touch on a header or outside the board cancels a valid preview', t => {
  const { rt, changes, flush } = setup(t);
  rt.frame.value!.lanes[0].height = 192;
  for (const up of [
    { x: 162, y: 31 },
    { x: 200, y: 31 },
    { x: 162, y: 224 }, // Outside the shorter pane's vertical span.
    { x: 200, y: 272 },
    { x: NaN, y: 105 },
    { x: 332, y: 268 },
    { x: -1, y: 268 }
  ]) {
    const id = begin(rt, { section: 0, index: 1 });
    ready(rt, id, 'body');
    moveAt(rt, { x: 200, y: 268 }, id);
    assert.ok(rt.panes[1].edge.value > 0);
    release(rt, id, up);
    flush();
    assert.equal(rt.panes[1].edge.value, 0);
    assert.equal(rt.drag.value, null);
    assert.equal(rt.held.value, null);
    assert.equal(changes.length, 0);
  }
});

test('a gutter release keeps the last row even without a final move event', t => {
  const { rt, changes, flush } = setup(t);
  const from = { section: 0, index: 1 };
  const id = begin(rt, from);
  moveAt(rt, { x: 200, y: 100 }, id);
  moveAt(rt, { x: 200, y: 268 }, id);
  assert.ok(rt.panes[1].edge.value > 0);
  release(rt, id, { x: 160, y: 32 });
  assert.equal(rt.panes[1].edge.value, 0);
  ready(rt, id, 'body');
  flush();
  assert.deepEqual(changes, [{ from, to: { section: 1, index: 3 } }]);
  assert.equal(rt.box.value.y, 212);
});

test('moving along the gutter holds the slot and stops scrolling until re-entry', t => {
  const { rt, changes, flush } = setup(t);
  const target = () => rt.drag.value?.to;
  const id = begin(rt, { section: 0, index: 1 });
  ready(rt, id, 'body');
  moveAt(rt, { x: 10, y: 268 }, id);
  assert.ok(rt.panes[0].edge.value > 0);
  assert.equal(rt.panes[1].edge.value, 0);
  moveAt(rt, { x: 162, y: 268 }, id);
  assert.deepEqual(target(), { section: 0, index: 4 });
  assert.equal(rt.panes[0].edge.value, 0);
  const pointer = { x: 200, y: 268 };
  moveAt(rt, pointer, id);
  assert.ok(rt.panes[1].edge.value > 0);
  assert.equal(rt.panes[0].edge.value, 0);
  assert.equal(target()?.index, 3);
  rt.panes[1].offset.value += 600;
  moveAt(rt, pointer, id);
  assert.equal(target()?.index, 13);
  assert.equal(rt.panes[0].offset.value, 0);
  const gutter = { x: 171, y: 33 };
  moveAt(rt, gutter, id);
  assert.equal(rt.panes[1].edge.value, 0);
  assert.equal(rt.box.value.height, 60);
  assert.deepEqual(rt.point.value, gutter);
  rt.panes[1].offset.value += 60;
  moveAt(rt, gutter, id);
  assert.deepEqual(target(), { section: 1, index: 13 });
  moveAt(rt, { x: 120, y: 130 }, id);
  moveAt(rt, { x: 160, y: 268 }, id);
  release(rt, id);
  flush();
  assert.deepEqual(changes, [
    { from: { section: 0, index: 1 }, to: { section: 0, index: 2 } }
  ]);
});

test('the gutter cannot resurrect an invalidated or cancelled target', t => {
  const { rt, changes, flush } = setup(t);
  const lane = rt.frame.value!.lanes[1];
  const gap = { x: 165, y: 105 };
  for (const reason of ['disabled', 'full', 'outside', 'cancel', 'no-op']) {
    lane.disabled = reason === 'disabled';
    lane.maxItems = reason === 'full' ? lane.count : lane.count + 1;
    const id = begin(rt, { section: 0, index: 1 });
    ready(rt, id, 'body');
    if (reason !== 'no-op') {
      moveAt(rt, { x: 140, y: 50 }, id);
      moveAt(rt, { x: 220, y: 150 }, id);
    }
    if (reason === 'outside') moveAt(rt, { x: -1, y: 105 }, id);
    moveAt(rt, gap, id);
    if (reason === 'cancel') cancel(rt, id);
    release(rt, id, gap);
    flush();
    assert.equal(rt.drag.value, null, reason);
    assert.deepEqual(changes, [], reason);
  }
});

test('empty destination, full viewport append, same-pane reorder and distant scripted jumps', async t => {
  for (const [count, from, to] of [
    [0, { section: 0, index: 0 }, { section: 1, index: 0 }],
    [4, { section: 0, index: 0 }, { section: 1, index: 4 }],
    [12, { section: 1, index: 0 }, { section: 1, index: 2 }],
    [100_000, { section: 0, index: 0 }, { section: 1, index: 75_321 }]
  ] as const)
    await t.test('destination with ' + count + ' items', t => {
      const { rt, changes, flush } = setup(t, 12, count);
      run(rt, { from, to });
      ready(rt, 1, 'body');
      const destination = rt.panes[1];
      if (destination.jump.value >= 0)
        destination.offset.value = destination.jump.value;
      flush();
      assert.deepEqual(changes, [{ from, to }]);
      assert.equal(
        rt.box.value.y,
        32 + to.index * 60 - destination.offset.value
      );
      install(rt, null);
      assert.equal(rt.drag.value, null);
    });
});

for (const mode of ['scripted', 'pointer']) {
  test(mode + ' append waits for the real footer after a clamped scroll', t => {
    const { rt, changes, tick, flush } = setup(t, 12, 4);
    rt.frame.value!.duration = 0;
    const pane = rt.panes[1];
    const from = { section: 0, index: 1 };
    const to = { section: 1, index: 4 };
    if (mode === 'scripted') {
      run(rt, { from, to });
      ready(rt, 1, 'body');
    } else {
      const id = begin(rt, from);
      ready(rt, id, 'body');
      moveAt(rt, { x: 200, y: 268 }, id);
      assert.equal(rt.drag.value?.to?.index, 3);
      pane.offset.value = 12;
      moveAt(rt, { x: 200, y: 268 }, id);
      release(rt, id);
    }
    assert.equal(pane.jump.value, 60);
    pane.jump.value = -1; // The viewport consumed the jump but clamped it.
    tick();
    assert.equal(pane.jump.value, 60);
    assert.equal(rt.held.value, 'body');
    assert.equal(changes.length, 0);
    pane.offset.value = 60;
    pane.jump.value = -1;
    flush();
    assert.deepEqual(changes, [{ from, to }]);
    assert.equal(pendingBox(rt.frame.value!, to, pane.offset.value).height, 60);
  });
}

test('a permanently clipped append releases its preview and never publishes', t => {
  const { rt, changes, tick, retired, flush } = setup(t, 12, 4);
  run(rt, { from: { section: 0, index: 0 }, to: { section: 1, index: 4 } });
  ready(rt, 1, 'body');
  tick();
  tick(1100);
  flush();
  assert.equal(rt.drag.value, null);
  assert.equal(rt.held.value, null);
  assert.deepEqual(retired, [1]);
  assert.equal(changes.length, 0);
});

test('scrolling during delayed approval clips at either edge and rollback starts from the actual lane', t => {
  const { rt, flush } = setup(t);
  const to = { section: 1, index: 3 };
  run(rt, { from: { section: 0, index: 1 }, to });
  ready(rt, 1, 'body');
  flush();
  const f = rt.frame.value!;
  const upper = pendingBox(f, to, 200);
  assert.deepEqual([upper.y, upper.height, upper.shift], [32, 40, -20]);
  const lower = pendingBox(f, { ...to, index: 5 }, 75);
  assert.deepEqual([lower.y, lower.height, lower.shift], [257, 15, 0]);
  rt.panes[1].offset.value = 600;
  assert.equal(pendingBox(f, to, 600).height, 0);
  cancel(rt);
  assert.equal(rt.box.value.y, 32);
  flush();
  assert.equal(rt.drag.value, null);
});

test('obsolete activation, late preview, cancellation and replacement cannot publish', t => {
  const { rt, changes, lifts, flush } = setup(t);
  const start = { section: 0, index: 0 };
  rt.panes[0].offset.value = 48;
  assert.equal(begin(rt, start, { x: 40, y: 56 }), 0);
  rt.panes[0].offset.value = 0;
  const id = begin(rt, start);
  cancel(rt, id);
  const next = begin(rt, start);
  ready(rt, id, 'obsolete');
  assert.equal(rt.held.value, null);
  ready(rt, next, 'current');
  moveTo(rt, { section: 1, index: 1 });
  release(rt, next);
  install(rt, { ...rt.frame.value!, revision: 2 });
  flush();
  assert.deepEqual(lifts, [id, next]);
  assert.deepEqual(changes, []);
  assert.equal(rt.drag.value, null);
  assert.equal(rt.held.value, null);
});

test('resizing a committed pair reuses keys only for the same arrays and extractor', () => {
  let calls = 0;
  const keyExtractor = (id: number) => {
    calls++;
    return String(id);
  };
  pairLayout({ ...props, keyExtractor }, 150);
  assert.equal(calls, 5);
  rememberPair(props.sections, keyExtractor);

  const resized = {
    width: 420,
    sections: [{ ...left }, { ...right }],
    keyExtractor
  };
  assert.equal(pairLayout(resized, 150).lanes[0].width, 204);
  assert.equal(calls, 5);
  assert.throws(
    () => pairLayout({ ...resized, keyExtractor: () => 'duplicate' }, 150),
    /unique/
  );
  assert.throws(
    () =>
      pairLayout(
        { ...resized, sections: [{ ...left, data: [4] }, right] },
        150
      ),
    /unique/
  );
  assert.throws(
    () =>
      pairLayout(
        { ...resized, sections: [left, { ...right, data: [1] }] },
        150
      ),
    /unique/
  );
});

test('keys remain global, immutable accepted arrays avoid rescan, and capacities protect the receiver', () => {
  let calls = 0;
  const keyExtractor = (item: number) => {
    calls++;
    return String(item);
  };
  const layout = pairLayout({ ...props, keyExtractor }, 150);
  assert.equal(calls, 5);
  const from = { section: 0, index: 0 };
  assert.equal(pick(layout, { x: 50, y: 240 }, [0, 0]), null);
  layout.lanes[1].maxItems = 2;
  assert.equal(canMove(layout.lanes, from, { section: 1, index: 1 }), false);
  const move = {
    key: '1',
    fromSection: 'left',
    fromIndex: 0,
    toSection: 'right',
    toIndex: 2
  };
  const next = moveBetween(props.sections, move, keyExtractor)!;
  rememberPair(next, keyExtractor);
  calls = 0;
  pairLayout({ ...props, sections: next, keyExtractor }, 150);
  assert.equal(calls, 0);
  const duplicate = { ...right, data: [3] };
  assert.throws(
    () =>
      pairLayout(
        { ...props, sections: [next[0], duplicate], keyExtractor },
        150
      ),
    /unique/
  );
});

test('two independent windows pin once, survive source eviction and release after target binding', async () => {
  const windows = [createWindow(), createWindow()];
  const [a, b] = windows.map(createRetention);
  const off = windows[0].bind(10);
  a.retain(1, 10, -1);
  off();
  b.retain(1, -1, 99_999);
  assert.deepEqual(windows[0].snapshot(), [10]);
  assert.deepEqual(windows[1].snapshot(), [99_999]);
  a.commit(1);
  b.commit(1);
  a.retire(1);
  b.retire(1);
  assert.deepEqual(windows[0].snapshot(), []);
  const detach = windows[1].bind(99_999);
  await Promise.resolve();
  detach();
  assert.deepEqual(windows[1].snapshot(), []);
});
