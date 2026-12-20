import type { SharedValue } from 'react-native-reanimated';

import type { Vector } from '../../../types';

export default function afterReorder(
  finish: () => void,
  hasDragged: SharedValue<boolean>,
  position: SharedValue<null | Vector>
) {
  if (!hasDragged.value) {
    finish();
    return;
  }

  // Reanimated can process the last move and the resulting reorder in consecutive frames.
  const positionAtRelease = position.value;
  requestAnimationFrame(() => {
    if (position.value === positionAtRelease) finish();
    else requestAnimationFrame(finish);
  });
}
