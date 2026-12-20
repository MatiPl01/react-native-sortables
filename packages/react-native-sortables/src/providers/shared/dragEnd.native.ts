import type { SharedValue } from 'react-native-reanimated';

import type { Vector } from '../../types';

export function scheduleDragEnd(
  _hasDragged: SharedValue<boolean>,
  _position: SharedValue<null | Vector>,
  finishDrag: () => void
) {
  'worklet';
  finishDrag();
}
