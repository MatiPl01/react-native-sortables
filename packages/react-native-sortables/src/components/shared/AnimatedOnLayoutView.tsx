import type { View, ViewProps } from 'react-native';
import type { AnimatedProps } from 'react-native-reanimated';
import Animated from 'react-native-reanimated';

import { IS_WEB } from '../../constants';
import { componentWithRef } from '../../utils/react';

// React Native Web reports zero dimensions for views hidden by navigation.
export function getVisibleLayoutHandler(
  onLayout: ViewProps['onLayout']
): ViewProps['onLayout'] {
  if (!IS_WEB || !onLayout) return onLayout;
  return event => {
    const { target } = event.nativeEvent as unknown as { target: HTMLElement };
    if (target?.offsetParent) onLayout(event);
  };
}

const AnimatedOnLayoutView = componentWithRef<
  View,
  Omit<AnimatedProps<ViewProps>, 'onLayout'> & {
    onLayout: ViewProps['onLayout'];
  }
>(function AnimatedOnLayoutView({ onLayout, ...rest }, ref) {
  return (
    <Animated.View
      {...rest}
      ref={ref}
      onLayout={getVisibleLayoutHandler(onLayout)}
    />
  );
});

export default IS_WEB ? AnimatedOnLayoutView : Animated.View;
