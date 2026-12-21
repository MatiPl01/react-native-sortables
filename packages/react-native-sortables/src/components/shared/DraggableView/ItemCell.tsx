import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import type { SharedValue, TransformArrayItem } from 'react-native-reanimated';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { HIDDEN_X_OFFSET, IS_WEB, isPaper } from '../../../constants';
import type { AnimatedStyleProp } from '../../../integrations/reanimated';
import { useCommonValuesContext, useItemDecoration } from '../../../providers';
import type { ItemContentProps } from '../../../types';
import { shouldMeasureWrapper } from '../../../utils';
import AnimatedOnLayoutView, {
  getVisibleLayoutHandler
} from '../AnimatedOnLayoutView';

type TransformsArray = Array<TransformArrayItem>;

export type ItemCellProps = ItemContentProps & {
  isActive: SharedValue<boolean>;
  activationAnimationProgress: SharedValue<number>;
  baseStyle: AnimatedStyleProp;
  layoutStyleValue: SharedValue<ViewStyle>;
  hidden?: boolean;
};

function renderDefaultItemContent(
  props: ItemContentProps,
  measureWrapper: boolean
) {
  return (
    <Animated.View
      style={props.cellStyle}
      onLayout={
        measureWrapper ? getVisibleLayoutHandler(props.onLayout) : undefined
      }>
      <AnimatedOnLayoutView
        entering={props.entering}
        exiting={props.exiting}
        style={[styles.inner, props.style]}
        onLayout={measureWrapper ? undefined : props.onLayout}>
        {props.children}
      </AnimatedOnLayoutView>
    </Animated.View>
  );
}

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

  const measureWrapper = shouldMeasureWrapper(
    baseStyle,
    controlledItemDimensions
  );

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
    ...(hidden && measureWrapper && { opacity: 0 })
  }));

  let webDimensionsStyle;
  if (IS_WEB) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    webDimensionsStyle = useAnimatedStyle(() => overriddenCellDimensions.value);
  }

  const contentProps: ItemContentProps = {
    cellStyle: [baseStyle, styles.decoration, animatedCellStyle],
    children,
    entering,
    exiting,
    itemKey,
    onLayout,
    style: [
      webDimensionsStyle,
      hidden && { left: isPaper() ? HIDDEN_X_OFFSET : undefined, opacity: 0 }
    ]
  };

  return renderItemContent
    ? renderItemContent(contentProps)
    : renderDefaultItemContent(contentProps, measureWrapper);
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
