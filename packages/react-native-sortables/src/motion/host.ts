import type { ReactNode, RefObject } from 'react';
import type { StyleProp, View, ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import type { Pose } from './utils';

// Logical edges avoid Fabric's optional left/right swap in an RTL app.
// Yoga resolves start before end, and top before the vertical inset.
export const nativeMask = { start: 0, top: 0 } as const;

export function nativeProps({ tx, ty, x, y, z }: Pose, rtl: boolean) {
  'worklet';
  return {
    transform: [{ translateX: tx }, { translateY: ty }],
    zIndex: z,
    end: rtl ? x : -x,
    insetBlock: y
  };
}

export type HostProps = {
  motion: SharedValue<Pose>;
  protectFocus?: boolean;
  masked: boolean;
  style?: StyleProp<ViewStyle>;
  rtl?: boolean;
  testID?: string;
  node?: RefObject<View | null>;
  children?: ReactNode;
};
