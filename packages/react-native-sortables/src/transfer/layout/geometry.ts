import { sameSlot } from '../slotUtils';
import type { Intent, Point, Rect, Slot } from '../types';

// The UI runtime receives counts and dimensions, never the application's data.
export type Track = {
  key: string;
  count: number;
  columns: number;
  itemHeight: number;
  gap: number;
  minRows: number;
  disabled: boolean;
  maxItems: number;
  viewport: number;
  wrap: boolean;
  widths?: number[];
};
export type Layout = {
  width: number;
  /** A live list can fill the space below the other sections. */
  boardHeight?: number;
  headerHeight: number;
  sectionGap: number;
  tracks: Track[];
};

type Band = {
  header: number;
  top: number;
  height: number;
  count: number;
  usedRows: number;
  rows: number;
  cellWidth: number;
  wrapped: Rect[] | null;
};

export type Flow = { bands: Band[]; height: number };

// Apply removal first, then insertion in the shortened sequence.
export function projectedSlot(slot: Slot, move: Intent): Slot {
  'worklet';
  const { from, to } = move;
  if (sameSlot(slot, from)) return to;
  const section = slot.section;
  let index = slot.index;
  if (section === from.section && index > from.index) index--;
  if (section === to.section && index >= to.index) index++;
  return index === slot.index ? slot : { section, index };
}

function wrapRows(layout: Layout, section: number, top: number, move?: Intent) {
  'worklet';
  const track = layout.tracks[section];
  let widths = track.widths!;
  if (move && (move.from.section === section || move.to.section === section)) {
    widths = widths.slice();
    const { from, to } = move;
    if (section === from.section) widths.splice(from.index, 1);
    if (section === to.section) {
      widths.splice(
        to.index,
        0,
        layout.tracks[from.section].widths![from.index]
      );
    }
  }
  let x = 0;
  let row = 0;
  const rects: Rect[] = [];
  for (const width of widths) {
    if (x > 0 && x + width > layout.width) {
      x = 0;
      row++;
    }
    rects.push({
      x,
      y: top + row * (track.itemHeight + track.gap),
      width,
      height: track.itemHeight
    });
    x += width + track.gap;
  }
  return { rects, rows: widths.length ? row + 1 : 0 };
}

export function flow(layout: Layout, move?: Intent, home?: Flow): Flow {
  'worklet';
  const bands: Band[] = [];
  let y = 0;
  for (let section = 0; section < layout.tracks.length; section++) {
    const track = layout.tracks[section];
    const count =
      track.count +
      Number(move?.to.section === section) -
      Number(move?.from.section === section);
    const header = y + (section > 0 ? layout.sectionGap : 0);
    const top = header + layout.headerHeight;
    // Wrapped rectangles are board-relative. Reuse an untouched band
    // only if all preceding height changes cancel out.
    const original = home?.bands[section];
    if (
      original &&
      original.top === top &&
      section !== move?.from.section &&
      section !== move?.to.section
    ) {
      bands.push(original);
      y = top + original.height;
      continue;
    }
    const wrap = track.wrap ? wrapRows(layout, section, top, move) : null;
    const usedRows = wrap ? wrap.rows : Math.ceil(count / track.columns);
    // A wrapped reorder can lose the very row being targeted. Protect it
    // only within that section. Transfers always close the source row.
    const localWrap =
      home &&
      wrap &&
      move?.from.section === section &&
      move.to.section === section;
    const rows = Math.max(
      usedRows,
      localWrap ? home.bands[section].rows : track.minRows
    );
    const height = track.viewport
      ? layout.boardHeight == null
        ? track.viewport
        : Math.max(track.itemHeight, layout.boardHeight - top)
      : rows * (track.itemHeight + track.gap) - track.gap;
    const cellWidth =
      track.columns === 1
        ? layout.width
        : Math.floor(
            (layout.width - (track.columns - 1) * track.gap) / track.columns
          );
    bands.push({
      header,
      top,
      height,
      count,
      usedRows,
      rows,
      cellWidth,
      wrapped: wrap?.rects ?? null
    });
    y = top + height;
  }
  return { bands, height: y };
}

export function rect(
  layout: Layout,
  positions: Flow,
  slot: Slot,
  offset = 0
): Rect {
  'worklet';
  const { section, index } = slot;
  const track = layout.tracks[section];
  const band = positions.bands[section];
  if (index === -1)
    return {
      x: 0,
      y: band.header,
      width: layout.width,
      height: layout.headerHeight
    };
  if (index === -2)
    return { x: 0, y: band.top, width: layout.width, height: band.height };
  if (band.wrapped) return band.wrapped[index];
  return {
    x: (index % track.columns) * (band.cellWidth + track.gap),
    y:
      band.top +
      Math.floor(index / track.columns) * (track.itemHeight + track.gap) -
      offset,
    width: band.cellWidth,
    height: track.itemHeight
  };
}

// Section bounds include inter-item spacing, but exclude dividers.
export function sectionAt(layout: Layout, positions: Flow, p: Point) {
  'worklet';
  if (!(p.x >= 0 && p.x < layout.width && p.y >= 0 && p.y < positions.height))
    return -1;
  for (let i = 0; i < positions.bands.length; i++) {
    const band = positions.bands[i];
    if (p.y < band.top) return -1;
    if (p.y < band.top + band.height) return i;
  }
  return -1;
}

// Pickup requires a real card under the pointer. Insertion uses the
// predicted positions of the held card instead.
export function hit(
  layout: Layout,
  positions: Flow,
  p: Point,
  offset: number
): Slot | null {
  'worklet';
  const section = sectionAt(layout, positions, p);
  if (section < 0) return null;
  const track = layout.tracks[section];
  if (track.disabled) return null;
  const band = positions.bands[section];
  let index;
  if (band.wrapped) {
    index = band.wrapped.findIndex(
      box =>
        p.y >= box.y &&
        p.y < box.y + box.height &&
        p.x >= box.x &&
        p.x < box.x + box.width
    );
    return index < 0 ? null : { section, index };
  }
  const y = p.y - band.top + (track.viewport ? offset : 0);
  const row = Math.floor(y / (track.itemHeight + track.gap));
  const column = Math.floor(p.x / (band.cellWidth + track.gap));
  index = row * track.columns + column;
  if (index < 0 || column >= track.columns || index >= band.count) return null;
  const slot = { section, index };
  const box = rect(layout, positions, slot, track.viewport ? offset : 0);
  return p.x < box.x + box.width && p.y < box.y + box.height ? slot : null;
}
