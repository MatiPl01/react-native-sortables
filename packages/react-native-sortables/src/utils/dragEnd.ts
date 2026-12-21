import type { ScheduleDragEnd } from './dragEnd.types';

export const scheduleDragEnd: ScheduleDragEnd = (
  finishDrag,
  hasDragged,
  position
) => {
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
};
