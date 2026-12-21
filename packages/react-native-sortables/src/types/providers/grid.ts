import type { SharedValue } from 'react-native-reanimated';

export type GridLayoutContextType = {
  additionalCrossOffset?: SharedValue<null | number>;
  isLayoutPending?: () => boolean;
  numGroups: number;
  mainGap: SharedValue<number>;
  crossGap: SharedValue<number>;
  mainGroupSize: SharedValue<null | number>;
  isVertical: boolean;
};
