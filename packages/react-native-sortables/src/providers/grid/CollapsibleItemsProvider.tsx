import { type PropsWithChildren, useCallback, useMemo } from 'react';
import {
  clamp,
  measure,
  useAnimatedReaction,
  useDerivedValue
} from 'react-native-reanimated';

import {
  clearAnimatedTimeout,
  setAnimatedTimeout,
  useMutableValue
} from '../../integrations/reanimated';
import type {
  Dimensions,
  GridCollapseSettings,
  GridLayoutProps,
  Vector
} from '../../types';
import { GridLayoutPhase } from '../../types';
import {
  calculateSnapOffset,
  getContextProvider,
  getOffsetDistance,
  resolveDimension,
  toPair
} from '../../utils';
import {
  CommonValuesContext,
  useAutoScrollContext,
  useCommonValuesContext,
  useCustomHandleContext
} from '../shared';
import {
  AutoOffsetAdjustmentContext,
  type AutoOffsetAdjustmentContextType
} from '../shared/AutoOffsetAdjustmentContext';
import { createProvider } from '../utils';
import { calculateItemCrossOffset } from './GridLayoutProvider/utils';
import useItemCollapse from './hooks/useItemCollapse';

const CommonValues = getContextProvider(CommonValuesContext);

type KeepInViewData = {
  itemCrossOffset: number;
  itemCrossSize: number;
  isVertical: boolean;
};

type StateContextType = {
  phase: GridLayoutPhase;
  anchor?: { length: number; offset: Vector; ratio: number };
  resetTimeoutId: number;
  keepInViewData: KeepInViewData | null;
};

type CollapsibleItemsProviderProps = PropsWithChildren<
  Required<GridCollapseSettings>
>;

const { CollapsibleItemsProvider } = createProvider('CollapsibleItems', {
  guarded: false
})<CollapsibleItemsProviderProps, AutoOffsetAdjustmentContextType>(
  ({
    autoAdjustOffsetScrollPadding,
    children,
    collapseAnimationDuration,
    collapseOnPickup,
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
      prevActiveItemKey,
      snapOffsetX,
      snapOffsetY
    } = useCommonValuesContext();
    const { scrollableRef, scrollBy, scrollOffset } =
      useAutoScrollContext() ?? {};

    const { activeHandleMeasurements, activeHandleOffset } =
      useCustomHandleContext() ?? {};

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
      phase: GridLayoutPhase.NORMAL,
      resetTimeoutId: -1
    });

    const { itemValues, measureItems, resizeProgress } = useItemCollapse({
      context,
      duration: collapseAnimationDuration,
      pendingOffset: additionalCrossOffset,
      size: collapseSize,
      waitForDrag: collapseOnPickup ? undefined : hasDragged
    });

    const vertical = controlledItemDimensions.width;
    const dimension = vertical ? 'height' : 'width';
    const axis = vertical ? 'y' : 'x';
    const snapOffset = vertical ? snapOffsetY : snapOffsetX;

    const isDragBlocked = useCallback(() => {
      'worklet';
      return additionalCrossOffset.value !== null;
    }, [additionalCrossOffset]);

    const setDragAnchor = useCallback(
      (size: Dimensions, offset: Vector, handleRatio = 0) => {
        'worklet';
        const length = size[dimension];
        const touchRatio = length ? offset[axis] / length : 0;
        context.value.anchor = {
          length,
          offset,
          ratio: customHandle ? handleRatio : touchRatio
        };
      },
      [axis, context, customHandle, dimension]
    );

    const getAnchorShift = useCallback(
      (delta: number, snap: boolean) => {
        'worklet';
        if (!delta) return 0;
        if (!snap || customHandle) {
          return delta * (context.value.anchor?.ratio ?? 0);
        }
        const offset = snapOffset.value;
        return typeof offset === 'number'
          ? 0
          : getOffsetDistance(offset, delta);
      },
      [context, customHandle, snapOffset]
    );

    const dragOffsets = useDerivedValue(() => {
      const anchor = context.value.anchor;
      const size = activeItemDimensions.value;
      if (!anchor || !size || size[dimension] === anchor.length) return null;

      const delta = size[dimension] - anchor.length;
      const progress = resizeProgress.value;
      const shift = (offset: Vector, distance: number) =>
        distance ? { ...offset, [axis]: offset[axis] + distance } : offset;

      const touchShift = delta * anchor.ratio;
      const touch = shift(anchor.offset, touchShift * progress);
      if (!enableActiveItemSnap.value) {
        const target =
          progress === 1 ? touch : shift(anchor.offset, touchShift);
        return { current: touch, target, touch };
      }

      const snap = calculateSnapOffset(
        snapOffsetX.value,
        snapOffsetY.value,
        activeHandleMeasurements?.value ?? size,
        activeHandleOffset?.value
      );
      const target = customHandle ? shift(snap, touchShift) : snap;
      const current = shift(
        target,
        getAnchorShift(delta * (progress - 1), true)
      );
      return { current, target, touch };
    });

    const resetOffset = useCallback(() => {
      'worklet';
      const ctx = context.value;
      clearAnimatedTimeout(ctx.resetTimeoutId);
      ctx.phase = GridLayoutPhase.RESIZING;
      additionalCrossOffset.value = null;
    }, [additionalCrossOffset, context]);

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
        if (
          additionalCrossOffset.value === null ||
          ctx.phase === GridLayoutPhase.RESETTING
        ) {
          return;
        }
        if (!dropped) {
          if (!measureItems) return;
          // Let onDragEnd update the content before measuring it.
          ctx.resetTimeoutId = setAnimatedTimeout(() => {
            if (
              additionalCrossOffset.value !== null &&
              activeAnimationProgress.value > 0
            ) {
              measureItems();
            }
          });
          return;
        }

        // If all items now fit, no size change will trigger a layout reset.
        ctx.resetTimeoutId = setAnimatedTimeout(() => {
          if (ctx.phase === GridLayoutPhase.RESETTING) return;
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

    const adaptLayoutProps = useCallback(
      (
        props: GridLayoutProps,
        prevProps: GridLayoutProps | null
      ): GridLayoutProps => {
        'worklet';
        const ctx = context.value;
        if (ctx.phase === GridLayoutPhase.RESIZING) {
          ctx.phase = GridLayoutPhase.NORMAL;
        }

        const offset = additionalCrossOffset.value;
        const released = activeItemKey.value === null;
        if (released && offset === null) return props;
        if (!collapseOnPickup && !hasDragged.value) return props;

        const itemKey = activeItemKey.value ?? prevActiveItemKey.value;
        if (ctx.phase === GridLayoutPhase.RESETTING || itemKey === null) {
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
          return { ...props, startCrossOffset: offset };
        }

        const resetting =
          released && offset !== null && previousCrossSizes !== null;
        if (resetting && (!scrollableRef || !hasDragged.value)) {
          resetOffset();
          return props;
        }

        const oldOffset =
          itemLayoutPositions.value[itemKey]?.[isVertical ? 'y' : 'x'] ?? 0;
        const itemCrossOffset = calculateItemCrossOffset({
          crossGap: gaps.cross,
          crossItemSizes,
          indexToKey,
          itemKey,
          numGroups
        });
        if (itemCrossOffset === null) {
          resetOffset();
          return props;
        }
        const itemCrossSize = resolveDimension(crossItemSizes, itemKey);

        if (resetting) {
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
          ctx.phase = GridLayoutPhase.RESETTING;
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
          const size = itemCrossSize ?? active[dimension];
          if (size !== active[dimension]) {
            activeItemDimensions.value = { ...active, [dimension]: size };
          }
          const previousSize = resolveDimension(previousCrossSizes, itemKey);
          if (previousSize !== null) {
            anchorShift = getAnchorShift(
              previousSize - size,
              enableActiveItemSnap.value
            );
          }
        }

        const startCrossOffset = Math.max(
          0,
          oldOffset - itemCrossOffset + anchorShift
        );

        if (offset === null) ctx.phase = GridLayoutPhase.RESIZING;
        additionalCrossOffset.value = startCrossOffset;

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
        collapseOnPickup,
        dimension,
        enableActiveItemSnap,
        resetOffset,
        getAnchorShift,
        hasDragged,
        itemLayoutPositions,
        prevActiveItemKey,
        scrollPadding,
        scrollOffset,
        context,
        scrollableRef
      ]
    );

    return {
      children: <CommonValues value={itemValues}>{children}</CommonValues>,
      value: {
        adaptLayoutProps,
        additionalCrossOffset,
        containerId,
        dragOffsets,
        isDragBlocked,
        layoutRequestId,
        setDragAnchor
      }
    };
  },
  AutoOffsetAdjustmentContext
);

export { CollapsibleItemsProvider };
