import type { Slot } from './types';

export function sameSlot(a: Slot | null, b: Slot | null): boolean {
  'worklet';
  return (
    a === b ||
    (a != null && b != null && a.section === b.section && a.index === b.index)
  );
}

type SectionBounds = {
  count: number;
  disabled: boolean;
  maxItems: number;
};

export function canMove(
  sections: readonly SectionBounds[],
  from: Slot,
  to: Slot
): boolean {
  'worklet';
  const source = sections[from.section];
  const target = sections[to.section];
  if (!source || !target || source.disabled || target.disabled) return false;
  if (
    from.index < 0 ||
    from.index >= source.count ||
    !Number.isInteger(from.index)
  )
    return false;

  // Removing the source first leaves one fewer insertion slot in the same section.
  const local = from.section === to.section;
  if (!local && target.count >= target.maxItems) return false;
  return (
    to.index >= 0 &&
    to.index <= target.count - Number(local) &&
    Number.isInteger(to.index)
  );
}
