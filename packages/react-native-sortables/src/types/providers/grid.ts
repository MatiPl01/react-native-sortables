import type { ReactNode, RefCallback } from 'react';
import type { View } from 'react-native';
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

export type CollapseMeasurements = {
  getItemRef?: (key: string) => RefCallback<View>;
  measureItems?: () => void;
  wrapContent?: (key: string, children: ReactNode) => ReactNode;
};
