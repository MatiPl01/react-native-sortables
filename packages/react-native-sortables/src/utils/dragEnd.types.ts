import type {
  GestureTouchEvent,
  TouchData
} from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import type { Vector } from '../types';

export type ScheduleDragEnd = (
  finishDrag: () => void,
  hasDragged: SharedValue<boolean>,
  position: SharedValue<null | Vector>,
  currentTouch: SharedValue<null | TouchData>,
  event: GestureTouchEvent
) => void;
