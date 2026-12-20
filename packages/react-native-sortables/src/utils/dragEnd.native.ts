import type { ScheduleDragEnd } from '../types';

export const scheduleDragEnd: ScheduleDragEnd = finishDrag => {
  'worklet';
  finishDrag();
};
