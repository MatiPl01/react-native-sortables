import { createContext, useContext } from 'react';
import type { SharedValue, WithTimingConfig } from 'react-native-reanimated';

import type { AnimatedStyleProp } from '../../integrations/reanimated';
import type { Dimensions, Vector } from '../../types';

export type DragLayoutContextType = {
  containerId: number;
  containerStyle?: AnimatedStyleProp;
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
