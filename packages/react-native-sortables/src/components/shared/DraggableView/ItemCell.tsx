import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import type { SharedValue, TransformArrayItem } from 'react-native-reanimated';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { HIDDEN_X_OFFSET, IS_WEB, isPaper } from '../../../constants';
import type { AnimatedStyleProp } from '../../../integrations/reanimated';
import { useCommonValuesContext, useItemDecoration } from '../../../providers';
import AnimatedOnLayoutView from '../AnimatedOnLayoutView';
import AnimatedItemContent, {
  type ItemContentProps
} from './AnimatedItemContent';

type TransformsArray = Array<TransformArrayItem>;

export type ItemCellProps = ItemContentProps & {
  isActive: SharedValue<boolean>;
  activationAnimationProgress: SharedValue<number>;
  baseStyle: AnimatedStyleProp;
  layoutStyleValue: SharedValue<ViewStyle>;
  hidden?: boolean;
};

export default function ItemCell({
  activationAnimationProgress,
  baseStyle,
  children,
  entering,
  exiting,
  hidden,
  isActive,
  itemKey,
  layoutStyleValue,
  onLayout
}: ItemCellProps) {
  const { collapse, overriddenCellDimensions } = useCommonValuesContext();

  const decorationStyleValue = useItemDecoration(
    itemKey,
    isActive,
    activationAnimationProgress
  );

  const animatedCellStyle = useAnimatedStyle(() => ({
    ...decorationStyleValue.value,
    ...layoutStyleValue.value,
    transform: [
      ...((layoutStyleValue.value.transform ?? []) as TransformsArray),
      ...((decorationStyleValue.value.transform ?? []) as TransformsArray)
    ],
    ...(!IS_WEB && overriddenCellDimensions.value)
  }));

  const contentProps = {
    children,
    entering,
    exiting,
    onLayout,
    style: hidden
      ? { left: isPaper() ? HIDDEN_X_OFFSET : undefined, opacity: 0 }
      : undefined
  };

  return (
    <Animated.View style={[baseStyle, styles.decoration, animatedCellStyle]}>
      {IS_WEB || collapse ? (
        <AnimatedItemContent {...contentProps} itemKey={itemKey} />
      ) : (
        <AnimatedOnLayoutView {...contentProps} />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  decoration: Platform.select<ViewStyle>({
    android: {},
    default: {},
    native: {
      shadowOffset: {
        height: 0,
        width: 0
      },
      shadowOpacity: 1,
      shadowRadius: 5
    }
  })
});
