import { margin, probe } from '../../motion/utils';
import { canMove } from '../slotUtils';
import type { Point, Slot } from '../types';
import { type Flow, type Layout, rect, sectionAt } from './geometry';

type Line = { y: number; first: number; x: number[] };
type Wrap = { width: number; lines: Line[] };

export type Selection = {
  from: Slot;
  to: Slot | null;
  anchor: Point;
  positions: Flow;
  wraps?: (Wrap | null)[];
  entry?: { y: number; reset: number; advance: number };
};

// An insertion depends only on the items before it. Pack that prefix once,
// testing where the held card would fit before consuming each real card.
export function predictWraps(layout: Layout, from: Slot) {
  'worklet';
  const width = layout.tracks[from.section].widths?.[from.index];
  if (width == null) return;
  return layout.tracks.map((track, section) => {
    if (!track.wrap || !canMove(layout.tracks, from, { section, index: 0 }))
      return null;
    const lines: Line[] = [];
    let x = 0;
    let y = 0;
    const pitch = track.itemHeight + track.gap;
    const local = section === from.section;
    const count = track.count - Number(local);
    for (let i = 0; i <= count; i++) {
      const wrap = x > 0 && x + width > layout.width;
      const top = wrap ? y + pitch : y;
      let line = lines[lines.length - 1];
      if (!line || line.y !== top) {
        line = { y: top, first: i, x: [] };
        lines.push(line);
      }
      line.x.push(wrap ? 0 : x);
      if (i === count) break;

      const next = track.widths![i + Number(local && i >= from.index)];
      if (x > 0 && x + next > layout.width) {
        x = 0;
        y += pitch;
      }
      x += next + track.gap;
    }
    return { width, lines };
  });
}

// Candidate rows are ordered but can skip a line when the card is wide.
function rowAt(lines: Line[], y: number) {
  'worklet';
  let low = 0;
  let high = lines.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (y >= (lines[mid].y + lines[mid + 1].y) / 2) low = mid + 1;
    else high = mid;
  }
  return low;
}

// Only the first crossing of a moving row needs its old origin. Preserve
// it on horizontal moves along that row, then use ordinary midpoints.
export function entryFor(
  layout: Layout,
  drag: Selection,
  to: Slot,
  positions: Flow,
  point: Point,
  offset: number
): Selection['entry'] {
  'worklet';
  const section = to.section;
  const before = drag.positions.bands[section];
  const after = positions.bands[section];
  const shift = before.top - after.top;
  const track = layout.tracks[section];
  // A wrapped reorder can lose its bottom row even if its top stayed put.
  if (shift > 0 || point.y >= after.top + after.height) {
    // Compare the pointer, viewport bottom and row in content coordinates.
    const scroll = track.viewport ? offset : 0;
    const y = point.y + scroll;
    const box = rect(layout, positions, to);
    const pitch = box.height + track.gap;
    const pad = margin(box.height);
    const grab = box.y + drag.anchor.y * box.height;
    const lines = drag.wraps?.[section]?.lines;
    const start = box.y - after.top;
    const next = lines ? lines[rowAt(lines, start) + 1]?.y : start + pitch;
    // Compare the old origin and the projected neighbor once. Keep the
    // next center reachable, without switching behind the entry point.
    const entered = y - after.top - drag.anchor.y * box.height;
    const advance =
      next == null
        ? Infinity
        : Math.max(entered, Math.min((start + shift + next) / 2, next - pad));
    // A fast entry can land beyond the next row after reflow. Once the
    // finger moves back inside this row, its normal switch applies again.
    const reset = Math.min(
      y - pad,
      after.top + after.height + scroll - pad,
      grab + pitch / 2
    );
    return { y, reset, advance };
  }
  if (!drag.entry || drag.to?.section !== section) return;
  const previous = drag.to.index;
  const sameRow = after.wrapped
    ? before.wrapped![previous].y === after.wrapped[to.index].y
    : Math.floor(previous / track.columns) ===
      Math.floor(to.index / track.columns);
  return sameRow ? drag.entry : undefined;
}

function wrappedIndex(line: Line, x: number, current: number, width: number) {
  'worklet';
  const xs = line.x;
  const previous = xs[current - line.first];
  let low = 0;
  let high = xs.length - 1;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    const left = xs[mid];
    const right = xs[mid + 1];
    // A wide card can move by less than the usual 5 points. Reserve
    // room to reverse around each distinct pair of landing positions.
    const value = probe(x, previous, Math.min(width, right - left));
    if (value >= (left + right) / 2) low = mid + 1;
    else high = mid;
  }
  // Several insertions can wrap to the exact same start of the next line.
  return previous === xs[low] ? current : line.first + low;
}

export function insertion(
  layout: Layout,
  drag: Selection,
  point: Point,
  offset: number,
  home = drag.positions
): Slot | 'hold' | null {
  'worklet';
  const { positions, from, to, anchor, entry } = drag;
  const section = sectionAt(layout, positions, point);
  if (section < 0) {
    if (
      point.x < 0 ||
      point.x >= layout.width ||
      point.y < positions.bands[0].top
    )
      return null;
    // Dividers and space vacated by a closing section keep the preview.
    if (point.y < Math.max(home.height, positions.height)) return 'hold';
    // A temporary row can extend below both bounds and then disappear.
    // Preserve its last selection on repeat. Release still checks bounds.
    if (entry && to) {
      const target = layout.tracks[to.section];
      if (!target.viewport && point.y <= entry.y + margin(target.itemHeight))
        return 'hold';
    }
    return null;
  }
  const track = layout.tracks[section];
  // An entire short section can pass under the finger when a tall row
  // closes. A new section must still be entered by actual pointer travel.
  if (
    entry &&
    to &&
    section > to.section &&
    point.y - entry.y <= margin(track.itemHeight)
  ) {
    return 'hold';
  }
  const band = positions.bands[section];
  const wrap = drag.wraps?.[section];
  const current = to?.section === section ? to.index : -1;
  const height = track.itemHeight;
  const pitch = height + track.gap;
  const width = wrap?.width ?? band.cellWidth;
  const x = point.x - anchor.x * width;
  const y = point.y + (track.viewport ? offset : 0) - anchor.y * height;
  const lines = wrap?.lines;
  const row = Math.floor(current / track.columns);
  const start =
    current < 0
      ? undefined
      : band.wrapped
        ? band.wrapped[current].y - band.top
        : row * pitch;
  let local = probe(y - band.top, start, height);
  if (entry && start != null && local > start && local < entry.advance)
    local = start;

  let index;
  if (lines) {
    index = wrappedIndex(lines[rowAt(lines, local)], x, current, width);
  } else {
    // Clamp the row before choosing a column. Otherwise an off-center
    // grab near the bottom can select a nonexistent row and snap to the
    // last column, then reverse when the same coordinates are replayed.
    const last = track.count - Number(from.section === section);
    const nextRow = Math.max(
      0,
      Math.min(Math.floor(last / track.columns), Math.round(local / pitch))
    );
    const dx = width + track.gap;
    const col = row === nextRow ? (current % track.columns) * dx : undefined;
    const column = Math.max(
      0,
      Math.min(track.columns - 1, Math.round(probe(x, col, width) / dx))
    );
    index = Math.min(nextRow * track.columns + column, last);
  }
  const slot = { section, index };
  if (canMove(layout.tracks, from, slot)) return slot;
  // If clearing the preview would put the pointer back in the last target,
  // avoid a loop. Release checks the full or disabled section independently.
  return to && sectionAt(layout, home, point) === to.section ? 'hold' : null;
}
