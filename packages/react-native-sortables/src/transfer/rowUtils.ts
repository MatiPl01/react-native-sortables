import { clampScroll, shift } from '../virtualization/scrollUtils';

// A row entering from another container needs room even when appended
// beyond the last visible cell. A row already in this list has a slot.
export function insertionSpace(from: number, to: number, itemHeight: number) {
  'worklet';
  return from < 0 && to >= 0 ? itemHeight : 0;
}

// Preview the shorter scroll range without moving the real scroll view.
// Cancelling or returning to the source then restores the exact viewport.
export function removalInset(
  offset: number,
  count: number,
  itemHeight: number,
  viewport: number
) {
  'worklet';
  const size = count * itemHeight;
  return (
    clampScroll(offset, size, viewport) -
    clampScroll(offset, size - itemHeight, viewport)
  );
}

export function rowOffset(
  index: number,
  from: number,
  to: number,
  itemHeight: number,
  inset: number
) {
  'worklet';
  if (from < 0) return to >= 0 && index >= to ? itemHeight : 0;
  if (index === from) return 0;
  if (to < 0) return inset - (index > from ? itemHeight : 0);
  return shift(index, from, to) * itemHeight;
}
