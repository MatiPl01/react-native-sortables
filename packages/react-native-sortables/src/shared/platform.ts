import type { RefObject } from 'react';
import type { View } from 'react-native';
import { scheduleOnUI } from 'react-native-worklets';

export const handoff: 'relative' | 'web' = 'relative';
export const send = scheduleOnUI;

export function editing() {
  'worklet';
  return false;
}

export function editGuard(
  _root: RefObject<View | null>
): (x: number, y: number) => boolean {
  return editing;
}
