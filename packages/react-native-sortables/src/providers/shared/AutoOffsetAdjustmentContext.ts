import { createContext, useContext } from 'react';
import type { SharedValue } from 'react-native-reanimated';

import type { Dimensions, GridLayoutProps, Vector } from '../../types';

export type AutoOffsetAdjustmentContextType = {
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
  additionalCrossOffset: SharedValue<null | number>;
  layoutRequestId: SharedValue<number>;
  adaptLayoutProps: (
    props: GridLayoutProps,
    prevProps: GridLayoutProps | null
  ) => GridLayoutProps;
};

export const AutoOffsetAdjustmentContext =
  createContext<AutoOffsetAdjustmentContextType | null>(null);

export function useAutoOffsetAdjustmentContext(containerId: number) {
  const adjustment = useContext(AutoOffsetAdjustmentContext);
  return adjustment?.containerId === containerId ? adjustment : null;
}
