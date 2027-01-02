export type TransferMove = {
  key: string;
  fromSection: string;
  fromIndex: number;
  toSection: string;
  /** Insertion index in the destination after the source has been removed. */
  toIndex: number;
};

type Section = { key: string; data: readonly unknown[] };

/**
 * Apply one intent against the latest immutable sections. Never replace unrelated
 * items with a copy from pickup. Reject stale bindings and invalid destinations.
 */
export function moveBetween<S extends Section>(
  sections: readonly S[],
  move: TransferMove,
  keyExtractor: (item: S['data'][number]) => string
): S[] | null {
  const { fromIndex: from, toIndex: to } = move;
  const i = sections.findIndex(section => section.key === move.fromSection);
  const j = sections.findIndex(section => section.key === move.toSection);
  if (i < 0 || j < 0 || (i === j && from === to)) return null;

  const source = sections[i];
  const target = sections[j];
  if (!Number.isInteger(from) || from < 0 || from >= source.data.length)
    return null;
  if (
    !Number.isInteger(to) ||
    to < 0 ||
    to > target.data.length - Number(i === j)
  )
    return null;
  const item = source.data[from];
  if (keyExtractor(item) !== move.key) return null;

  const result = sections.slice();
  const remaining = source.data.slice();
  remaining.splice(from, 1);
  const inserted = i === j ? remaining : target.data.slice();
  inserted.splice(to, 0, item);
  if (i !== j) result[i] = { ...source, data: remaining };
  result[j] = { ...target, data: inserted };
  return result;
}
