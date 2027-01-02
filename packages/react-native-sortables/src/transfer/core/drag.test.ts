import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';

import type { SharedValue } from 'react-native-reanimated';

import { exposed, pose } from '../../motion/utils';
import { moveBetween } from '../../shared/moveBetween';
import { flow, prepare, rect } from '../layout';
import type { Intent, TransferSection } from '../types';
import {
  begin,
  beginAt,
  cancel,
  install,
  moveAt,
  moveTo,
  release
} from './drag';
import type { Cell, Frame, Landing, Runtime } from './runtime';

const box = <T>(value: T) => ({ value }) as SharedValue<T>;
const regular: TransferSection<number>[] = [
  { key: 'G', columns: 2, data: [1, 2, 3], itemHeight: 53, gap: 6 },
  { key: 'L', columns: 1, data: [4, 5], itemHeight: 40, gap: 4 },
  { key: 'E', columns: 3, data: [], itemHeight: 36 }
];
// Removing one item from a full row leaves its height unchanged.
const fullGrid = { ...regular[0], data: [1, 2, 3, 6] };

// Exercise the actual UI worklets using small fake channels and a deterministic
// callback clock. This verifies their state machine, not Fabric frame ordering.
function fixture(t: TestContext, native = true, long = false) {
  let queue: FrameRequestCallback[] = [];
  let now = 0;
  const original = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = callback => queue.push(callback);
  t.after(() => {
    globalThis.requestAnimationFrame = original;
  });
  function tick() {
    now += 10;
    const callbacks = queue;
    queue = [];
    for (const callback of callbacks) callback(now);
  }
  function flush() {
    let n = 0;
    while (queue.length) {
      if (++n > 40) throw new Error('Unbounded callbacks');
      tick();
    }
  }

  const requests: { version: number; id: number; move: Intent }[] = [];
  const previews: number[] = [];
  const runtime: Runtime = {
    drag: box<Runtime['drag']['value']>(null),
    frame: box<Frame | null>(null),
    sequence: box(0),
    extent: box(0),
    point: box({ x: 0, y: 0 }),
    list: long
      ? {
          landing: box<Landing | null>(null),
          sourceIndex: box(-1),
          insertAt: box(-1),
          edge: box(0),
          dwell: box(0),
          offset: box(0),
          requestOffset: box(-1)
        }
      : null,
    request: (version, id, move) => requests.push({ version, id, move }),
    preview: (_revision, _id, index) => previews.push(index)
  };
  let sections = long
    ? [
        { ...regular[0], minRows: 2 },
        {
          key: 'V',
          columns: 1,
          data: Array.from({ length: 10_000 }, (_, i) => 10 + i),
          itemHeight: 48,
          virtual: { height: 240 }
        }
      ]
    : regular;
  let cells = new Map<string, Cell>();
  let revision = 0;

  function observe(next: TransferSection<number>[], ack = 0) {
    const { layout } = prepare({
      width: 307,
      ...(next.some(s => s.wrap) && {
        width: 100,
        sectionGap: 0,
        headerHeight: 0,
        getItemWidth: (id: number) => id
      }),
      sections: next,
      keyExtractor: String
    });
    const home = flow(layout);
    const previous = cells;
    cells = new Map();
    function bind(id: string, section: number, index: number) {
      const prior = previous.get(id);
      const slot = { section, index };
      const origin =
        index === -3
          ? { x: 0, y: 0, width: 307, height: 48 }
          : rect(layout, home, slot);
      const changed =
        prior && (prior.origin.x !== origin.x || prior.origin.y !== origin.y);
      const masked =
        !!native && !!prior && (changed ? !prior.masked : prior.masked);
      cells.set(id, {
        origin,
        slot,
        masked,
        motion: prior?.motion ?? box(pose()),
        size:
          index >= 0 || index === -3
            ? (prior?.size ??
              box({ width: origin.width, height: origin.height }))
            : undefined
      });
    }
    next.forEach((section, i) => {
      bind(section.key, i, -1);
      if (section.virtual) {
        bind('VList', i, -2);
        bind('preview', i, -3);
      } else
        section.data.forEach((item, index) => bind(String(item), i, index));
    });
    sections = next;
    install(
      runtime,
      {
        revision: ++revision,
        native,
        layout,
        home,
        cells: Array.from(cells.values()),
        duration: 40
      },
      ack
    );
  }
  function accept() {
    const {
      id,
      move: { from, to }
    } = requests[requests.length - 1];
    const next = moveBetween(
      sections,
      {
        key: String(sections[from.section].data[from.index]),
        fromIndex: from.index,
        fromSection: sections[from.section].key,
        toIndex: to.index,
        toSection: sections[to.section].key
      },
      String
    );
    assert.ok(next);
    observe(next, id);
  }
  function visual(key: string) {
    const { origin, motion, size, masked } = cells.get(key)!;
    const d = exposed(motion.value, masked);
    return {
      x: origin.x + d.tx,
      y: origin.y + d.ty,
      width: size?.value.width ?? origin.width,
      height: size?.value.height ?? origin.height
    };
  }
  function settled() {
    assert.equal(runtime.drag.value, null);
    assert.equal(runtime.extent.value, 0);
    for (const cell of cells.values()) {
      assert.deepEqual(cell.motion.value, pose());
      if (cell.size)
        assert.deepEqual(cell.size.value, {
          width: cell.origin.width,
          height: cell.origin.height
        });
    }
    if (runtime.list) {
      assert.equal(runtime.list.edge.value, 0);
      assert.equal(runtime.list.landing?.value, null);
      assert.equal(runtime.list.insertAt.value, -1);
      assert.equal(runtime.list.sourceIndex.value, -1);
    }
  }
  observe(sections);
  return {
    runtime,
    requests,
    previews,
    tick,
    flush,
    observe,
    accept,
    visual,
    settled,
    get cells() {
      return cells;
    },
    get sections() {
      return sections;
    }
  };
}

for (const native of [true, false]) {
  test(
    (native ? 'staged' : 'direct') +
      ' handoff holds visual positions for cards and headers on repeated transfers',
    t => {
      const f = fixture(t, native);
      const rt = f.runtime;
      const channels = new Map(
        Array.from(f.cells, ([key, cell]) => [key, cell.motion])
      );
      for (let n = 0; n < 18; n++) {
        const from = n % 3;
        const to = (n + 1) % 3;
        const id = begin(rt, { section: from, index: 0 });
        assert.ok(id);
        moveTo(rt, { section: to, index: 0 });
        f.tick();
        release(rt, id);
        f.flush();
        assert.equal(f.requests.length, n + 1);
        assert.equal(rt.drag.value?.phase, 'pending');
        const before = new Map(
          Array.from(f.cells.keys(), key => [key, f.visual(key)])
        );
        f.accept();
        for (const [key, cell] of f.cells) {
          assert.equal(cell.motion, channels.get(key));
          assert.deepEqual(before.get(key), cell.origin);
          assert.deepEqual(f.visual(key), cell.origin);
        }
        f.flush();
        f.settled();
      }
      assert.deepEqual(f.sections, regular);
    }
  );
}

test('local moves resume unfinished siblings and release the fast path on transfer', t => {
  const f = fixture(t);
  const rt = f.runtime;
  const home = rt.frame.value!.home;
  const from = { section: 0, index: 0 };
  const third = f.visual('3');
  const id = begin(rt, from);
  moveTo(rt, { section: 0, index: 2 });
  f.tick();
  f.tick();
  assert.notDeepEqual(f.visual('3'), third);
  moveTo(rt, { section: 0, index: 1 });
  f.flush();
  assert.equal(rt.drag.value!.positions, home);
  assert.deepEqual(f.visual('3'), third);
  const list = f.visual('4');
  moveTo(rt, { section: 1, index: 0 });
  f.tick();
  f.tick();
  assert.notDeepEqual(f.visual('4'), list);
  moveTo(rt, from);
  moveTo(rt, { section: 0, index: 1 });
  f.flush();
  assert.deepEqual(f.visual('4'), list);
  cancel(rt, id);
  f.flush();
  f.settled();
});

test('a wrapped swap carries reflow past the pair and retargets it on reversal', t => {
  const f = fixture(t);
  const rt = f.runtime;
  const data = [59, 42, 38, 12, 41, 21, 74, 19, 80, 11];
  f.observe([{ key: 'wrap', columns: 1, itemHeight: 40, wrap: true, data }]);
  const start = { section: 0, index: 0 };
  const id = begin(rt, start);
  const before = f.visual('21');

  moveTo(rt, { section: 0, index: 1 });
  f.tick();
  f.tick();
  assert.notDeepEqual(f.visual('21'), before);
  assert.deepEqual(rt.drag.value!.range, { first: 0, last: 5 });
  moveTo(rt, start);
  f.flush();
  assert.deepEqual(f.visual('21'), before);
  assert.equal(f.requests.length, 0);

  moveTo(rt, { section: 0, index: 1 });
  f.flush();
  assert.equal(f.visual('21').x, 53);
  release(rt, id);
  f.flush();
  f.accept();
  f.flush();
  assert.equal(f.visual('21').x, 53);
  f.settled();
});

test('a growing wrapped section also moves the following header and cards', t => {
  const f = fixture(t);
  const rt = f.runtime;
  f.observe([
    {
      key: 'wrap',
      columns: 1,
      itemHeight: 40,
      wrap: true,
      data: [70, 30, 50, 40]
    },
    { key: 'next', columns: 1, itemHeight: 40, data: [15] }
  ]);
  const id = begin(rt, { section: 0, index: 1 });
  const top = f.visual('15').y;
  moveTo(rt, { section: 0, index: 2 });
  f.flush();
  assert.equal(f.visual('next').y, top + 40);
  assert.equal(f.visual('15').y, top + 40);
  cancel(rt, id);
  f.flush();
  assert.equal(f.visual('15').y, top);
  f.settled();
});

test('morph keeps the initial grab point anchored, retracing and cancelling restores every displaced sibling', t => {
  const f = fixture(t);
  const rt = f.runtime;
  const card = f.visual('1');
  const id = beginAt(rt, {
    x: card.x + 0.3 * card.width,
    y: card.y + 0.7 * card.height
  });
  const over = { x: 90, y: f.visual('5').y + 3 };
  moveAt(rt, over, id);
  for (let n = 0; n < 6; n++) {
    f.tick();
    const r = f.visual('1');
    assert.ok(Math.abs(r.x + 0.3 * r.width - over.x) < 0.001);
    assert.ok(Math.abs(r.y + 0.7 * r.height - over.y) < 0.001);
  }
  moveTo(rt, { section: 2, index: 0 });
  f.tick();
  moveTo(rt, { section: 0, index: 2 });
  f.tick();
  moveAt(rt, { x: -30, y: 35 }, id);
  release(rt, id);
  f.flush();
  f.settled();
  assert.equal(f.requests.length, 0);
});

test('a departing grid row closes before release and reopens on return or cancellation', t => {
  const f = fixture(t);
  const rt = f.runtime;
  const { home } = rt.frame.value!;
  const start = f.visual('1');
  const header = f.visual('L');
  const id = begin(rt, { section: 0, index: 0 });
  const target = { x: 20, y: home.bands[1].top + 8 };
  moveAt(rt, target, id);
  f.flush();
  assert.deepEqual(f.visual('2'), start);
  assert.equal(f.visual('L').y, header.y - 59);
  const slot = rt.drag.value!.to;
  moveAt(rt, target, id);
  assert.deepEqual(rt.drag.value?.to, slot);
  moveAt(rt, { x: 20, y: start.y + 8 }, id);
  f.flush();
  assert.deepEqual(f.visual('L'), header);
  moveAt(rt, target, id);
  f.flush();
  assert.equal(f.visual('L').y, header.y - 59);
  cancel(rt, id);
  f.flush();
  assert.equal(f.requests.length, 0);
  assert.deepEqual(f.visual('L'), header);
  f.settled();
});

for (const incoming of [false, true]) {
  test(
    'a closing wrapped row preserves the ' +
      (incoming ? 'incoming transfer' : 'local reorder'),
    t => {
      const f = fixture(t);
      const rt = f.runtime;
      const track = { columns: 1, itemHeight: 40, wrap: true };
      const source = { ...track, key: 'source', data: [50] };
      const section = Number(incoming);
      f.observe([
        ...(incoming ? [source] : []),
        {
          ...track,
          key: 'wrap',
          data: incoming ? [70, 30, 40] : [70, 30, 50, 40]
        },
        { key: 'next', columns: 1, data: [45], itemHeight: 40 }
      ]);
      for (const dy of [null, 0, 1, 8]) {
        const count = f.requests.length;
        const id = beginAt(rt, { x: 25, y: incoming ? 20 : 60 });
        const top = section * 40;
        moveAt(rt, { x: 25, y: top + 20 }, id);
        assert.equal(rt.drag.value!.positions.bands[section].rows, 3);
        const point = { x: 75, y: top + 100 };
        moveAt(rt, point, id);
        assert.equal(rt.drag.value!.positions.bands[section].rows, 2);
        assert.deepEqual(rt.drag.value!.to, { section, index: 3 });
        const up = { ...point, y: point.y + (dy ?? 0) };
        if (dy != null) moveAt(rt, up, id);
        const expected =
          dy === 8 ? { section: section + 1, index: 0 } : { section, index: 3 };
        assert.deepEqual(rt.drag.value!.to, expected);
        assert.equal(f.requests.length, count);
        release(rt, id, up);
        f.flush();
        assert.equal(f.requests.length, count + 1);
        assert.deepEqual(f.requests[count].move.to, expected);
        cancel(rt, id);
        f.flush();
        f.settled();
        assert.equal(f.requests.length, count + 1);
      }
    }
  );
}

test('when the final wrapped row closes, a repeat holds the slot but release below the board cancels', t => {
  const f = fixture(t);
  const rt = f.runtime;
  f.observe([
    {
      key: 'only',
      columns: 1,
      itemHeight: 40,
      wrap: true,
      data: [70, 30, 50, 40]
    }
  ]);
  for (const end of [100, 60]) {
    const id = beginAt(rt, { x: 25, y: 60 });
    moveAt(rt, { x: 25, y: 20 }, id);
    assert.equal(rt.drag.value!.positions.height, 120);
    for (const y of [100, 100, 101]) {
      moveAt(rt, { x: 75, y }, id);
      assert.equal(rt.drag.value!.positions.height, 80);
      assert.deepEqual(rt.drag.value!.to, { section: 0, index: 3 });
    }
    release(rt, id, { x: 75, y: end });
    f.flush();
    if (end === 100) {
      f.settled();
      assert.equal(f.requests.length, 0);
    } else assert.deepEqual(f.requests[0].move.to, { section: 0, index: 3 });
  }
});

test('the first slot is reachable again when a wide card crosses a narrow neighbor', t => {
  const f = fixture(t);
  f.observe([
    { key: 'wrap', columns: 1, data: [64, 8], itemHeight: 40, wrap: true }
  ]);
  const rt = f.runtime;
  const id = beginAt(rt, { x: 1, y: 20 });
  moveAt(rt, { x: 11, y: 20 }, id);
  assert.equal(rt.drag.value!.to?.index, 1);
  moveAt(rt, { x: 1, y: 20 }, id);
  assert.equal(rt.drag.value!.to?.index, 0);
});

test('a top-edge grab stays in the intended column on the final grid row', t => {
  const f = fixture(t);
  f.observe([fullGrid, { ...regular[1], columns: 2, data: [5], gap: 0 }]);
  const rt = f.runtime;
  const { bands } = rt.frame.value!.home;
  const id = beginAt(rt, { x: 20, y: bands[0].top });
  const point = { x: 20, y: bands[1].top + 22 };
  for (let i = 0; i < 3; i++) {
    moveAt(rt, point, id);
    assert.deepEqual(rt.drag.value?.to, { section: 1, index: 0 });
  }
  release(rt, id, point);
  f.flush();
  assert.deepEqual(f.requests[0].move.to, { section: 1, index: 0 });
});

test('a top-edge grab in a short row can cross and reverse', t => {
  const f = fixture(t);
  f.observe([{ ...regular[1], itemHeight: 8, gap: 0 }]);
  const rt = f.runtime;
  const top = rt.frame.value!.home.bands[0].top;
  const id = beginAt(rt, { x: 10, y: top });
  moveAt(rt, { x: 10, y: top + 13 }, id);
  assert.equal(rt.drag.value?.to?.index, 1);
  moveAt(rt, { x: 10, y: top }, id);
  assert.equal(rt.drag.value?.to?.index, 0);
});

test('moving slowly over a displaced invalid section cannot reopen the source or deliver a drop', t => {
  const f = fixture(t);
  const rt = f.runtime;
  for (const limit of [{ disabled: true }, { maxItems: 0 }]) {
    f.observe([
      { ...regular[0], itemHeight: 52, gap: 8 },
      { ...regular[1], itemHeight: 52, gap: 8, columns: 2, data: [4] },
      { ...regular[2], itemHeight: 52, ...limit }
    ]);
    for (const end of [239, 243]) {
      const id = begin(rt, { section: 0, index: 2 });
      for (let y = 230; y <= end; y++) {
        moveAt(rt, { x: 24, y }, id);
        assert.equal(rt.drag.value!.to?.section, y < 240 ? 1 : undefined);
      }
      release(rt, id, { x: 24, y: end });
      f.flush();
      assert.equal(f.requests.length, 0);
      f.settled();
    }
  }
});

test('returning to the first row after a deep entry makes the next row reachable', t => {
  const f = fixture(t);
  const rt = f.runtime;
  const id = begin(rt, { section: 0, index: 0 });
  const y = rt.frame.value!.home.bands[1].top + 20;
  const move = (at: number) => moveAt(rt, { x: 20, y: at }, id);
  move(y);
  move(y + 1);
  assert.deepEqual(rt.drag.value?.to, { section: 1, index: 0 });
  const top = rt.drag.value!.positions.bands[1].top;
  move(top + 20);
  move(top + 64);
  assert.deepEqual(rt.drag.value?.to, { section: 1, index: 1 });
  release(rt, id, { x: 20, y: top + 64 });
  f.flush();
  assert.deepEqual(f.requests[0].move.to, { section: 1, index: 1 });
});

test('a disabled area that rises under the finger cannot oscillate the preview or accept a drop', t => {
  const f = fixture(t);
  f.observe([
    { ...regular[0], itemHeight: 94 },
    { ...regular[1], data: [] },
    { ...regular[2], disabled: true }
  ]);
  const rt = f.runtime;
  const id = begin(rt, { section: 0, index: 0 });
  const point = { x: 20, y: rt.frame.value!.home.bands[1].top + 2 };
  moveAt(rt, point, id);
  const preview = rt.drag.value!.positions;
  assert.ok(point.y >= preview.bands[2].top && point.y < preview.height);
  for (let i = 0; i < 3; i++) {
    moveAt(rt, point, id);
    assert.equal(rt.drag.value!.positions, preview);
  }
  release(rt, id, point);
  f.flush();
  assert.equal(f.requests.length, 0);
  f.settled();
});

test('a gap holds the last slot and preview after moving through several sections', t => {
  const f = fixture(t);
  const rt = f.runtime;
  const { home } = rt.frame.value!;
  const id = begin(rt, { section: 0, index: 0 });
  moveAt(rt, { x: 20, y: home.bands[2].top + 8 }, id);
  moveAt(rt, { x: 20, y: rt.drag.value!.positions.bands[1].top + 48 }, id);
  f.flush();
  const preview = rt.drag.value!;
  assert.equal(preview.positions.bands[1].top, home.bands[1].top - 59);
  assert.deepEqual(preview.to, { section: 1, index: 1 });
  const gap = { x: 80, y: preview.positions.bands[2].header - 1 };
  moveAt(rt, gap, id);
  f.flush();
  assert.equal(rt.drag.value?.step, preview.step);
  assert.deepEqual(rt.drag.value?.to, preview.to);
  assert.equal(f.requests.length, 0);
  release(rt, id, gap);
  f.flush();
  assert.deepEqual(rt.drag.value?.positions, preview.positions);
  assert.deepEqual(
    f.requests.map(r => r.move.to),
    [preview.to]
  );
  f.accept();
  f.flush();
  assert.deepEqual(f.sections[1].data, [4, 1, 5]);
  f.settled();
});

test('re-entering a section updates the slot before a release on the divider without a move', t => {
  const f = fixture(t);
  const rt = f.runtime;
  const { home } = rt.frame.value!;
  const id = begin(rt, { section: 0, index: 0 });
  moveAt(rt, { x: 20, y: home.bands[1].top + 48 }, id);
  const top = rt.drag.value!.positions.bands[1].top;
  moveAt(rt, { x: 20, y: top - 4 }, id);
  moveAt(rt, { x: 20, y: top + 5 }, id);
  release(rt, id, { x: 100, y: top - 3 });
  f.flush();
  assert.deepEqual(
    f.requests.map(r => r.move.to),
    [{ section: 1, index: 0 }]
  );
  f.accept();
  f.flush();
  assert.deepEqual(f.sections[1].data, [1, 4, 5]);
  f.settled();
});

test('a divider cannot restore a destination cleared by a rejected drop area', t => {
  const f = fixture(t);
  const rt = f.runtime;
  for (const props of [{ disabled: true }, { maxItems: 2 }]) {
    f.observe([regular[0], { ...regular[1], ...props }, regular[2]]);
    const { home } = rt.frame.value!;
    const id = begin(rt, { section: 0, index: 0 });
    moveAt(rt, { x: 20, y: home.bands[2].top + 8 }, id);
    assert.equal(rt.drag.value?.to?.section, 2);
    moveAt(rt, { x: 20, y: rt.drag.value!.positions.bands[1].top + 8 }, id);
    assert.equal(rt.drag.value?.to, null);
    release(rt, id, { x: 20, y: home.bands[1].header });
    f.flush();
    assert.equal(f.requests.length, 0);
    f.settled();
  }
});

test('release uses the last touch even when it leaves a valid preview without a move event', t => {
  const f = fixture(t);
  const rt = f.runtime;
  const { home, layout } = rt.frame.value!;
  const from = { section: 0, index: 0 };
  const y = home.bands[1].top + 10;
  for (const up of [
    { x: -1, y },
    { x: layout.width, y },
    { x: 20, y: -1 },
    { x: 20, y: home.bands[0].top - 1 },
    { x: -1, y: home.bands[1].header },
    { x: 20, y: home.height + 100 },
    { x: NaN, y }
  ]) {
    const id = begin(rt, from);
    moveAt(rt, { x: 20, y }, id);
    assert.equal(rt.drag.value?.to?.section, 1);
    release(rt, id, up);
    f.flush();
    assert.equal(f.requests.length, 0);
    f.settled();
  }
  const id = begin(rt, from);
  moveAt(rt, { x: -1, y }, id);
  release(rt, id, { x: 20, y });
  f.flush();
  assert.deepEqual(
    f.requests.map(r => r.move),
    [{ from, to: { section: 1, index: 0 } }]
  );
  f.accept();
  f.flush();
  f.settled();
});

test('the last section keeps its preview but release must be inside the shorter board', t => {
  const f = fixture(t);
  const rt = f.runtime;
  for (const data of [[], [4]]) {
    f.observe([
      { ...regular[0], itemHeight: 52, gap: 8 },
      { ...regular[1], itemHeight: 52, gap: 8, columns: 2, data }
    ]);
    for (const y of [200, 160]) {
      const id = begin(rt, { section: 0, index: 2 });
      const count = f.requests.length;
      moveAt(rt, { x: 25, y: 200 }, id);
      f.flush();
      assert.equal(rt.extent.value, 180);
      moveAt(rt, { x: 25, y }, id);
      assert.deepEqual(rt.drag.value!.to, { section: 1, index: 0 });
      release(rt, id, { x: 25, y });
      f.flush();
      assert.equal(f.requests.length, count + Number(y === 160));
      if (y === 160) {
        assert.deepEqual(f.requests[count].move.to, { section: 1, index: 0 });
        cancel(rt, id);
        f.flush();
      }
      f.settled();
    }
  }
});

test('a shorter board does not reopen under the pointer or accept a drop beyond its end', t => {
  const f = fixture(t);
  f.observe(regular.slice(0, 2));
  const rt = f.runtime;
  const { home } = rt.frame.value!;
  const id = begin(rt, { section: 0, index: 0 });
  const bottom = { x: 20, y: home.height - 1 };
  moveAt(rt, bottom, id);
  f.flush();
  const height = rt.extent.value;
  assert.ok(height < bottom.y);
  for (const x of [25, 30, 35]) {
    moveAt(rt, { x, y: bottom.y }, id);
    f.flush();
    assert.equal(rt.extent.value, height);
  }
  release(rt, id, bottom);
  f.flush();
  assert.equal(f.requests.length, 0);
  f.settled();
});

test('space held for a scrolled window cannot accept a drop below the shorter layout', t => {
  const f = fixture(t);
  f.observe(regular.slice(0, 2));
  const rt = f.runtime;
  const bottom = rt.frame.value!.home.height - 5;
  const id = beginAt(rt, { x: 20, y: 50 }, undefined, bottom);
  const point = { x: 20, y: bottom - 1 };
  moveAt(rt, point, id);
  f.flush();
  assert.equal(rt.extent.value, bottom);
  assert.ok(rt.drag.value!.positions.height < point.y);
  release(rt, id, point);
  f.flush();
  assert.equal(f.requests.length, 0);
  f.settled();
});

test('a growing list accepts its new append row only once the board has expanded', t => {
  const f = fixture(t);
  f.observe([fullGrid, regular[1]]);
  const rt = f.runtime;
  const { home } = rt.frame.value!;
  const from = { section: 0, index: 0 };
  // Travel beyond the row midpoint and its five-point switch margin.
  const append = { x: 20, y: home.height + 12 };
  for (const expanded of [false, true]) {
    const id = begin(rt, from);
    moveAt(rt, { x: 20, y: home.height - 1 }, id);
    if (expanded) f.flush();
    moveAt(rt, append, id);
    release(rt, id, append);
    f.flush();
    assert.equal(f.requests.length, Number(expanded));
    if (expanded) {
      assert.deepEqual(f.requests[0].move.to, { section: 1, index: 2 });
      f.accept();
      f.flush();
    }
    f.settled();
  }
});

test('a shifted section cannot retain a target below the board when the previous gap closes', t => {
  const f = fixture(t);
  f.observe([fullGrid, regular[1], regular[2]]);
  const rt = f.runtime;
  const { home } = rt.frame.value!;
  const id = begin(rt, { section: 0, index: 0 });
  moveAt(rt, { x: 20, y: home.bands[1].top + 10 }, id);
  f.flush();
  const up = { x: 20, y: rt.extent.value - 1 };
  assert.ok(up.y > home.height);
  moveAt(rt, up, id);
  f.flush();
  release(rt, id, up);
  f.flush();
  assert.equal(f.requests.length, 0);
  f.settled();
});

test('a live viewport takes over the vacated row and keeps the bottom edge reachable', t => {
  const f = fixture(t, false, true);
  f.observe([regular[0], f.sections[1]]);
  const rt = f.runtime;
  const { layout, home } = rt.frame.value!;
  layout.boardHeight = home.height;
  const id = begin(rt, { section: 0, index: 0 });
  const point = { x: 20, y: home.height - 4 };
  moveAt(rt, point, id);
  f.flush();
  const preview = rt.drag.value!.positions;
  assert.equal(preview.height, home.height);
  assert.equal(preview.bands[1].top, home.bands[1].top - 59);
  assert.equal(preview.bands[1].height, 240 + 59);
  assert.ok(rt.list!.edge.value > 0);
  moveAt(rt, { x: 20, y: preview.bands[1].top + 8 }, id);
  assert.equal(rt.list!.insertAt.value, 0);
  moveAt(rt, point, id);
  assert.equal(rt.list!.insertAt.value, 6);
  release(rt, id, point);
  f.flush();
  assert.equal(f.requests[0].move.to.index, 6);
  assert.equal(rt.list!.requestOffset.value, 7 * 48 - 299);
  f.accept();
  f.flush();
  f.settled();
});

test('grid to list cancels at the exact viewport boundary and retires edge scroll', t => {
  const f = fixture(t, false, true);
  const rt = f.runtime;
  const { height } = rt.frame.value!.home;
  const id = begin(rt, { section: 0, index: 0 });
  moveAt(rt, { x: 20, y: height - 1 }, id);
  assert.ok(rt.list!.edge.value > 0);
  release(rt, id, { x: 20, y: height });
  f.flush();
  assert.equal(f.requests.length, 0);
  f.settled();
});

test('an immediate native drop leaves a mapper turn between staging and publication', t => {
  const f = fixture(t);
  const rt = f.runtime;
  rt.frame.value!.duration = 0;
  const id = begin(rt, { section: 0, index: 0 });
  moveTo(rt, { section: 1, index: 0 });
  release(rt, id);
  assert.equal(rt.drag.value?.phase, 'settling');
  assert.equal(f.requests.length, 0);
  f.tick();
  assert.equal(rt.drag.value?.phase, 'pending');
  assert.equal(f.requests.length, 0);
  f.tick();
  assert.equal(f.requests.length, 1);
  f.accept();
  f.flush();
  f.settled();
});

test('a late rejection rebases the real card after scrolling during approval', t => {
  const f = fixture(t, false, true);
  const rt = f.runtime;
  const list = rt.list!;
  list.offset.value = 10 * 48 + 43;
  const from = { section: 0, index: 0 };
  begin(rt, from);
  const y = rt.frame.value!.home.bands[1].top;
  moveAt(rt, { x: 10, y: y + 2 });
  const dest = rt.drag.value!.to!;
  assert.equal(dest.section, 1);
  release(rt);
  const frozen = list.offset.value;
  assert.deepEqual(list.landing!.value, {
    from,
    offset: frozen,
    settled: false
  });
  assert.equal(list.requestOffset.value, dest.index * 48);
  f.flush();
  assert.equal(list.landing!.value?.settled, true);
  const { motion } = rt.frame.value!.cells[rt.drag.value!.active];
  const before = motion.value.ty;
  list.offset.value += 104;
  cancel(rt);
  assert.equal(motion.value.ty, before - 104);
  assert.equal(list.landing!.value, null);
  f.flush();
  f.settled();
});

test('unmounting during a virtual pickup clears its edge clock and shared signals', t => {
  const f = fixture(t, false, true);
  const rt = f.runtime;
  const id = begin(rt, { section: 1, index: 1 });
  moveAt(rt, { x: 10, y: rt.frame.value!.home.height - 4 }, id);
  assert.ok(rt.list!.edge.value > 0);
  install(rt, null, 0);
  f.flush();
  assert.deepEqual(f.previews, [1, -1]);
  assert.equal(f.requests.length, 0);
  f.settled();
});

test('queued stage, interrupted settlement and obsolete callbacks never steal the next drag', t => {
  const f = fixture(t);
  const rt = f.runtime;
  for (const wait of [0, 1, 5]) {
    const id = begin(rt, { section: 0, index: 1 });
    moveTo(rt, { section: 1, index: 0 });
    release(rt, id);
    for (let n = 0; n < wait; n++) f.tick();
    cancel(rt, id);
    f.flush();
    f.settled();
  }
  assert.equal(f.requests.length, 0);
  const old = begin(rt, { section: 0, index: 1 });
  moveTo(rt, { section: 1, index: 0 });
  release(rt);
  f.flush();
  assert.equal(f.requests.length, 1);
  cancel(rt, old);
  f.flush();
  f.settled();
  const next = begin(rt, { section: 1, index: 1 });
  moveAt(rt, { x: 12, y: 49 }, old);
  release(rt, old);
  cancel(rt, old);
  assert.equal(rt.drag.value?.id, next);
  assert.equal(rt.drag.value?.phase, 'dragging');
  install(rt, null, 0);
  f.flush();
  assert.equal(rt.drag.value, null);
});

test('resizing and removing an active key rejects uncommitted geometry without losing new data', t => {
  const f = fixture(t);
  const rt = f.runtime;
  begin(rt, { section: 0, index: 1 });
  moveTo(rt, { section: 1, index: 0 });
  release(rt);
  f.tick();
  f.tick();
  const before = f.visual('4');
  f.observe([
    { ...regular[0], columns: 1, data: [1, 3, 10] },
    regular[1],
    regular[2]
  ]);
  assert.deepEqual(f.visual('4'), before);
  f.flush();
  assert.equal(f.requests.length, 0);
  assert.deepEqual(f.sections[0].data, [1, 3, 10]);
  f.settled();
});

test('a long press cannot pick up a different row when the list scrolls during activation', t => {
  const f = fixture(t, false, true);
  const rt = f.runtime;
  const point = { x: 90, y: rt.frame.value!.home.bands[1].top + 24 };
  rt.list!.offset.value = 48;
  assert.equal(beginAt(rt, point, { section: 1, index: 0 }), 0);
  assert.equal(f.previews.length, 0);
  f.settled();
  assert.ok(beginAt(rt, point, { section: 1, index: 1 }));
  assert.equal(rt.list!.sourceIndex.value, 1);
  cancel(rt);
  f.flush();
  f.settled();
});

test('virtual end-window rows can send and receive, with one active preview and bounded bindings', t => {
  const f = fixture(t, true, true);
  const rt = f.runtime;
  const list = rt.list!;
  list.offset.value = (10_000 - 5) * 48;
  assert.ok(f.cells.size <= 8);
  const pointer = { x: 125, y: rt.frame.value!.home.height - 4 };
  const id = beginAt(rt, pointer);
  assert.ok(id);
  assert.deepEqual(f.previews, [9999]);
  assert.equal(list.sourceIndex.value, 9999);
  moveAt(rt, { x: 24, y: 53 }, id);
  assert.equal(list.insertAt.value, -1);
  release(rt);
  f.flush();
  f.accept();
  f.flush();
  f.settled();
  assert.deepEqual(f.previews, [9999, -1]);
  assert.equal(f.sections[0].data[0], 10_009);

  begin(rt, { section: 0, index: 0 });
  moveAt(rt, { ...pointer, y: rt.frame.value!.home.height - 5 });
  assert.ok(list.edge.value > 0);
  assert.equal(list.insertAt.value, 9999);
  release(rt);
  assert.equal(list.edge.value, 0);
  f.flush();
  f.accept();
  f.flush();
  assert.equal(f.sections[1].data[9999], 10_009);
  assert.ok(f.cells.size <= 8);
  f.settled();
});

test('dragging a new card to the bottom of a full viewport opens a final append slot', t => {
  const f = fixture(t, true, true);
  const rt = f.runtime;
  const list = rt.list!;
  list.offset.value = (10_000 - 5) * 48;
  const id = begin(rt, { section: 0, index: 0 });
  const point = { x: 90, y: rt.frame.value!.home.height - 2 };
  moveAt(rt, point, id);
  assert.ok(list.edge.value > 0);
  assert.equal(list.insertAt.value, 9999);
  // Simulate the scroll event as the temporary footer enters the viewport.
  list.offset.value += 48;
  moveAt(rt, point, id);
  assert.equal(list.insertAt.value, 10_000);
  release(rt, id);
  f.flush();
  f.accept();
  f.flush();
  assert.equal(f.sections[1].data[10_000], 1);
  f.settled();
});

for (const { itemHeight, enter, back, advance, rows } of [
  { itemHeight: 52, enter: 192, back: 170, advance: 190, rows: 1 },
  { itemHeight: 200, enter: 488, back: 320, advance: 400, rows: 2 }
]) {
  test(`a scrolled queue resets the threshold after a ${itemHeight}-point row closes`, t => {
    for (const first of [0, 20]) {
      const f = fixture(t, false, true);
      f.observe([
        { ...regular[0], itemHeight, gap: 8 },
        {
          key: 'V',
          columns: 1,
          data: Array.from({ length: 40 }, (_, i) => 10 + i),
          itemHeight: 52,
          virtual: { height: 300 }
        }
      ]);
      const rt = f.runtime;
      rt.list!.offset.value = first * 52;
      const id = begin(rt, { section: 0, index: 2 });
      // Enter at the old top, then return to the first visible projected row.
      for (const y of [enter, back]) {
        moveAt(rt, { x: 80, y }, id);
        assert.deepEqual(rt.drag.value!.to, { section: 1, index: first });
      }
      const end = { x: 80, y: advance };
      const expected = { section: 1, index: first + rows };
      moveAt(rt, end, id);
      assert.deepEqual(rt.drag.value!.to, expected);
      assert.equal(f.requests.length, 0);
      release(rt, id, end);
      f.flush();
      assert.deepEqual(
        f.requests.map(r => r.move.to),
        [expected]
      );
      f.accept();
      f.flush();
      assert.equal(f.sections[1].data[expected.index], 3);
      f.settled();
    }
  });
}

test('leaving a scrolled list for a gap stops auto-scroll and keeps the exact insertion index', t => {
  const f = fixture(t, false, true);
  const rt = f.runtime;
  const top = rt.frame.value!.home.bands[1].top;
  const list = rt.list!;
  list.offset.value = 7000 * 48;
  const id = begin(rt, { section: 0, index: 0 });
  moveAt(rt, { x: 80, y: top + 90 }, id);
  moveAt(rt, { x: 80, y: top + 5 }, id);
  assert.ok(list.edge.value < 0);
  const gap = { x: 80, y: top - 5 };
  moveAt(rt, gap, id);
  f.flush();
  assert.equal(list.edge.value, 0);
  assert.equal(list.insertAt.value, 7000);
  release(rt, id, gap);
  f.flush();
  assert.deepEqual(
    f.requests.map(r => r.move.to),
    [{ section: 1, index: 7000 }]
  );
  f.accept();
  f.flush();
  assert.equal(f.sections[1].data[7000], 1);
  f.settled();
});

test('crossing a virtual header neither targets row zero nor scrolls on the way to a distant middle slot', t => {
  const f = fixture(t, false, true);
  const rt = f.runtime;
  const top = rt.frame.value!.home.bands[1].top;
  const list = rt.list!;
  list.offset.value = (7000 - 2) * 48;
  const id = begin(rt, { section: 0, index: 0 });
  const at = (y: number) => moveAt(rt, { x: 120, y: top + y }, id);
  at(-15);
  assert.deepEqual(rt.drag.value?.to, { section: 0, index: 0 });
  assert.equal(list.insertAt.value, -1);
  assert.equal(list.edge.value, 0);
  for (const y of [2, 15, 23, 39, 45, 50, 63, 72, 120]) {
    at(y);
    f.tick();
    f.tick();
    assert.equal(list.edge.value, 0);
  }
  f.flush();
  assert.equal(list.insertAt.value, 7000);
  assert.equal(list.edge.value, 0);
  at(8);
  assert.ok(list.edge.value < 0);
  at(-12);
  assert.equal(list.edge.value, 0);
  at(8);
  assert.equal(list.edge.value, 0);
  f.flush();
  assert.ok(list.edge.value < 0);
  at(-12);
  at(4);
  cancel(rt, id);
  f.flush();
  f.settled();
  assert.equal(f.requests.length, 0);
});
