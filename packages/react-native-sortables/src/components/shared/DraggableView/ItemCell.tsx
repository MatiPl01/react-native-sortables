import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import type { SharedValue, TransformArrayItem } from 'react-native-reanimated';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { HIDDEN_X_OFFSET, IS_WEB, isPaper } from '../../../constants';
import type { AnimatedStyleProp } from '../../../integrations/reanimated';
import { useCommonValuesContext, useItemDecoration } from '../../../providers';
import type { ItemContentProps } from '../../../types';
import AnimatedOnLayoutView from '../AnimatedOnLayoutView';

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
  const {
    controlledItemDimensions,
    overriddenCellDimensions,
    renderItemContent
  } = useCommonValuesContext();

  const measureCell =
    !!baseStyle &&
    !controlledItemDimensions.width &&
    !controlledItemDimensions.height;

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
    ...(!IS_WEB && overriddenCellDimensions.value),
    ...(hidden && measureCell && { opacity: 0 })
  }));

  let webDimensionsStyle;
  if (IS_WEB) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    webDimensionsStyle = useAnimatedStyle(() => overriddenCellDimensions.value);
  }

  const cellStyle = [baseStyle, styles.decoration, animatedCellStyle];
  const style = [
    webDimensionsStyle,
    hidden && { left: isPaper() ? HIDDEN_X_OFFSET : undefined, opacity: 0 }
  ];

  if (renderItemContent) {
    return renderItemContent({
      cellStyle,
      children,
      entering,
      exiting,
      itemKey,
      onLayout,
      style
    });
  }

  const onCellLayout = measureCell ? onLayout : undefined;
  const onContentLayout = measureCell ? undefined : onLayout;
  const Cell = onCellLayout ? AnimatedOnLayoutView : Animated.View;
  const Content = onContentLayout ? AnimatedOnLayoutView : Animated.View;

  return (
    <Cell style={cellStyle} onLayout={onCellLayout}>
      <Content
        entering={entering}
        exiting={exiting}
        style={[styles.inner, style]}
        onLayout={onContentLayout}>
        {children}
      </Content>
    </Cell>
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
  }),
  inner: Platform.select<ViewStyle>({ default: {}, web: { flex: 1 } })
});
