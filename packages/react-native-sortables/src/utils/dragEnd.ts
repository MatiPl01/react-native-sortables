import type { TouchData } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import type { Vector } from '../types';

export function scheduleDragEnd(
  hasDragged: SharedValue<boolean>,
  position: SharedValue<null | Vector>,
  _currentTouch: SharedValue<null | TouchData>,
  _release: TouchData | undefined,
  finishDrag: () => void
) {
  if (!hasDragged.value) {
    finishDrag();
    return;
  }

  const positionAtRelease = position.value;
  requestAnimationFrame(() => {
    // If the last move just landed, sorting runs on the following frame.
    if (position.value !== positionAtRelease) {
      requestAnimationFrame(finishDrag);
    } else {
      finishDrag();
    }
  });
}
