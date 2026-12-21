import { type PropsWithChildren, useCallback, useMemo } from 'react';
import {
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
  useCommonValuesContext
} from '../shared';
import {
  DragOffsetContext,
  type DragOffsetContextType,
  useDragOffsetContext
} from '../shared/DragOffsetContext';
import { createProvider } from '../utils';
import { calculateItemCrossOffset } from './GridLayoutProvider/utils';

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
  resetting: boolean;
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
    collapseSize,
    isVertical: vertical
  }) => {
    if (!Number.isFinite(collapseSize) || collapseSize <= 0) {
      throw error('collapseSize must be a positive number');
    }

    const common = useCommonValuesContext();
    const {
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

    const additionalCrossOffset = useMutableValue<null | number>(null);
    const layoutRequestId = useMutableValue(0);

    const scrollPadding = useMemo(
      () => (padding === null ? null : toPair(padding)),
      [padding]
    );

    const context = useMutableValue<StateContextType>({
      droppedItem: null,
      resetTimeoutId: -1,
      resetting: false
    });

    const dimension = vertical ? 'height' : 'width';
    const axis = vertical ? 'y' : 'x';
    const snapOffset = vertical ? snapOffsetY : snapOffsetX;
    const sizeKey = vertical ? 'itemHeights' : 'itemWidths';
    const expandedSizes = common[sizeKey];

    // Measurements stay natural. Sorting only sees the target sizes.
    const layoutSizes = useDerivedValue(() => {
      const sizes = expandedSizes.value;
      return hasDragged.value && !activeItemDropped.value
        ? limitSizes(sizes, collapseSize)
        : sizes;
    });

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
      withTiming(additionalCrossOffset.value === null ? 0 : 1)
    );

    const frozenSizes = useDerivedValue(() =>
      resizeProgress.value > 0 ? expandedSizes.value : null
    );

    const setDragAnchor = useCallback(
      (size: Dimensions, offset: Vector) => {
        'worklet';
        if (customHandle) return;
        const length = size[dimension];
        context.value.anchor = {
          length,
          offset,
          ratio: length ? offset[axis] / length : 0
        };
      },
      [axis, context, customHandle, dimension]
    );

    const getAnchorShift = useCallback(
      (delta: number) => {
        'worklet';
        if (!delta || customHandle) return 0;
        if (!enableActiveItemSnap.value) {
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

      const target = calculateSnapOffset(
        snapOffsetX.value,
        snapOffsetY.value,
        size
      );
      const current = shift(target, getAnchorShift(delta * (progress - 1)));
      return { current, target, touch };
    });

    const resetOffset = useCallback(() => {
      'worklet';
      const ctx = context.value;
      clearAnimatedTimeout(ctx.resetTimeoutId);
      ctx.resetting = false;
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
        if (!dropped || additionalCrossOffset.value === null || ctx.resetting) {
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
        const offset = additionalCrossOffset.value;
        const released = activeItemKey.value === null;
        if (!hasDragged.value || (released && offset === null)) return props;

        const itemKey = activeItemKey.value ?? prevActiveItemKey.value;
        if (ctx.resetting || itemKey === null) {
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
        if (resetting && !scrollableRef) {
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

        additionalCrossOffset.value = startCrossOffset;

        return { ...props, startCrossOffset };
      },
      [
        activeItemDimensions,
        activeItemDropped,
        activeItemKey,
        additionalCrossOffset,
        axis,
        dimension,
        getAnchorShift,
        keepDroppedItemInView,
        resetOffset,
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
            collapseSize={collapseSize}
            dimension={dimension}
            expandedSizes={frozenSizes}
            progress={resizeProgress}
          />
        ),
        [sizeKey]: layoutSizes
      }),
      [
        common,
        dimension,
        layoutSizes,
        resizeProgress,
        frozenSizes,
        collapseSize,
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
