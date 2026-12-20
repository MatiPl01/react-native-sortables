import type { TouchData } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import { IS_ANDROID } from '../constants';
import type { Vector } from '../types';

export function scheduleDragEnd(
  hasDragged: SharedValue<boolean>,
  _position: SharedValue<null | Vector>,
  currentTouch: SharedValue<null | TouchData>,
  release: TouchData | undefined,
  finishDrag: () => void
) {
  'worklet';
  // Android can report the last movement only in the touch-up event.
  if (IS_ANDROID && release && hasDragged.value) {
    const last = currentTouch.value;
    if (
      last?.id === release.id &&
      (last.absoluteX !== release.absoluteX ||
        last.absoluteY !== release.absoluteY)
    ) {
      currentTouch.value = release;
      requestAnimationFrame(finishDrag);
      return;
    }
  }
  finishDrag();
}
