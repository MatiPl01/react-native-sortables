import type { SharedValue } from 'react-native-reanimated';

import type { Vector } from '../../../types';

export default function afterReorder(
  finish: () => void,
  _hasDragged: SharedValue<boolean>,
  _position: SharedValue<null | Vector>
) {
  'worklet';
  finish();
}
