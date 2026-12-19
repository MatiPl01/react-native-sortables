import { type PropsWithChildren, useCallback, useEffect, useMemo } from 'react';
import { clamp, measure, useAnimatedReaction } from 'react-native-reanimated';

import {
  clearAnimatedTimeout,
  setAnimatedTimeout,
  useMutableValue
} from '../../integrations/reanimated';
import type {
  AutoOffsetAdjustmentContextType,
  Dimensions,
  GridCollapseSettings,
  GridLayoutProps,
  Vector
} from '../../types';
import {
  getContextProvider,
  getOffsetDistance,
  resolveDimension,
  toPair
} from '../../utils';
import {
  CommonValuesContext,
  useAutoScrollContext,
  useCommonValuesContext
} from '../shared';
import { AutoOffsetAdjustmentContext } from '../shared/AutoOffsetAdjustmentContext';
import { createProvider } from '../utils';
import { calculateItemCrossOffset } from './GridLayoutProvider/utils';
import useItemCollapse from './useItemCollapse';

const CommonValues = getContextProvider(CommonValuesContext);

type KeepInViewData = {
  itemCrossOffset: number;
  itemCrossSize: number;
  isVertical: boolean;
};

type StateContextType = {
  resetting: boolean;
  resizing: boolean;
  anchor?: { size: Dimensions; ratio: Vector };
  resetTimeoutId: number;
  keepInViewData: KeepInViewData | null;
};

type AutoOffsetAdjustmentProviderProps = PropsWithChildren<
  Required<GridCollapseSettings>
>;

const { AutoOffsetAdjustmentProvider } = createProvider(
  'AutoOffsetAdjustment',
  {
    guarded: false
  }
)<AutoOffsetAdjustmentProviderProps, AutoOffsetAdjustmentContextType>(
  ({
    autoAdjustOffsetScrollPadding,
    children,
    collapseAnimationDuration,
    collapseSize
  }) => {
    const {
      activeAnimationProgress,
      activeItemBroughtToFront: hasDragged,
      activeItemDimensions,
      activeItemDropped,
      activeItemKey,
      containerId,
      containerRef,
      controlledItemDimensions,
      customHandle,
      enableActiveItemSnap,
      itemLayoutPositions,
      keyToIndex,
      prevActiveItemKey,
      snapOffsetX,
      snapOffsetY,
      sortLocked
    } = useCommonValuesContext();
    const { scrollableRef, scrollBy, scrollOffset } =
      useAutoScrollContext() ?? {};

    const additionalCrossOffset = useMutableValue<null | number>(null);
    const layoutRequestId = useMutableValue(0);

    const scrollPadding = useMemo<[number, number] | null>(
      () =>
        autoAdjustOffsetScrollPadding === null
          ? null
          : toPair(autoAdjustOffsetScrollPadding),
      [autoAdjustOffsetScrollPadding]
    );

    const context = useMutableValue<StateContextType>({
      keepInViewData: null,
      resetTimeoutId: -1,
      resetting: false,
      resizing: false
    });

    const { grab, itemValues, measureItems } = useItemCollapse(
      collapseSize,
      collapseAnimationDuration,
      context
    );

    const setDragAnchor = useCallback(
      (size: Dimensions, offset: Vector, handleRatio = 0) => {
        'worklet';
        if (customHandle) {
          if (!handleRatio) {
            context.value.anchor = undefined;
            return;
          }
          const ratio = controlledItemDimensions.width
            ? { x: 0, y: handleRatio }
            : { x: handleRatio, y: 0 };
          context.value.anchor = { ratio, size };
          return;
        }
        context.value.anchor = {
          ratio: {
            x: size.width ? offset.x / size.width : 0,
            y: size.height ? offset.y / size.height : 0
          },
          size
        };
      },
      [context, controlledItemDimensions, customHandle]
    );

    const adjustOffset = useCallback(
      (size: Dimensions, offset: Vector) => {
        'worklet';
        const anchor = context.value.anchor;
        if (!anchor || anchor.size === size) return offset;
        return {
          x: offset.x + (size.width - anchor.size.width) * anchor.ratio.x,
          y: offset.y + (size.height - anchor.size.height) * anchor.ratio.y
        };
      },
      [context]
    );

    const resetOffset = useCallback(() => {
      'worklet';
      const ctx = context.value;
      clearAnimatedTimeout(ctx.resetTimeoutId);
      ctx.resetting = false;
      ctx.resizing = true;
      sortLocked.value = false;
      additionalCrossOffset.value = null;
    }, [additionalCrossOffset, context, sortLocked]);

    // The shared lock outlives this provider when collapseSize is removed.
    useEffect(
      () => () => {
        sortLocked.value = false;
      },
      [sortLocked]
    );

    useAnimatedReaction(
      () => ({
        dropped: activeItemDropped.value,
        isActive: activeItemKey.value !== null
      }),
      ({ dropped, isActive }) => {
        const ctx = context.value;
        clearAnimatedTimeout(ctx.resetTimeoutId);
        if (isActive) return;
        ctx.anchor = undefined;
        if (!sortLocked.value || ctx.resetting) return;
        if (!dropped) {
          if (!measureItems) return;
          // Let onDragEnd update the content before measuring it.
          ctx.resetTimeoutId = setAnimatedTimeout(() => {
            if (sortLocked.value && activeAnimationProgress.value > 0) {
              measureItems();
            }
          });
          return;
        }

        // If all items now fit, no size change will trigger a layout reset.
        ctx.resetTimeoutId = setAnimatedTimeout(() => {
          if (ctx.resetting) return;
          resetOffset();
          layoutRequestId.value++;
        });
      }
    );

    const adjustScrollToKeepItemInView = useCallback(
      (padding: [number, number]) => {
        'worklet';
        const keepInViewData = context.value.keepInViewData;
        if (!scrollBy || !scrollableRef || !keepInViewData) {
          return;
        }

        const containerMeasurements = measure(containerRef);
        const scrollableMeasurements = measure(scrollableRef);
        if (!containerMeasurements || !scrollableMeasurements) {
          return;
        }

        const { isVertical, itemCrossOffset, itemCrossSize } = keepInViewData;
        const {
          height: scrollableHeight,
          pageX: scrollableX,
          pageY: scrollableY,
          width: scrollableWidth
        } = scrollableMeasurements;
        const { pageX: containerX, pageY: containerY } = containerMeasurements;

        const scrollableCrossSize = isVertical
          ? scrollableHeight
          : scrollableWidth;
        const relativeScrollOffset = isVertical
          ? scrollableY - containerY
          : scrollableX - containerX;
        const relativeItemOffset = itemCrossOffset - relativeScrollOffset;

        const minOffset = padding[0];
        const maxOffset = scrollableCrossSize - itemCrossSize - padding[1];

        let clampedOffset = 0;
        if (minOffset > maxOffset) {
          // Center the item if padding is too large
          clampedOffset = (minOffset + maxOffset) / 2;
        } else {
          clampedOffset = clamp(relativeItemOffset, minOffset, maxOffset);
        }

        scrollBy(relativeItemOffset - clampedOffset, true);

        context.value.keepInViewData = null;
      },
      [containerRef, scrollableRef, context, scrollBy]
    );

    const getAnchorShift = useCallback(
      (isVertical: boolean, delta: number) => {
        'worklet';
        if (delta === 0) return 0;
        if (enableActiveItemSnap.value && !customHandle) {
          const snap = isVertical ? snapOffsetY.value : snapOffsetX.value;
          return typeof snap === 'number' ? 0 : getOffsetDistance(snap, delta);
        }
        const ratio = context.value.anchor?.ratio;
        return ratio ? delta * (isVertical ? ratio.y : ratio.x) : 0;
      },
      [context, customHandle, enableActiveItemSnap, snapOffsetX, snapOffsetY]
    );

    const adaptLayoutProps = useCallback(
      (
        props: GridLayoutProps,
        prevProps: GridLayoutProps | null
      ): GridLayoutProps => {
        'worklet';
        const ctx = context.value;
        ctx.resizing = false;
        const released = activeItemKey.value === null;
        if (!hasDragged.value || (released && !sortLocked.value)) return props;

        const itemKey = activeItemKey.value ?? prevActiveItemKey.value;
        if (ctx.resetting || itemKey === null) {
          // Wait for the scroll adjustment before checking the visible bounds.
          if (scrollPadding) {
            setAnimatedTimeout(() =>
              adjustScrollToKeepItemInView(scrollPadding)
            );
          }
          resetOffset();
          return props;
        }

        const { gaps, indexToKey, isVertical, numGroups } = props;
        const sizeKey = isVertical ? 'itemHeights' : 'itemWidths';
        const crossItemSizes = props[sizeKey];
        const previousCrossSizes = prevProps?.[sizeKey] ?? null;
        const crossOffsetsChanged =
          crossItemSizes !== previousCrossSizes ||
          gaps.cross !== prevProps?.gaps.cross;

        // A new measurement during drop must not start the scroll reset early.
        const dropping = released && !activeItemDropped.value;
        if (!crossOffsetsChanged || dropping) {
          return { ...props, startCrossOffset: additionalCrossOffset.value };
        }

        const offset = additionalCrossOffset.value;
        const resetting =
          released && offset !== null && previousCrossSizes !== null;
        if (resetting && !scrollableRef) {
          resetOffset();
          return props;
        }

        const crossCoordinate = isVertical ? 'y' : 'x';
        const itemCrossOffset = calculateItemCrossOffset({
          crossGap: gaps.cross,
          crossItemSizes,
          indexToKey,
          itemKey,
          numGroups
        });
        const itemCrossSize = resolveDimension(crossItemSizes, itemKey);

        if (resetting) {
          const oldOffset =
            itemLayoutPositions.value[itemKey]?.[crossCoordinate] ?? 0;
          // Only compensate for the distance we can actually scroll back.
          const available = Math.max(0, scrollOffset?.value ?? 0);
          const scrollDistance = Math.max(
            itemCrossOffset - oldOffset,
            -available
          );
          ctx.keepInViewData =
            itemCrossSize === null
              ? null
              : { isVertical, itemCrossOffset, itemCrossSize };
          ctx.resetting = true;
          return {
            ...props,
            gaps: prevProps?.gaps ?? gaps,
            scrollAdjustment: scrollDistance,
            shouldAnimateLayout: false,
            [sizeKey]: previousCrossSizes,
            startCrossOffset: offset + scrollDistance
          };
        }

        const active = activeItemDimensions.value;
        let anchorShift = 0;
        if (active) {
          const dimension = isVertical ? 'height' : 'width';
          const size = itemCrossSize ?? active[dimension];
          if (size !== active[dimension]) {
            activeItemDimensions.value = { ...active, [dimension]: size };
          }
          const previousSize = resolveDimension(previousCrossSizes, itemKey);
          if (previousSize !== null) {
            anchorShift = getAnchorShift(isVertical, previousSize - size);
          }
        }

        const activeItemIndex = keyToIndex.value[itemKey];
        const itemAtActiveIndexKey = indexToKey[activeItemIndex!];
        const itemAtActiveIndexOffset =
          itemLayoutPositions.value[itemAtActiveIndexKey!]?.[crossCoordinate] ??
          0;

        const startCrossOffset = Math.max(
          0,
          itemAtActiveIndexOffset - itemCrossOffset + anchorShift
        );

        additionalCrossOffset.value = startCrossOffset;
        ctx.resizing = !sortLocked.value;
        sortLocked.value = true;

        return {
          ...props,
          startCrossOffset
        };
      },
      [
        activeItemDimensions,
        activeItemDropped,
        activeItemKey,
        additionalCrossOffset,
        adjustScrollToKeepItemInView,
        resetOffset,
        getAnchorShift,
        hasDragged,
        itemLayoutPositions,
        keyToIndex,
        prevActiveItemKey,
        scrollPadding,
        scrollOffset,
        context,
        sortLocked,
        scrollableRef
      ]
    );

    return {
      children: <CommonValues value={itemValues}>{children}</CommonValues>,
      value: {
        adaptLayoutProps,
        additionalCrossOffset,
        adjustOffset,
        containerId,
        grab,
        layoutRequestId,
        setDragAnchor
      }
    };
  },
  AutoOffsetAdjustmentContext
);

export { AutoOffsetAdjustmentProvider };
