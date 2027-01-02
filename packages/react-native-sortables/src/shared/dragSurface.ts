import type { RefObject } from 'react';
import type { View } from 'react-native';
import type { PanGestureConfig } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import type { DragPointer } from './types';

// Native pan events already supply the release coordinates.
export function captureUp<T extends DragPointer>(
  _pointer: SharedValue<T | null>
): PanGestureConfig['onTouchesUp'] {
  return undefined;
}

type DragSignal = { readonly value: { phase: string } | null };

// Native scroll views and Gesture Handler negotiate the gesture directly.
export function useDragSurface(
  _node: RefObject<View | null>,
  _drag: DragSignal
) {}

export function afterPress(_node: View | null | undefined, run: () => void) {
  run();
}
