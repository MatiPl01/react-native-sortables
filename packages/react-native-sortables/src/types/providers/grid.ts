import type { SharedValue } from 'react-native-reanimated';

import type { Dimensions, GridLayoutProps, Vector } from '../layout';

export type AutoOffsetAdjustmentContextType = {
  containerId: number;
  setDragAnchor: (
    size: Dimensions,
    offset: Vector,
    handleRatio?: number
  ) => void;
  grab: {
    progress: SharedValue<number>;
    getDimensions: (progress: number) => Dimensions | undefined;
  };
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
