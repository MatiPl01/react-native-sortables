import { memo, useMemo, useRef } from 'react';
import { StyleSheet, type ViewStyle } from 'react-native';
import { runOnUI, useAnimatedStyle } from 'react-native-reanimated';

import { DEFAULT_SORTABLE_FLEX_PROPS, IS_WEB } from '../constants';
import type { PropsWithDefaults } from '../hooks';
import { useDragEndHandler, usePropsWithDefaults } from '../hooks';
import { useStableCallbackValues } from '../integrations/reanimated';
import type { FlexStyleProps } from '../providers';
import {
  FLEX_STRATEGIES,
  FlexProvider,
  ItemsProvider,
  useCommonValuesContext,
  useMeasurementsContext,
  useOrderUpdater,
  useStrategyKey
} from '../providers';
import type { DragEndCallback, SortableFlexProps } from '../types';
import { haveEqualPropValues, orderItems, processChildren } from '../utils';
import { SortableContainer, type SortableContainerProps } from './shared';

const CELL_STYLE_KEYS = new Set([
  'flex',
  'flexBasis',
  'flexGrow',
  'flexShrink',
  'height',
  'maxHeight',
  'maxWidth',
  'minHeight',
  'minWidth',
  'width'
]);

function splitItemStyle<T extends ViewStyle>(style: T) {
  const cell: Partial<T> = {};
  const content: Partial<T> = {};
  for (const key in style) {
    const target = CELL_STYLE_KEYS.has(key) ? cell : content;
    target[key] = style[key];
  }

  // Removing inline flexGrow or flexShrink would clear the web wrapper's flex: 1.
  return {
    cell,
    content: IS_WEB ? content : { flexGrow: 1, flexShrink: 1, ...content }
  };
}

function SortableFlex(props: SortableFlexProps) {
  const {
    children,
    itemStyle,
    onActiveItemDropped,
    onDragEnd: _onDragEnd,
    onDragMove,
    onDragStart,
    onOrderChange,
    strategy,
    ...rest
  } = usePropsWithDefaults(props, DEFAULT_SORTABLE_FLEX_PROPS);

  const items = useMemo(() => processChildren(children), [children]);

  const itemStyleCache = useRef<null | {
    flattenedInput: ViewStyle;
    wrapperStyles: SortableContainerProps['itemStyles'];
  }>(null);

  const itemStyles = useMemo(() => {
    if (!itemStyle) return;
    const flattenedInput = StyleSheet.flatten(itemStyle);
    const cached = itemStyleCache.current;
    if (cached && haveEqualPropValues(cached.flattenedInput, flattenedInput)) {
      return cached.wrapperStyles;
    }

    const wrapperStyles = splitItemStyle(flattenedInput);
    itemStyleCache.current = { flattenedInput, wrapperStyles };
    return wrapperStyles;
  }, [itemStyle]);

  const callbacks = useStableCallbackValues({
    onActiveItemDropped,
    onDragMove,
    onDragStart,
    onOrderChange
  });

  const onDragEnd = useDragEndHandler(_onDragEnd, {
    order: params =>
      function <I>(data: Array<I>) {
        return orderItems(data, items, params, true);
      }
  });

  return (
    <ItemsProvider items={items}>
      <SortableFlexInner
        {...rest}
        {...callbacks}
        itemStyles={itemStyles}
        key={useStrategyKey(strategy)}
        strategy={strategy}
        onDragEnd={onDragEnd}
      />
    </ItemsProvider>
  );
}

const CONTROLLED_ITEM_DIMENSIONS = {
  height: false,
  width: false
};

type SortableFlexInnerProps = PropsWithDefaults<
  Omit<SortableFlexProps, 'itemStyle'>,
  typeof DEFAULT_SORTABLE_FLEX_PROPS
> & {
  itemStyles?: SortableContainerProps['itemStyles'];
  onDragEnd: DragEndCallback;
};

const SortableFlexInner = memo(function SortableFlexInner({
  alignContent,
  alignItems,
  columnGap,
  debug,
  dimensionsAnimationType,
  DropIndicatorComponent,
  dropIndicatorStyle,
  flexDirection,
  flexWrap,
  gap,
  height,
  itemEntering,
  itemExiting,
  itemStyles,
  justifyContent,
  maxHeight,
  maxWidth,
  minHeight,
  minWidth,
  overflow,
  padding,
  paddingBottom,
  paddingHorizontal,
  paddingLeft,
  paddingRight,
  paddingTop,
  paddingVertical,
  rowGap,
  showDropIndicator,
  strategy,
  width,
  ...rest
}: SortableFlexInnerProps) {
  const isColumn = flexDirection.startsWith('column');

  const controlledContainerDimensions = useMemo(
    () =>
      flexWrap === 'nowrap'
        ? { height: height === undefined, width: width === undefined }
        : {
            height: height === undefined,
            width: isColumn && width === undefined
          },
    [flexWrap, isColumn, height, width]
  );

  const styleProps: FlexStyleProps = {
    alignContent,
    alignItems,
    columnGap: columnGap ?? gap,
    flexDirection,
    flexWrap,
    height,
    justifyContent,
    maxHeight,
    maxWidth,
    minHeight,
    minWidth,
    padding,
    paddingBottom,
    paddingHorizontal,
    paddingLeft,
    paddingRight,
    paddingTop,
    paddingVertical,
    rowGap: rowGap ?? gap,
    width
  } as const;

  return (
    <FlexProvider
      {...rest}
      controlledContainerDimensions={controlledContainerDimensions}
      controlledItemDimensions={CONTROLLED_ITEM_DIMENSIONS}
      debug={debug}
      strategy={strategy}
      styleProps={styleProps}>
      <SortableFlexComponent
        debug={debug}
        dimensionsAnimationType={dimensionsAnimationType}
        DropIndicatorComponent={DropIndicatorComponent}
        dropIndicatorStyle={dropIndicatorStyle}
        itemEntering={itemEntering}
        itemExiting={itemExiting}
        itemStyles={itemStyles}
        overflow={overflow}
        showDropIndicator={showDropIndicator}
        strategy={strategy}
        styleProps={styleProps}
      />
    </FlexProvider>
  );
});

type SortableFlexComponentProps = Pick<
  SortableFlexInnerProps,
  | 'debug'
  | 'dimensionsAnimationType'
  | 'DropIndicatorComponent'
  | 'dropIndicatorStyle'
  | 'itemEntering'
  | 'itemExiting'
  | 'itemStyles'
  | 'overflow'
  | 'showDropIndicator'
  | 'strategy'
> & {
  styleProps: FlexStyleProps;
};

function SortableFlexComponent({
  strategy,
  styleProps,
  ...rest
}: SortableFlexComponentProps) {
  const { usesAbsoluteLayout } = useCommonValuesContext();
  const { handleContainerMeasurement } = useMeasurementsContext();

  const {
    alignContent,
    alignItems,
    flexDirection,
    flexWrap,
    height,
    justifyContent,
    width
  } = styleProps;

  useOrderUpdater(strategy, FLEX_STRATEGIES);

  const baseContainerStyle: ViewStyle = {
    ...styleProps,
    height: height === 'fill' ? undefined : height,
    width: width === 'fill' ? undefined : width
  };

  const animatedContainerStyle = useAnimatedStyle(() =>
    usesAbsoluteLayout.value
      ? {
          // We need to override them to prevent react-native flex layout
          // positioning from interfering with our absolute layout
          alignContent: 'flex-start',
          alignItems: 'flex-start',
          flexDirection: 'row',
          justifyContent: 'flex-start',
          paddingBottom: 0,
          paddingLeft: 0,
          paddingRight: 0,
          paddingTop: 0
        }
      : {
          alignContent,
          // Avoid the default `stretch` so items keep their measured size
          alignItems: alignItems ?? 'flex-start',
          flexDirection,
          flexWrap,
          justifyContent
        }
  );

  return (
    <SortableContainer
      {...rest}
      containerStyle={[baseContainerStyle, animatedContainerStyle]}
      onLayout={runOnUI(handleContainerMeasurement)}
    />
  );
}

export default SortableFlex;
