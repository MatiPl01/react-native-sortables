import { focusedZ } from '../../shared/interactionUtils';

// The UI sees one entry per section, never the full data array.
export type Layout = {
  starts: number[];
  counts: number[];
  itemHeight: number;
  headerHeight: number;
  count: number;
  size: number;
};

export type Slot = { section: number; row: number; index: number; y: number };

export function layout(
  counts: number[],
  itemHeight: number,
  headerHeight = 0
): Layout {
  if (
    !Number.isFinite(itemHeight) ||
    !Number.isFinite(headerHeight) ||
    itemHeight <= 0 ||
    headerHeight < 0 ||
    (counts.length > 1 && !headerHeight)
  ) {
    throw new Error('Rows and section headers need a positive fixed height');
  }
  let count = 0;
  const starts = counts.map(size => {
    const start = count;
    count += size;
    return start;
  });
  return {
    itemHeight,
    headerHeight,
    starts,
    counts,
    count,
    size: count * itemHeight + counts.length * headerHeight
  };
}

export function headerY(g: Layout, section: number) {
  'worklet';
  return g.starts[section] * g.itemHeight + section * g.headerHeight;
}

// RN's SectionList reserves two virtual entries per section (header + footer).
export function sectionOf(g: Layout, index: number, virtual = false) {
  'worklet';
  let lo = 0;
  let hi = g.starts.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const start = g.starts[mid] + (virtual ? 2 * mid : 0);
    if (start > index) hi = mid;
    else lo = mid + 1;
  }
  return lo - 1;
}

export function itemLayout(g: Layout, index: number) {
  const section = sectionOf(g, index, true);
  const row = index - g.starts[section] - 2 * section - 1;
  const top = headerY(g, section);
  const offset = row < 0 ? top : top + g.headerHeight + row * g.itemHeight;
  const length =
    row < 0 ? g.headerHeight : row < g.counts[section] ? g.itemHeight : 0;
  return { length, offset, index };
}

export function slot(g: Layout, index: number): Slot {
  'worklet';
  const section = sectionOf(g, index);
  return {
    section,
    row: index - g.starts[section],
    index,
    y: index * g.itemHeight + (section + 1) * g.headerHeight
  };
}

// The recycler binds out of order. Negative indices identify section
// headers, and stale bindings can outlive a shrink by one render.
export function rowPlacements(g: Layout, indices: readonly number[]) {
  const rows: { index: number; top: number }[] = [];
  for (const index of indices) {
    if (index >= g.count || index < -g.starts.length) continue;
    let top = index * g.itemHeight;
    if (index < 0) top = headerY(g, -1 - index);
    else if (g.headerHeight) top = slot(g, index).y;
    rows.push({ index, top });
  }
  return rows.sort((a, b) => a.top - b.top);
}

export function hit(g: Layout, y: number, expected?: number) {
  'worklet';
  if (!Number.isFinite(y) || y < 0 || y >= g.size) return -1;
  let lo = 0;
  let hi = g.starts.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (headerY(g, mid) > y) hi = mid;
    else lo = mid + 1;
  }
  const section = lo - 1;
  const top = headerY(g, section) + g.headerHeight;
  if (y < top) return -1;
  const index = g.starts[section] + Math.floor((y - top) / g.itemHeight);
  return expected == null || expected === index ? index : -1;
}

// Insertion indices always refer to the destination *after* source removal.
export function destination(
  g: Layout,
  from: Slot,
  section: number,
  row: number
): Slot {
  'worklet';
  const last = g.counts[section] - (section === from.section ? 1 : 0);
  const local = Math.min(last, Math.max(0, row));
  const index = g.starts[section] + local - (section > from.section ? 1 : 0);
  return {
    section,
    row: local,
    index,
    y: index * g.itemHeight + (section + 1) * g.headerHeight
  };
}

// A flat index may be one position before its old section-local address.
export function destinationAt(g: Layout, from: Slot, index: number) {
  'worklet';
  const next = slot(g, index);
  return destination(
    g,
    from,
    next.section,
    next.row + (from.section < next.section ? 1 : 0)
  );
}

// For an empty section there is no destination row yet. Its header is the
// receiving binding. An append instead waits for the current last row.
export function receiver(g: Layout, from: Slot, to: Slot) {
  if (from.section === to.section) return to.index;
  const count = g.counts[to.section];
  if (!count) return -1 - to.section;
  return g.starts[to.section] + Math.min(to.row, count - 1);
}

export function target(g: Layout, from: Slot, top: number): Slot {
  'worklet';
  // Midpoints between adjacent insertion slots after removing the source.
  // Empty sections still have a distinct target because their header has height.
  let lo = 0;
  let hi = g.starts.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const removed = mid > from.section ? g.itemHeight : 0;
    const boundary = headerY(g, mid) + g.headerHeight / 2 - removed;
    if (boundary > top) hi = mid;
    else lo = mid + 1;
  }
  const section = Math.max(0, lo - 1);
  const removed = section > from.section ? g.itemHeight : 0;
  const local = top - headerY(g, section) - g.headerHeight + removed;
  return destination(g, from, section, Math.round(local / g.itemHeight));
}

export function headerShift(section: number, from: number, to: number) {
  'worklet';
  if (section > from && section <= to) return -1;
  if (section <= from && section > to) return 1;
  return 0;
}

export function rowZIndex(active: boolean, focused: boolean, web = false) {
  'worklet';
  if (web) return active ? 2 : focused ? 1 : 0;
  return focused ? focusedZ : active ? 2 : 0;
}
