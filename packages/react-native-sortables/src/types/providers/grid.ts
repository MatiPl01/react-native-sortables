import type { SharedValue } from 'react-native-reanimated';

import type { Dimensions, GridLayoutProps, Vector } from '../layout';
import type { DragAnimation } from './shared';

export type AutoOffsetAdjustmentContextType = {
  containerId: number;
  animation?: DragAnimation;
  setDragAnchor: (
    size: Dimensions,
    offset: Vector,
    handleRatio?: number
  ) => void;
  adjustOffset: (size: Dimensions, offset: Vector) => Vector;
  additionalCrossOffset: SharedValue<null | number>;
  layoutRequestId: SharedValue<number>;
  adaptLayoutProps: (
    props: GridLayoutProps,
    prevProps: GridLayoutProps | null
  ) => GridLayoutProps;
};

export type GridLayoutContextType = {
  numGroups: number;
  mainGap: SharedValue<number>;
  crossGap: SharedValue<number>;
  mainGroupSize: SharedValue<null | number>;
  isVertical: boolean;
};
