import { type PropsWithChildren, useCallback, useMemo } from 'react';
import {
  type AnimatableValue,
  clamp,
  measure,
  type SharedValue,
  useAnimatedReaction,
  useDerivedValue,
  withTiming
} from 'react-native-reanimated';

import CollapsibleItem from '../../components/grid/CollapsibleItem';
import {
  clearAnimatedTimeout,
  setAnimatedTimeout,
  useMutableValue
} from '../../integrations/reanimated';
import type {
  CommonValuesContextType,
  Dimensions,
  GridCollapseSettings,
  GridLayoutProps,
  ItemSizes,
  Vector
} from '../../types';
import { GridLayoutPhase } from '../../types';
import {
  calculateSnapOffset,
  error,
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
  DragOffsetContext,
  type DragOffsetContextType,
  useDragOffsetContext
} from '../shared/DragOffsetContext';
import { createProvider } from '../utils';
import { calculateItemCrossOffset } from './GridLayoutProvider/utils';
import useCollapseMeasurements from './hooks/useCollapseMeasurements';

const CommonValues = getContextProvider(CommonValuesContext);

function limitSizes(sizes: ItemSizes, limit: number): ItemSizes {
  'worklet';
  if (sizes === null) return null;
  if (typeof sizes === 'number') return Math.min(sizes, limit);

  let capped: Record<string, number> | undefined;
  for (const key in sizes) {
    if (sizes[key]! > limit) {
      capped ??= { ...sizes };
      capped[key] = limit;
    }
  }
  return capped ?? sizes;
}

type StateContextType = {
  phase: GridLayoutPhase;
  dropSizes?: ItemSizes;
  anchor?: { length: number; offset: Vector; ratio: number };
  resetTimeoutId: number;
  droppedItem: null | { offset: number; size: number };
};

type CollapsibleItemsProviderProps = PropsWithChildren<
  Required<GridCollapseSettings> & { isVertical: boolean }
>;

type CollapsibleItemsContextType = DragOffsetContextType & {
  adaptLayoutProps?: (
    props: GridLayoutProps,
    prevProps: GridLayoutProps | null
  ) => GridLayoutProps;
  additionalCrossOffset?: SharedValue<null | number>;
  isLayoutPending?: () => boolean;
  layoutRequestId?: SharedValue<number>;
};

export function useCollapsibleItemsContext(
  containerId: number
): CollapsibleItemsContextType | null {
  return useDragOffsetContext(containerId);
}

const { CollapsibleItemsProvider } = createProvider('CollapsibleItems', {
  guarded: false
})<CollapsibleItemsProviderProps, CollapsibleItemsContextType>(
  ({
    autoAdjustOffsetScrollPadding: padding,
    children,
    collapseAnimationDuration: duration,
    collapseOnPickup,
    collapseSize,
    isVertical: vertical
  }) => {
    if (!Number.isFinite(collapseSize) || collapseSize <= 0) {
      throw error('collapseSize must be a positive number');
    }

    if (!Number.isFinite(duration) || duration < 0) {
      throw error('collapseAnimationDuration must be a non-negative number');
    }

    const common = useCommonValuesContext();
    const {
      activeAnimationProgress,
      activeItemBroughtToFront: hasDragged,
      activeItemDimensions,
      activeItemDropped,
      activeItemKey,
      containerId,
      containerRef,
      customHandle,
      enableActiveItemSnap,
      itemLayoutPositions,
      prevActiveItemKey,
      snapOffsetX,
      snapOffsetY
    } = common;
    const { scrollableRef, scrollBy, scrollOffset } =
      useAutoScrollContext() ?? {};

    const { activeHandleMeasurements, activeHandleOffset } =
      useCustomHandleContext() ?? {};

    const additionalCrossOffset = useMutableValue<null | number>(null);
    const layoutRequestId = useMutableValue(0);

    const scrollPadding = useMemo(
      () => (padding === null ? null : toPair(padding)),
      [padding]
    );

    const context = useMutableValue<StateContextType>({
      droppedItem: null,
      phase: GridLayoutPhase.NORMAL,
      resetTimeoutId: -1
    });

    const dimension = vertical ? 'height' : 'width';
    const axis = vertical ? 'y' : 'x';
    const snapOffset = vertical ? snapOffsetY : snapOffsetX;
    const sizeKey = vertical ? 'itemHeights' : 'itemWidths';
    const expandedSizes = common[sizeKey];
    const { getItemRef, measureItems, wrapContent } =
      useCollapseMeasurements(dimension);

    // With pickup enabled, the first move must not invalidate the layout.
    const waitForDrag = collapseOnPickup ? undefined : hasDragged;
    const layoutSizes = useDerivedValue(() => {
      const sizes = expandedSizes.value;
      if (activeItemDropped.value || waitForDrag?.value === false) return sizes;
      return context.value.dropSizes ?? limitSizes(sizes, collapseSize);
    });

    const resize = useCallback(
      <T extends AnimatableValue>(target: T) => {
        'worklet';
        return duration === 0 ? target : withTiming(target, { duration });
      },
      [duration]
    );

    const isLayoutPending = useCallback(() => {
      'worklet';
      return (
        additionalCrossOffset.value === null &&
        layoutSizes.value !== expandedSizes.value
      );
    }, [additionalCrossOffset, expandedSizes, layoutSizes]);

    // Zero is a valid offset. Only null means the grid has finished resetting.
    const isDragBlocked = useCallback(() => {
      'worklet';
      return additionalCrossOffset.value !== null;
    }, [additionalCrossOffset]);

    const resizeProgress = useDerivedValue<number>(() =>
      resize(additionalCrossOffset.value === null ? 0 : 1)
    );

    const collapsedSizes = useDerivedValue(() =>
      resizeProgress.value > 0
        ? (context.value.dropSizes ?? layoutSizes.value)
        : null
    );

    const setDragAnchor = useCallback(
      (size: Dimensions, offset: Vector, handleRatio = 0) => {
        'worklet';
        context.value.dropSizes = undefined;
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
      (delta: number) => {
        'worklet';
        if (!delta) return 0;
        if (!enableActiveItemSnap.value || customHandle) {
          return delta * (context.value.anchor?.ratio ?? 0);
        }
        const offset = snapOffset.value;
        return typeof offset === 'number'
          ? 0
          : getOffsetDistance(offset, delta);
      },
      [context, customHandle, enableActiveItemSnap, snapOffset]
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
      const current = shift(target, getAnchorShift(delta * (progress - 1)));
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
          // Keep the original slots while measuring the expansion targets.
          ctx.dropSizes = layoutSizes.value;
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

    const keepDroppedItemInView = useCallback(() => {
      'worklet';
      const item = context.value.droppedItem;
      context.value.droppedItem = null;
      if (!item || !scrollBy || !scrollableRef || !scrollPadding) return;

      const container = measure(containerRef);
      const viewport = measure(scrollableRef);
      if (!container || !viewport) return;

      const page = vertical ? 'pageY' : 'pageX';
      const start = item.offset + container[page] - viewport[page];
      const min = scrollPadding[0];
      const max = viewport[dimension] - item.size - scrollPadding[1];
      // Center the item if it cannot fit between the padded edges.
      const target = min > max ? (min + max) / 2 : clamp(start, min, max);
      scrollBy(start - target, true);
    }, [
      containerRef,
      context,
      dimension,
      scrollableRef,
      scrollBy,
      scrollPadding,
      vertical
    ]);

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
          if (ctx.droppedItem) setAnimatedTimeout(keepDroppedItemInView);
          resetOffset();
          return props;
        }

        const { gaps, indexToKey, numGroups } = props;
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

        const oldOffset = itemLayoutPositions.value[itemKey]?.[axis] ?? 0;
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
          if (scrollPadding && itemCrossSize !== null) {
            ctx.droppedItem = { offset: itemCrossOffset, size: itemCrossSize };
          }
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
            anchorShift = getAnchorShift(previousSize - size);
          }
        }

        const startCrossOffset = Math.max(
          0,
          oldOffset - itemCrossOffset + anchorShift
        );

        if (offset === null) ctx.phase = GridLayoutPhase.RESIZING;
        additionalCrossOffset.value = startCrossOffset;

        return { ...props, startCrossOffset };
      },
      [
        activeItemDimensions,
        activeItemDropped,
        activeItemKey,
        additionalCrossOffset,
        axis,
        collapseOnPickup,
        dimension,
        keepDroppedItemInView,
        resetOffset,
        getAnchorShift,
        hasDragged,
        itemLayoutPositions,
        prevActiveItemKey,
        scrollPadding,
        scrollOffset,
        sizeKey,
        context,
        scrollableRef
      ]
    );

    const itemValues = useMemo<CommonValuesContextType>(
      () => ({
        ...common,
        renderItemContent: props => (
          <CollapsibleItem
            {...props}
            collapsedSizes={collapsedSizes}
            dimension={dimension}
            expandedSizes={expandedSizes}
            getItemRef={getItemRef}
            progress={resizeProgress}>
            {props.onLayout && wrapContent
              ? wrapContent(props.itemKey, props.children)
              : props.children}
          </CollapsibleItem>
        ),
        [sizeKey]: layoutSizes,
        withResizeTiming(target) {
          'worklet';
          return context.value.phase === GridLayoutPhase.RESIZING
            ? resize(target)
            : withTiming(target);
        }
      }),
      [
        common,
        context,
        dimension,
        getItemRef,
        layoutSizes,
        resizeProgress,
        resize,
        expandedSizes,
        collapsedSizes,
        wrapContent,
        sizeKey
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
        isLayoutPending,
        layoutRequestId,
        setDragAnchor
      }
    };
  },
  DragOffsetContext
);

export { CollapsibleItemsProvider };
