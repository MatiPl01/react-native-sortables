import { createContext, type RefObject, useContext } from 'react';
import type { View } from 'react-native';
import type { SharedValue, WithTimingConfig } from 'react-native-reanimated';

import type { Dimensions, Vector } from '../../types';

export type HandleRefs = Map<string, RefObject<null | View>>;

export type DragLayoutContextType = {
  containerId: number;
  handleRefs?: HandleRefs;
  getLayoutTiming: () => undefined | WithTimingConfig;
  isDragBlocked: () => boolean;
  setDragAnchor: (size: Dimensions, offset: Vector) => void;
  dragOffsets: SharedValue<null | {
    current: Vector;
    target: Vector;
    touch: Vector;
  }>;
};

export const DragLayoutContext = createContext<DragLayoutContextType | null>(
  null
);

export function useDragLayoutContext(containerId: number) {
  const layout = useContext(DragLayoutContext);
  return layout?.containerId === containerId ? layout : null;
}
