import type { RefObject } from 'react';
import type { View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import type { Landing } from '../core';
import type { Placement } from './slots';

// Native transforms use the UI runtime's observed offset.
export function usePinnedOffset(
  _node: RefObject<View | null>,
  offset: SharedValue<number>,
  _slot?: SharedValue<Placement>,
  _source?: SharedValue<number>,
  _landing?: SharedValue<Landing | null>
) {
  return offset;
}
