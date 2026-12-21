import type { ScheduleDragEnd } from './dragEnd.types';

export const scheduleDragEnd: ScheduleDragEnd = (
  finishDrag,
  hasDragged,
  _position,
  currentTouch,
  event
) => {
  'worklet';
  // Android can report the last movement only in the touch-up event.
  const release = event.changedTouches?.[0];
  const last = currentTouch.value;
  if (
    hasDragged.value &&
    release &&
    last?.id === release.id &&
    (last.absoluteX !== release.absoluteX ||
      last.absoluteY !== release.absoluteY)
  ) {
    currentTouch.value = release;
    requestAnimationFrame(finishDrag);
    return;
  }
  finishDrag();
};
