import assert from 'node:assert/strict';
import { test } from 'node:test';

import { moveBetween } from '../../shared/moveBetween';
import { canMove } from '../slotUtils';
import type { Slot, TransferSection } from '../types';
import { flow, hit, projectedSlot, rect } from './geometry';
import { entryFor, insertion, predictWraps } from './insertion';
import {
  prepare,
  rememberKeys,
  rememberProposal,
  samePositions,
  sameTracks
} from './model';

const sections = [
  { key: 'grid', data: [1, 2, 3, 4], itemHeight: 65, columns: 3, gap: 7 },
  {
    key: 'wrap',
    data: [5, 6, 7],
    itemHeight: 32,
    columns: 1,
    gap: 5,
    wrap: true
  },
  { key: 'list', data: [8, 9], itemHeight: 42, columns: 1, gap: 2 },
  { key: 'empty', data: [], itemHeight: 51, columns: 2, minRows: 2 }
] satisfies TransferSection<number>[];
const props = {
  width: 317,
  sections,
  keyExtractor: String,
  getItemWidth: (id: number) => 70 + (id % 4) * 40
};

test('every projected slot, wrapped line break and section height matches the eventual data', () => {
  const { layout } = prepare(props);
  const base = flow(layout);
  const positions = new Map<number, Slot>();
  sections.forEach((s, section) => {
    s.data.forEach((id, index) => {
      const slot = { section, index };
      const box = rect(layout, base, slot);
      assert.deepEqual(
        hit(
          layout,
          base,
          { x: box.x + box.width / 2, y: box.y + box.height / 2 },
          0
        ),
        slot
      );
      positions.set(id, slot);
    });
  });

  let cases = 0;
  for (const [id, from] of positions) {
    for (let section = 0; section < sections.length; section++) {
      for (let index = 0; index <= sections[section].data.length; index++) {
        const to = { section, index };
        if (!canMove(layout.tracks, from, to)) continue;
        const destination = moveBetween(
          sections,
          {
            key: String(id),
            fromSection: sections[from.section].key,
            fromIndex: from.index,
            toSection: sections[section].key,
            toIndex: index
          },
          String
        );
        if (!destination) {
          assert.deepEqual(from, to);
          continue;
        }
        const projected = flow(layout, { from, to });
        const wrap = predictWraps(layout, from)?.[section];
        if (wrap) {
          const line = wrap.lines.find(
            l => index >= l.first && index < l.first + l.x.length
          )!;
          const band = projected.bands[section];
          assert.deepEqual(band.wrapped![index], {
            x: line.x[index - line.first],
            y: band.top + line.y,
            width: wrap.width,
            height: layout.tracks[section].itemHeight
          });
        }
        if (from.section !== to.section) {
          assert.deepEqual(flow(layout, { from, to }, base), projected);
        }
        assert.equal(destination[section].data[index], id);
        const actual = prepare({ ...props, sections: destination });
        const mounted = flow(actual.layout);
        assert.deepEqual(projected, mounted);
        destination.forEach((s, i) => {
          if (i !== section && i !== from.section) assert.equal(s, sections[i]);
          s.data.forEach((item, j) => {
            const target = projectedSlot(positions.get(item)!, { from, to });
            assert.deepEqual(target, { section: i, index: j });
            assert.deepEqual(
              rect(layout, projected, target),
              rect(actual.layout, mounted, target)
            );
          });
        });
        cases++;
      }
    }
  }
  assert.equal(cases, 99);
  assert.deepEqual(
    sections.flatMap(s => s.data),
    [1, 2, 3, 4, 5, 6, 7, 8, 9]
  );
});

test('only untouched bands at their original coordinates can reuse wrapped rectangles', () => {
  const { layout } = prepare(props);
  const home = flow(layout);
  const from = { section: 2, index: 0 };
  const below = flow(layout, { from, to: { section: 3, index: 0 } }, home);
  assert.equal(below.bands[1], home.bands[1]);
  const shifted = flow(
    layout,
    { from: { section: 0, index: 0 }, to: { section: 2, index: 0 } },
    home
  );
  assert.notEqual(shifted.bands[1], home.bands[1]);
  assert.notEqual(shifted.bands[1].wrapped![0].y, home.bands[1].wrapped![0].y);
  const into = flow(layout, { from, to: { section: 1, index: 0 } }, home);
  assert.notEqual(into.bands[1], home.bands[1]);
  assert.deepEqual(flow(layout), home);
});

test('wrapped prediction skips disabled and full foreign sections but keeps local reorders', () => {
  const wrap = sections[1];
  const { layout } = prepare({
    ...props,
    sections: [
      { ...wrap, maxItems: 3 },
      { ...wrap, key: 'disabled', data: [8], disabled: true },
      { ...wrap, key: 'full', data: [9], maxItems: 1 },
      { ...wrap, key: 'open', data: [10] }
    ]
  });
  const from = { section: 0, index: 0 };
  const wraps = predictWraps(layout, from)!;
  assert.equal(layout.tracks[0].count, layout.tracks[0].maxItems);
  assert.deepEqual(wraps.map(Boolean), [true, false, false, true]);
  const anchor = { x: 0.5, y: 0.5 };
  const home = flow(layout);
  const second = { section: 0, index: 1 };
  const positions = flow(layout, { from, to: second }, home);
  const forward = rect(layout, positions, second);
  const first = rect(layout, home, from);
  assert.deepEqual(
    insertion(
      layout,
      { from, to: from, positions: home, wraps, anchor },
      { x: forward.x + forward.width / 2, y: forward.y + 16 },
      0
    ),
    second
  );
  assert.deepEqual(
    insertion(
      layout,
      { from, to: second, positions, wraps, anchor },
      { x: first.x + first.width / 2, y: first.y + 16 },
      0
    ),
    from
  );
});

test('switches around the midpoint of predicted landings for unequal widths', () => {
  const { layout } = prepare({
    ...props,
    width: 360,
    sections: [
      {
        key: 'wrap',
        data: [60, 180, 90],
        itemHeight: 40,
        columns: 1,
        gap: 8,
        wrap: true
      }
    ],
    getItemWidth: width => width
  });
  const from = { section: 0, index: 0 };
  const home = flow(layout);
  const wraps = predictWraps(layout, from);
  const y = home.bands[0].top + 20;
  const at = (index: number, x: number, grab = 0.5) => {
    const to = { section: 0, index };
    const positions = flow(layout, { from, to }, home);
    return insertion(
      layout,
      { from, to, positions, wraps, anchor: { x: grab, y: 0.5 } },
      { x, y },
      0
    );
  };
  // Centers at 30 and 218 put the switch at 124, with 5 px on each side.
  const second = { section: 0, index: 1 };
  assert.deepEqual(at(0, 128), from);
  assert.deepEqual(at(0, 130), second);
  assert.deepEqual(at(1, 122), second);
  assert.deepEqual(at(1, 118), from);
  // Grabbing 15 px left of center shifts both pointer thresholds.
  assert.deepEqual(at(0, 113, 0.25), from);
  assert.deepEqual(at(0, 115, 0.25), second);
  assert.deepEqual(at(1, 103, 0.25), from);
});

test('replaying the same board coordinates after reflow keeps the selected slot', () => {
  let samples = 0;
  for (const [width, count] of [
    [307, 5],
    [360, 5],
    [360, 2],
    [330, 2]
  ]) {
    const groups = [
      { key: 'G', data: [1, 2, 3], columns: 2, itemHeight: 48, gap: 6 },
      {
        key: 'W',
        data: Array.from({ length: count }, (_, i) => i + 4),
        columns: 1,
        itemHeight: 36,
        wrap: true,
        gap: 5
      },
      { key: 'L', data: [10, 11, 12], columns: 1, itemHeight: 65, gap: 7 }
    ];
    const getItemWidth = (id: number) =>
      count === 5 ? 80 + (id % 3) * 50 : id % 2 ? 124 : 135;
    const { layout } = prepare({
      ...props,
      width,
      sections: groups,
      getItemWidth
    });
    const home = flow(layout);
    groups.forEach((group, section) =>
      group.data.forEach((_, index) => {
        const from = { section, index };
        const selection = {
          from,
          to: from,
          anchor: { x: 0.5, y: 0.5 },
          positions: home,
          wraps: predictWraps(layout, from)
        };
        for (let x = 3; x < width; x += 9) {
          for (let y = 1; y < home.height; y += 11) {
            const point = { x, y };
            const to = insertion(layout, selection, point, 0);
            if (to && to !== 'hold') {
              const positions = flow(layout, { from, to }, home);
              const entry = entryFor(
                layout,
                selection,
                to,
                positions,
                point,
                0
              );
              const held = { ...selection, positions, to, entry };
              const again = insertion(layout, held, point, 0, home);
              assert.deepEqual(
                again === 'hold' ? held.to : again,
                to,
                JSON.stringify({ width, count, from, to, again, point })
              );
            }
            samples++;
          }
        }
      })
    );
  }
  assert.equal(samples, 68_684);
});

test('a local move removes its source before checking the last insertion slot', () => {
  const sections = [
    { count: 2, maxItems: 2, disabled: false },
    { count: 1, maxItems: 2, disabled: false }
  ];
  const from = { section: 0, index: 0 };
  assert.ok(canMove(sections, from, { section: 0, index: 1 }));
  assert.ok(!canMove(sections, from, { section: 0, index: 2 }));
  assert.ok(canMove(sections, from, { section: 1, index: 1 }));
  assert.ok(!canMove(sections, from, { section: 1, index: 2 }));
  assert.ok(!canMove(sections, from, { section: 2, index: 0 }));

  for (const index of [-1, 0.5, NaN, Infinity]) {
    const invalid = { section: 0, index };
    assert.ok(!canMove(sections, invalid, from));
    assert.ok(!canMove(sections, from, invalid));
  }
});

test('dividers preserve the preview, invalid destinations reject the drop', () => {
  const { layout } = prepare(props);
  const base = flow(layout);
  const from = { section: 0, index: 0 };
  const selection = {
    from,
    to: from,
    anchor: { x: 0.5, y: 0.5 },
    positions: base,
    wraps: predictWraps(layout, from)
  };
  assert.equal(hit(layout, base, { x: 10, y: 1 }, 0), null);
  assert.equal(hit(layout, base, { x: 103, y: 45 }, 0), null);
  assert.equal(hit(layout, base, { x: 10, y: base.height }, 0), null);
  for (const { header, top } of base.bands) {
    for (const y of [header - 1, header, top - 1])
      assert.equal(
        insertion(layout, selection, { x: 10, y }, 0),
        y < base.bands[0].top ? null : 'hold'
      );
  }
  assert.deepEqual(
    insertion(layout, selection, { x: 5, y: base.bands[3].top }, 0),
    {
      section: 3,
      index: 0
    }
  );
  layout.tracks[3].disabled = true;
  layout.tracks[2].maxItems = 2;
  assert.ok(!canMove(layout.tracks, from, { section: 3, index: 0 }));
  assert.ok(!canMove(layout.tracks, from, { section: 2, index: 0 }));
  assert.ok(
    canMove(layout.tracks, { section: 2, index: 1 }, { section: 2, index: 0 })
  );
  const intent = {
    key: '1',
    fromSection: 'grid',
    fromIndex: 0,
    toSection: 'empty',
    toIndex: 0
  };
  for (const change of [
    { key: '4' },
    { fromSection: 'removed' },
    { toIndex: 1 },
    { fromIndex: -1 },
    { toIndex: 0.1 }
  ]) {
    assert.equal(moveBetween(sections, { ...intent, ...change }, String), null);
  }
});

test('data validation and same-order echoes', () => {
  const model = prepare(props);
  const copy = sections.map(section => ({
    ...section,
    data: section.data.slice()
  }));
  assert.ok(samePositions(model, prepare({ ...props, sections: copy })));
  copy[0].data.reverse();
  assert.ok(!samePositions(model, prepare({ ...props, sections: copy })));
  assert.ok(!samePositions(model, prepare({ ...props, width: 301 })));
  assert.throws(
    () => prepare({ ...props, sections: [...sections, sections[0]] }),
    /duplicate section/
  );
  assert.throws(
    () =>
      prepare({
        ...props,
        sections: [...sections, { ...sections[0], key: 'dupes' }]
      }),
    /item key/
  );
  assert.throws(
    () => prepare({ ...props, getItemWidth: undefined }),
    /getItemWidth/
  );
  assert.throws(() => prepare({ ...props, width: 0 }), /width must/);
});

test('100,000 rows stay out of the UI geometry payload, with precise end-window offsets', () => {
  const count = 100_000;
  const virtual = {
    key: 'long',
    data: Array.from({ length: count }, (_, i) => 50 + i),
    columns: 1,
    itemHeight: 48,
    virtual: { height: 240 }
  };
  const data = [sections[0], virtual];
  let calls = 0;
  const keyExtractor = (id: number) => {
    calls++;
    return String(id);
  };
  const model = prepare({ ...props, sections: data, keyExtractor });
  const { layout } = model;
  assert.ok(JSON.stringify(layout).length < 700);
  const origin = flow(layout);
  assert.equal(origin.bands[1].height, 240);
  const offset = (count - 5) * 48;
  const last = { section: 1, index: count - 1 };
  assert.equal(predictWraps(layout, last), undefined);
  const eye = { x: 40, y: origin.height - 2 };
  assert.deepEqual(hit(layout, origin, eye, offset), last);
  assert.deepEqual(
    insertion(
      layout,
      {
        from: { section: 0, index: 0 },
        to: null,
        anchor: { x: 0.5, y: 0.5 },
        positions: origin
      },
      eye,
      offset
    ),
    last
  );
  assert.equal(rect(layout, origin, last, offset).y, origin.height - 48);
  assert.equal(calls, count + data[0].data.length);

  rememberKeys(data, keyExtractor, model.keys);
  calls = 0;
  const larger = prepare({
    ...props,
    keyExtractor,
    boardHeight: 640,
    sections: [data[0], { ...virtual, virtual: { height: 300 } }]
  });
  assert.equal(calls, 0);
  assert.equal(larger.keys[1], model.keys[1]);
  assert.ok(!samePositions(model, larger));
  assert.throws(
    () =>
      prepare({
        ...props,
        keyExtractor,
        sections: [{ ...data[0], data: [50] }, virtual]
      }),
    /item key/
  );

  const move = {
    key: '1',
    fromSection: 'grid',
    fromIndex: 0,
    toSection: 'long',
    toIndex: count
  };
  const next = moveBetween(data, move, keyExtractor)!;
  rememberProposal(model, move, next, keyExtractor);
  calls = 0;
  const accepted = prepare({ ...props, sections: next, keyExtractor });
  assert.equal(calls, 0);
  assert.equal(accepted.keys[1][count], '1');
  assert.equal(accepted.keys[0][0], '2');
  assert.equal(accepted.layout.tracks[1].count, count + 1);
  const resized = [next[0], { ...next[1], virtual: { height: 300 } }];
  const updated = prepare({ ...props, sections: resized, keyExtractor });
  assert.equal(calls, 0);
  assert.ok(sameTracks(layout, updated.layout));
  assert.ok(!sameTracks(layout, { ...updated.layout, width: 270 }));
  assert.ok(!samePositions(accepted, updated));
  assert.throws(
    () =>
      prepare({ ...props, sections: next, keyExtractor: () => 'duplicate' }),
    /item key/
  );
  const external = [{ ...next[0], data: [50] }, next[1]];
  assert.throws(
    () => prepare({ ...props, sections: external, keyExtractor }),
    /item key/
  );
});
