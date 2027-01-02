import React, { useMemo } from 'react';
import { Platform, type ViewProps } from 'react-native';
import Animated, {
  makeMutable,
  useAnimatedProps
} from 'react-native-reanimated';

import { focusedZ, focusEvents } from '../shared/interactionUtils';
import { type HostProps, nativeMask, nativeProps } from './host';

export function MotionHost({
  motion,
  masked,
  protectFocus,
  style,
  rtl = false,
  testID,
  node,
  children
}: HostProps) {
  const focused = useMemo(
    () =>
      protectFocus && Platform.OS !== 'web' ? makeMutable(false) : undefined,
    [protectFocus]
  );

  // Keep the handoff in one native props update. The animated style builder
  // expands insetBlock into top and bottom and loses Yoga's edge priority.
  const animatedProps = useAnimatedProps(() => {
    const props = nativeProps(motion.value, rtl);
    if (focused?.value) props.zIndex = focusedZ;
    return props;
  });

  const placement = masked ? [style, nativeMask] : style;

  return (
    <Animated.View
      ref={node}
      {...(focused && focusEvents(focused, false))}
      collapsable={false}
      testID={testID}
      animatedProps={animatedProps as ViewProps}
      style={placement}>
      {children}
    </Animated.View>
  );
}
