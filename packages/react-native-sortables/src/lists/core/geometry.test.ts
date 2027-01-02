import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import {
  edgeVelocity,
  nextScroll,
  scrollStep,
  shift
} from '../../virtualization/scrollUtils';
import {
  destination,
  destinationAt,
  headerShift,
  headerY,
  hit,
  itemLayout,
  layout,
  receiver,
  rowPlacements,
  sectionOf,
  slot,
  target
} from './geometry';

test('fixed height targets use the nearest slot and clamp outside edges', () => {
  const g = layout([100_000], 52);
  assert.equal(g.starts.length, 1);
  const first = slot(g, 0);
  assert.equal(target(g, first, -1000).index, 0);
  assert.equal(target(g, first, 25.9).index, 0);
  assert.equal(target(g, first, 26).index, 1);
  assert.equal(target(g, first, g.size + 10).index, 99_999);
  assert.equal(hit(g, g.size - 0.01), 99_999);
  assert.equal(hit(g, g.size), -1);
  assert.equal(hit(g, -1), -1);
  assert.equal(hit(layout([0], 50), 0), -1);
  assert.throws(() => layout([2], 0));
  assert.throws(() => layout([0, 5], 30, 0));
});

test('SectionList layout includes real headers and zero-height footers', () => {
  const counts = [0, 3, 0, 0, 5, 0];
  const g = layout(counts, 47.5, 22.25);
  let index = 0;
  let offset = 0;
  let global = 0;
  for (const [section, count] of counts.entries()) {
    assert.equal(headerY(g, section), offset);
    assert.equal(hit(g, offset + 1), -1);
    for (const length of [22.25, ...Array(count).fill(47.5), 0]) {
      assert.deepEqual(itemLayout(g, index), { length, offset, index });
      if (length === 47.5) {
        assert.equal(slot(g, global).y, offset);
        assert.equal(sectionOf(g, global), section);
        assert.equal(hit(g, offset + 0.5), global++);
      }
      offset += length;
      index++;
    }
  }
  assert.equal(offset, g.size);
});

test('a held finger must still identify its original row when the pan activates', () => {
  const g = layout([2, 0, 3], 50, 20);
  const y = 45;
  const held = hit(g, y);
  assert.equal(held, 0);
  assert.equal(hit(g, y + 24, held), held);
  assert.equal(hit(g, y + 25, held), -1); // next row
  assert.equal(hit(g, 120, held), -1); // empty section header
  assert.equal(hit(g, 160, held), -1); // first row of another section
  assert.equal(hit(g, g.size, held), -1);
  assert.equal(hit(g, NaN), -1);
  assert.equal(hit(g, 145), -1);
  assert.equal(hit(layout([100_000], 50), 4_999_950, 99_999), 99_999);
});

test('all small permutations match fresh section origins, including empty targets', () => {
  // 4³ layouts and every legal start/destination pair.
  for (let mask = 1; mask < 64; mask++) {
    const counts = [mask & 3, (mask >> 2) & 3, (mask >> 4) & 3];
    const g = layout(counts, 49.5, 19.25);
    for (let origin = 0; origin < g.count; origin++) {
      const from = slot(g, origin);
      for (let index = 0; index < g.count; index++) {
        assert.equal(destinationAt(g, from, index).index, index);
      }
      for (let section = 0; section < counts.length; section++) {
        const last = counts[section] - Number(section === from.section);
        for (let row = 0; row <= last; row++) {
          const to = destination(g, from, section, row);
          const nextCounts = counts.slice();
          nextCounts[from.section]--;
          nextCounts[section]++;
          const fresh = layout(nextCounts, g.itemHeight, g.headerHeight);
          assert.deepEqual(to, slot(fresh, to.index));
          assert.deepEqual(target(g, from, to.y), to);
          for (let i = 0; i < counts.length; i++) {
            const amount = headerShift(i, from.section, to.section);
            assert.equal(
              headerY(g, i) + amount * g.itemHeight,
              headerY(fresh, i)
            );
          }
          for (let i = 0; i < g.count; i++) {
            if (i === origin) continue;
            const amount = shift(i, origin, to.index);
            assert.equal(
              slot(g, i).y + amount * g.itemHeight,
              slot(fresh, i + amount).y
            );
          }
          const binding = receiver(g, from, to);
          if (counts[section] === 0) assert.equal(binding, -section - 1);
          else assert.equal(sectionOf(g, binding), section);
        }
      }
    }
  }
});

test('1,000,000 items use section metadata only', () => {
  const g = layout(Array(10_000).fill(100), 52, 24);
  assert.equal(g.count, 1_000_000);
  assert.equal(g.starts.length, 10_000);
  const from = slot(g, 2);
  const far = destinationAt(g, from, 999_998);
  assert.deepEqual(far, {
    section: 9999,
    row: 99,
    index: 999998,
    y: 999998 * 52 + 240000
  });
  assert.deepEqual(target(g, from, far.y), far);
  assert.equal(hit(g, far.y + 1), far.index);
});

test('edge scrolling uses elapsed time with bounded catch-up and hard stops', () => {
  assert.equal(edgeVelocity(0, 360), -1);
  assert.equal(edgeVelocity(180, 360), 0);
  assert.equal(edgeVelocity(360, 360), 1);
  assert.equal(edgeVelocity(-100, 360), -1);
  assert.equal(edgeVelocity(328, 360), 0.25);
  assert.equal(nextScroll(200, 1, 16, 2000, 360), 215.2);
  assert.equal(nextScroll(200, -1, 800, 2000, 360), 162);
  assert.equal(nextScroll(0, -1, 16, 2000, 360), 0);
  assert.equal(nextScroll(1630, 1, 16, 2000, 360), 1640);
  assert.equal(nextScroll(0, 1, 16, 20, 360), 0);
});

test('slow edge holds make progress despite physical-pixel rounding at 60 and 120 Hz', () => {
  for (const hz of [60, 120]) {
    for (const scale of [1, 2, 2.625, 3]) {
      for (const y of [57, 303]) {
        const speed = edgeVelocity(y, 360);
        const start = 800;
        let offset = start;
        let previous: number | null = null;
        for (let frame = 1; frame <= hz; frame++) {
          const step = scrollStep(
            offset,
            speed,
            1000 / hz,
            2000,
            360,
            scale,
            previous
          );
          const actual = Math.round(step.next * scale) / scale;
          assert.ok((actual - offset) * speed >= 0);
          offset = actual;
          previous = step.target;
          const expected = start + (speed * 950 * frame) / hz;
          assert.ok(Math.abs(offset - expected) <= 0.5 / scale + 1e-8);
        }
        assert.ok(Math.abs(offset - start) > 10);
      }
    }
  }
});

test('rounding follows external scroll offsets and cannot accumulate at either endpoint', () => {
  const next = (offset: number, speed: number, previous: number | null) =>
    scrollStep(offset, speed, 16, 2000, 360, 2, previous);
  const first = next(100, 0.01, null);
  assert.equal(first.next, 100);
  assert.deepEqual(next(800, 0.01, first.target), next(800, 0.01, null));
  assert.deepEqual(next(1640, 1, 1639.8), { next: 1640, target: 1640 });
  assert.deepEqual(next(0, -1, 0.2), { next: 0, target: 0 });
});

test('slow holds survive Android Float32 commands and reports at large offsets', () => {
  for (const start of [5_200_000, 52_000_000]) {
    for (const scale of [2.625, 3]) {
      const speed = edgeVelocity(303, 360);
      let offset = start;
      let previous: number | null = null;
      for (let frame = 0; frame < 120; frame++) {
        const step = scrollStep(
          offset,
          speed,
          1000 / 120,
          60_000_000,
          360,
          scale,
          previous
        );
        const pixels = Math.round(Math.fround(Math.fround(step.next) * scale));
        offset = Math.fround(pixels / scale);
        previous = step.target;
      }
      assert.ok(Math.abs(offset - start - 950 * speed) < 1);
    }
  }
});

test('visible placements sort headers and retained rows without mutating the window', () => {
  const indices = Object.freeze([1, -3, 0, 4, -1, -2, -4]);
  assert.deepEqual(rowPlacements(layout([1, 0, 1], 40, 10), indices), [
    { index: -1, top: 0 },
    { index: 0, top: 10 },
    { index: -2, top: 50 },
    { index: -3, top: 60 },
    { index: 1, top: 70 }
  ]);
  assert.deepEqual(rowPlacements(layout([2], 40), [2, 1, 0]), [
    { index: 0, top: 0 },
    { index: 1, top: 40 }
  ]);
});
