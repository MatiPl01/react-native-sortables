import { type RefObject, useLayoutEffect } from 'react';
import type { View } from 'react-native';
import type { PanGestureConfig } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import type { DragPointer } from './types';

// RNGH removes the pointer before ending a web pan. Its last move can
// differ from pointerup, whose coordinates are still in changedTouches.
export function captureUp<T extends DragPointer>(
  pointer: SharedValue<T | null>
): PanGestureConfig['onTouchesUp'] {
  return event => {
    'worklet';
    const active = pointer.value;
    const up = event.changedTouches[0];
    if (active?.id && up)
      pointer.value = { ...active, up: { x: up.x, y: up.y } };
  };
}

type DragSignal = { readonly value: { phase: string } | null };

const editor =
  'input,textarea,select,[contenteditable]:not([contenteditable=false])';
const control =
  editor +
  ',button,a[href],label,[role=button],[role=checkbox],[tabindex],[draggable=true]';

// WebKit can extend a selection into text outside a user-select:none root.
// The next press then starts a browser text drag and steals the pointer.
function preventSelection(event: MouseEvent) {
  const target = event.target as HTMLElement | null;
  if (
    event.button !== 0 ||
    !target ||
    target.closest(control) ||
    target.ownerDocument.activeElement?.closest(editor)
  )
    return;
  event.preventDefault();
}

export function useDragSurface(node: RefObject<View | null>, drag: DragSignal) {
  useLayoutEffect(() => {
    const root = node.current as unknown as HTMLElement | null;
    if (!root) return;
    // Let quick swipes scroll normally. Once a long press becomes a drag,
    // keep the browser from scrolling and cancelling that pointer.
    const duringDrag = (event: Event) => {
      if (event.cancelable && drag.value?.phase === 'dragging')
        event.preventDefault();
    };
    root.addEventListener('mousedown', preventSelection);
    root.addEventListener('dragstart', duringDrag, true);
    root.addEventListener('touchmove', duringDrag, {
      passive: false,
      capture: true
    });
    return () => {
      root.removeEventListener('mousedown', preventSelection);
      root.removeEventListener('dragstart', duringDrag, true);
      root.removeEventListener('touchmove', duringDrag, true);
    };
  }, [node, drag]);
}

// Moving a pressed DOM node can suppress the click that follows pointerup.
// Allow that native click to finish first. The caller rechecks its gesture ID.
export function afterPress(node: View | null | undefined, run: () => void) {
  const view = node as unknown as HTMLElement | null;
  if (!view?.matches(':active')) return run();
  const win = view.ownerDocument.defaultView;
  if (!win) return run();
  const finish = () => {
    clearTimeout(deadline);
    win.removeEventListener('pointerup', finish, true);
    win.removeEventListener('pointercancel', finish, true);
    win.removeEventListener('blur', finish);
    win.setTimeout(run, 0);
  };
  // Bound the wait if release occurs outside the document.
  const deadline = setTimeout(finish, 1000);
  win.addEventListener('pointerup', finish, true);
  win.addEventListener('pointercancel', finish, true);
  win.addEventListener('blur', finish);
}
