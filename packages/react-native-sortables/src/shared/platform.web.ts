import type { RefObject } from 'react';
import type { View } from 'react-native';

export const handoff: 'relative' | 'web' = 'web';

// On web these worklets are local. Queueing the commit for the next RAF
// would let an old frame overwrite the pre-paint adjustment.
export function send<Args extends unknown[]>(
  fn: (...args: Args) => unknown,
  ...args: Args
) {
  fn(...args);
}

export function editing() {
  return !!document.activeElement?.matches(
    'input, textarea, [contenteditable=true]'
  );
}

function editable(target: Element | null): target is HTMLElement {
  return (
    !!target &&
    (target.matches('input,textarea,select') ||
      (target as HTMLElement).isContentEditable)
  );
}

export function editGuard(node: RefObject<View | null>) {
  return (x: number, y: number) => {
    const root = node.current as unknown as HTMLElement | null;
    if (!root) return false;
    const doc = root.ownerDocument;
    const active = doc.activeElement;
    if (editable(active) && root.contains(active)) return true;
    // At pointer-down the browser may not have focused the editor yet.
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
    const target = doc.elementFromPoint(x, y);
    return editable(target) && root.contains(target);
  };
}
