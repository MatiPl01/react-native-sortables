import { type PropsWithChildren, useCallback, useMemo } from 'react';
import {
  clamp,
  measure,
  useAnimatedReaction,
  useDerivedValue
} from 'react-native-reanimated';

import CollapsibleItem from '../../components/grid/CollapsibleItem';
import { IS_WEB } from '../../constants';
import {
  clearAnimatedTimeout,
  setAnimatedTimeout,
  useAnimatableValue,
  useMutableValue,
  withResizeTiming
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
  useCommonValuesContext,
  useCustomHandleContext
} from '../shared';
import {
  DragLayoutContext,
  type DragLayoutContextType
} from '../shared/DragLayoutContext';
import { createProvider } from '../utils';
import {
  GridLayoutProvider,
  type GridLayoutSettings
} from './GridLayoutProvider';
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

enum LayoutPhase {
  NORMAL,
  RESIZING,
  RESETTING
}

type StateContextType = {
  phase: LayoutPhase;
  dropSizes?: ItemSizes;
  anchor?: { length: number; offset: Vector; ratio: number };
  resetTimeoutId: number;
  droppedItem: null | { offset: number; size: number };
};

type CollapsibleGridLayoutProviderProps = PropsWithChildren<
  GridLayoutSettings & Required<GridCollapseSettings>
>;

const { CollapsibleGridLayoutProvider } = createProvider(
  'CollapsibleGridLayout',
  {
    guarded: false
  }
)<CollapsibleGridLayoutProviderProps, DragLayoutContextType>(
  ({
    autoAdjustOffsetScrollPadding: padding,
    children,
    collapseAnimationDuration,
    collapseOnPickup,
    collapseSize,
    ...layout
  }) => {
    if (!Number.isFinite(collapseSize) || collapseSize <= 0) {
      throw error('collapseSize must be a positive number');
    }

    if (
      !Number.isFinite(collapseAnimationDuration) ||
      collapseAnimationDuration < 0
    ) {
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

    const resizeProgress = useMutableValue(0);
    const duration = useAnimatableValue(collapseAnimationDuration);
    const additionalCrossOffset = useMutableValue<null | number>(null);
    const layoutRequestId = useMutableValue(0);

    const scrollPadding = useMemo(
      () => (padding === null ? null : toPair(padding)),
      [padding]
    );

    const context = useMutableValue<StateContextType>({
      droppedItem: null,
      phase: LayoutPhase.NORMAL,
      resetTimeoutId: -1
    });

    const vertical = layout.isVertical;
    const dimension = vertical ? 'height' : 'width';
    const axis = vertical ? 'y' : 'x';
    const snapOffset = vertical ? snapOffsetY : snapOffsetX;
    const sizeKey = vertical ? 'itemHeights' : 'itemWidths';
    const expandedSizes = common[sizeKey];
    const measurements = useCollapseMeasurements(dimension);
    const { measureItems } = measurements;

    // With pickup enabled, the first move must not invalidate the layout.
    const waitForDrag = collapseOnPickup ? undefined : hasDragged;
    const layoutSizes = useDerivedValue(() => {
      const sizes = expandedSizes.value;
      if (activeItemDropped.value || waitForDrag?.value === false) return sizes;
      return context.value.dropSizes ?? limitSizes(sizes, collapseSize);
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

    const getResizeDuration = useCallback(() => {
      'worklet';
      return context.value.phase === LayoutPhase.RESIZING
        ? duration.value
        : undefined;
    }, [context, duration]);

    const startResize = useCallback(
      (target: 0 | 1) => {
        'worklet';
        context.value.phase = LayoutPhase.RESIZING;
        const milliseconds = duration.value;
        // On native, instant sizes need one more frame to land with the new positions.
        const schedule =
          !IS_WEB && milliseconds === 0
            ? setAnimatedTimeout
            : requestAnimationFrame;
        schedule(() => {
          resizeProgress.value = withResizeTiming(target, milliseconds);
        });
      },
      [context, duration, resizeProgress]
    );

    const collapsedSizes = useDerivedValue(() =>
      resizeProgress.value > 0
        ? (context.value.dropSizes ?? layoutSizes.value)
        : null
    );

    const setDragAnchor = useCallback(
      (size: Dimensions, offset: Vector) => {
        'worklet';
        context.value.dropSizes = undefined;
        const length = size[dimension];
        const touchRatio = length ? offset[axis] / length : 0;
        context.value.anchor = {
          length,
          offset,
          ratio: customHandle
            ? (activeHandleMeasurements?.value?.resizeRatio ?? 0)
            : touchRatio
        };
      },
      [activeHandleMeasurements, axis, context, customHandle, dimension]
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
      startResize(0);
      additionalCrossOffset.value = null;
    }, [additionalCrossOffset, context, startResize]);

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
          ctx.phase === LayoutPhase.RESETTING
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
          if (ctx.phase === LayoutPhase.RESETTING) return;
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
        // The next layout may be a reorder while the cards are still resizing.
        if (ctx.phase === LayoutPhase.RESIZING) ctx.phase = LayoutPhase.NORMAL;

        const offset = additionalCrossOffset.value;
        const released = activeItemKey.value === null;
        if (released && offset === null) return props;
        if (waitForDrag?.value === false) return props;

        const itemKey = activeItemKey.value ?? prevActiveItemKey.value;
        if (ctx.phase === LayoutPhase.RESETTING || itemKey === null) {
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
          ctx.phase = LayoutPhase.RESETTING;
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

        if (offset === null) startResize(1);
        additionalCrossOffset.value = startCrossOffset;

        return { ...props, startCrossOffset };
      },
      [
        activeItemDimensions,
        activeItemDropped,
        activeItemKey,
        additionalCrossOffset,
        axis,
        context,
        dimension,
        getAnchorShift,
        keepDroppedItemInView,
        resetOffset,
        startResize,
        hasDragged,
        itemLayoutPositions,
        prevActiveItemKey,
        scrollPadding,
        scrollOffset,
        sizeKey,
        scrollableRef,
        waitForDrag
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
            measurements={measurements}
            progress={resizeProgress}
          />
        ),
        [sizeKey]: layoutSizes
      }),
      [
        collapsedSizes,
        common,
        dimension,
        expandedSizes,
        layoutSizes,
        measurements,
        resizeProgress,
        sizeKey
      ]
    );

    return {
      children: (
        <CommonValues value={itemValues}>
          <GridLayoutProvider
            {...layout}
            adaptLayoutProps={adaptLayoutProps}
            additionalCrossOffset={additionalCrossOffset}
            isLayoutPending={isLayoutPending}
            layoutRequestId={layoutRequestId}>
            {children}
          </GridLayoutProvider>
        </CommonValues>
      ),
      value: {
        containerId,
        dragOffsets,
        getResizeDuration,
        isDragBlocked,
        setDragAnchor
      }
    };
  },
  DragLayoutContext
);

export { CollapsibleGridLayoutProvider };
