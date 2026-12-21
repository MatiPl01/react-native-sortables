import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import type { Dimensions, Vector } from '../../types';

export type DragOffsetContextType = {
  containerId: number;
  isDragBlocked: () => boolean;
  setDragAnchor: (
    size: Dimensions,
    offset: Vector,
    handleRatio?: number
  ) => void;
  dragOffsets: SharedValue<null | {
    current: Vector;
    target: Vector;
    touch: Vector;
  }>;
};

export const DragOffsetContext = createContext<DragOffsetContextType | null>(
  null
);

export function useDragOffsetContext(containerId: number) {
  const adjustment = useContext(DragOffsetContext);
  return adjustment?.containerId === containerId ? adjustment : null;
}
