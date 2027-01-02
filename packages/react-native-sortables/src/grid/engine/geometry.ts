import { probe } from '../../motion/utils';
import type { Position } from '../../shared';

export type Layout = {
  columns: number;
  itemWidth: number;
  itemHeight: number;
  gap: number;
  rtl: boolean;
};

export function validateLayout(layout: Layout) {
  const { columns, itemWidth, itemHeight, gap } = layout;
  if (
    !Number.isInteger(columns) ||
    columns < 1 ||
    !Number.isFinite(itemWidth) ||
    itemWidth <= 0 ||
    !Number.isFinite(itemHeight) ||
    itemHeight <= 0 ||
    !Number.isFinite(gap) ||
    gap < 0
  ) {
    throw new Error('Expected positive grid dimensions and a nonnegative gap');
  }
}

export function origin(slot: number, grid: Layout): Position {
  'worklet';
  const column = slot % grid.columns;
  return {
    x:
      (grid.rtl ? grid.columns - 1 - column : column) *
      (grid.itemWidth + grid.gap),
    y: Math.floor(slot / grid.columns) * (grid.itemHeight + grid.gap)
  };
}

export function displacement(from: number, to: number, grid: Layout): Position {
  'worklet';
  const dx = (to % grid.columns) - (from % grid.columns);
  const dy = Math.floor(to / grid.columns) - Math.floor(from / grid.columns);
  return {
    x: dx * (grid.rtl ? -1 : 1) * (grid.itemWidth + grid.gap),
    y: dy * (grid.itemHeight + grid.gap)
  };
}

// Ignore presses in a gap or an empty cell of the last row.
export function hit(x: number, y: number, grid: Layout, count: number) {
  'worklet';
  const w = grid.itemWidth + grid.gap;
  const h = grid.itemHeight + grid.gap;
  const col = Math.floor(x / w);
  if (
    x < 0 ||
    y < 0 ||
    col >= grid.columns ||
    x % w >= grid.itemWidth ||
    y % h >= grid.itemHeight
  )
    return -1;
  const index =
    Math.floor(y / h) * grid.columns +
    (grid.rtl ? grid.columns - 1 - col : col);
  return index < count ? index : -1;
}

// Use the center of the card, preserving the initial grab point.
export function nearest(
  from: number,
  dx: number,
  dy: number,
  grid: Layout,
  count: number,
  current = from
) {
  'worklet';
  const { columns, itemWidth, itemHeight, gap } = grid;
  const w = itemWidth + gap;
  const h = itemHeight + gap;
  const x = (from % columns) * w + (grid.rtl ? -dx : dx);
  const y = Math.floor(from / columns) * h + dy;
  const activeRow = Math.floor(current / columns);
  const row = Math.max(
    0,
    Math.min(
      Math.floor((count - 1) / columns),
      Math.round(probe(y, activeRow * h, itemHeight) / h)
    )
  );
  const start = row === activeRow ? (current % columns) * w : undefined;
  const col = Math.max(
    0,
    Math.min(columns - 1, Math.round(probe(x, start, itemWidth) / w))
  );
  return Math.min(row * columns + col, count - 1);
}

export function destination(slot: number, from: number, to: number) {
  'worklet';
  if (slot === from) return to;
  if (slot > from && slot <= to) return slot - 1;
  if (slot < from && slot >= to) return slot + 1;
  return slot;
}

export function move<T>(data: readonly T[], from: number, to: number): T[] {
  if (from === to) return data as T[];
  const next = data.slice();
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function keysFor<T>(
  data: readonly T[],
  keyExtractor: (item: T) => string
) {
  const keys = data.map(item => keyExtractor(item));
  if (new Set(keys).size !== keys.length)
    throw new Error('Duplicate key in sortable grid');
  return keys;
}

export function sameOrder(a: readonly string[], b: readonly string[]) {
  return a === b || (a.length === b.length && a.every((k, i) => k === b[i]));
}
