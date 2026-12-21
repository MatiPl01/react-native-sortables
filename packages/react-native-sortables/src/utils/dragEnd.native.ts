import type { ScheduleDragEnd } from './dragEnd.types';

export const scheduleDragEnd: ScheduleDragEnd = finishDrag => {
  'worklet';
  finishDrag();
};
