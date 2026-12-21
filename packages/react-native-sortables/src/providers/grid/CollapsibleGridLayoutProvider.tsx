import { type PropsWithChildren, useCallback, useMemo } from 'react';
import {
  clamp,
  measure,
  useAnimatedReaction,
  useDerivedValue,
  withTiming
} from 'react-native-reanimated';

import CollapsibleItem from '../../components/grid/CollapsibleItem';
import { IS_WEB } from '../../constants';
import {
  clearAnimatedTimeout,
  setAnimatedTimeout,
  useMutableValue
} from '../../integrations/reanimated';
import type {
  CommonValuesContextType,
  CustomHandleContextType,
  Dimensions,
  GridCollapseSettings,
  GridLayoutProps,
  ItemSizes,
  Offset,
  Vector
} from '../../types';
import {
  calculateSnapOffset,
  error,
  getContextProvider,
  getOffsetDistance,
  type OnHandleMeasured,
  resolveDimension,
  toPair
} from '../../utils';
import {
  CommonValuesContext,
  CustomHandleContext,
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

const CommonValuesContextProvider = getContextProvider(CommonValuesContext);
const CustomHandleContextProvider = getContextProvider(CustomHandleContext);

function snapDistanceChange(offset: Offset, delta: number) {
  'worklet';
  return typeof offset === 'number' ? 0 : getOffsetDistance(offset, delta);
}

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
  phase: 'idle' | 'resetting' | 'resizing';
  dropSizes?: ItemSizes;
  anchor?: {
    length: number;
    offset: Vector;
    ratio: number;
    snapRatio?: number;
  };
  pendingHandle?: { length: number; offset: Vector; delta: number };
  handleRequestId: number;
  measureTimeoutId: number;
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
    collapseAnimationDuration: duration,
    collapseOnPickup,
    collapseSize,
    ...layout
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

    const handles = useCustomHandleContext();
    const { activeHandleMeasurements, activeHandleOffset } = handles ?? {};

    const resizeProgress = useMutableValue(0);
    const timing = useDerivedValue(() => ({ duration }));
    const additionalCrossOffset = useMutableValue<null | number>(null);
    const layoutRequestId = useMutableValue(0);

    const scrollPadding = useMemo(
      () => (padding === null ? null : toPair(padding)),
      [padding]
    );

    const context = useMutableValue<StateContextType>({
      droppedItem: null,
      handleRequestId: 0,
      measureTimeoutId: -1,
      phase: 'idle'
    });

    const vertical = layout.isVertical;
    const dimension = vertical ? 'height' : 'width';
    const axis = vertical ? 'y' : 'x';
    const snapOffset = vertical ? snapOffsetY : snapOffsetX;
    const sizeKey = vertical ? 'itemHeights' : 'itemWidths';
    const expandedSizes = common[sizeKey];

    const onHandleMeasured = useCallback<OnHandleMeasured>(
      (id, grip) => {
        'worklet';
        const ctx = context.value;
        const pending = ctx.pendingHandle;
        if (!pending || ctx.handleRequestId !== id) return;

        const { delta, length, offset } = pending;
        const start = activeHandleOffset?.value?.[axis];
        const handleLength = activeHandleMeasurements?.value?.[dimension];
        const next = { ...ctx, pendingHandle: undefined };
        if (grip && handleLength && start !== undefined) {
          const move = grip.offset - start;
          const resize = grip.length - handleLength;
          if (move || resize) {
            const touchRatio = (offset[axis] - start) / handleLength;
            next.anchor = {
              length,
              offset,
              ratio: (move + touchRatio * resize) / delta,
              snapRatio:
                (move + snapDistanceChange(snapOffset.value, resize)) / delta
            };
          }
        }
        context.value = next;
      },
      [
        activeHandleMeasurements,
        activeHandleOffset,
        axis,
        context,
        dimension,
        snapOffset
      ]
    );

    const measurements = useCollapseMeasurements(onHandleMeasured);
    const { cells, measureItems } = measurements;

    const handleValues = useMemo<CustomHandleContextType | null>(() => {
      if (!customHandle || !handles || !measureItems) return null;

      // Measure at the two endpoints instead of following every layout event.
      return {
        ...handles,
        onHandleLayout: undefined,
        registerHandle(key, ref, fixed) {
          const unregister = handles.registerHandle(key, ref, fixed);
          const cell = cells.get(key);
          if (!cell || fixed) return unregister;
          cell.handle = ref;
          return () => {
            cell.handle = undefined;
            unregister();
          };
        }
      };
    }, [cells, customHandle, handles, measureItems]);

    // With pickup enabled, the first move must not invalidate the layout.
    const waitForDrag = collapseOnPickup ? undefined : hasDragged;
    const layoutSizes = useDerivedValue(() => {
      const sizes = expandedSizes.value;
      if (
        activeItemDropped.value ||
        waitForDrag?.value === false ||
        context.value.pendingHandle
      ) {
        return sizes;
      }
      return context.value.dropSizes ?? limitSizes(sizes, collapseSize);
    });

    // A zero offset still means the grid is collapsed.
    const isCollapsed = useCallback(() => {
      'worklet';
      return additionalCrossOffset.value !== null;
    }, [additionalCrossOffset]);

    const isLayoutPending = useCallback(() => {
      'worklet';
      return (
        !!context.value.pendingHandle ||
        (!isCollapsed() && layoutSizes.value !== expandedSizes.value)
      );
    }, [context, expandedSizes, isCollapsed, layoutSizes]);

    const getLayoutTiming = useCallback(() => {
      'worklet';
      return context.value.phase === 'resizing' ? timing.value : undefined;
    }, [context, timing]);

    const setOffset = useCallback(
      (offset: null | number) => {
        'worklet';
        const wasCollapsed = isCollapsed();
        const collapsed = offset !== null;
        additionalCrossOffset.value = offset;
        if (collapsed === wasCollapsed) return;

        const ctx = context.value;
        if (!collapsed) clearAnimatedTimeout(ctx.measureTimeoutId);
        ctx.phase = 'resizing';
        const config = timing.value;
        // On native, instant sizes need one more frame to land with the new positions.
        const schedule =
          !IS_WEB && config.duration === 0
            ? setAnimatedTimeout
            : requestAnimationFrame;
        schedule(() => {
          resizeProgress.value = withTiming(collapsed ? 1 : 0, config);
        });
      },
      [additionalCrossOffset, context, isCollapsed, resizeProgress, timing]
    );

    const collapsedSizes = useDerivedValue(() =>
      resizeProgress.value > 0
        ? (context.value.dropSizes ?? layoutSizes.value)
        : null
    );

    const setDragAnchor = useCallback(
      (size: Dimensions, offset: Vector) => {
        'worklet';
        const ctx = context.value;
        ctx.dropSizes = undefined;
        const length = size[dimension];
        if (!customHandle) {
          ctx.anchor = {
            length,
            offset,
            ratio: length ? offset[axis] / length : 0
          };
          return;
        }

        if (!measureItems || length <= collapseSize) return;
        const key = activeItemKey.value;
        if (key === null || !activeHandleMeasurements?.value) return;
        ctx.pendingHandle = { delta: collapseSize - length, length, offset };
        measureItems({
          dimension,
          id: ++ctx.handleRequestId,
          key,
          limit: collapseSize
        });
      },
      [
        activeHandleMeasurements,
        activeItemKey,
        axis,
        collapseSize,
        context,
        customHandle,
        dimension,
        measureItems
      ]
    );

    const getAnchorShift = useCallback(
      (delta: number) => {
        'worklet';
        if (!delta) return 0;
        if (!enableActiveItemSnap.value) {
          return delta * (context.value.anchor?.ratio ?? 0);
        }
        if (customHandle) return delta * (context.value.anchor?.snapRatio ?? 0);
        return snapDistanceChange(snapOffset.value, delta);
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
      const snapShift = getAnchorShift(delta);
      const target = customHandle ? shift(snap, snapShift) : snap;
      const current = shift(target, snapShift * (progress - 1));
      return { current, target, touch };
    });

    useAnimatedReaction(
      () => ({
        dropped: activeItemDropped.value,
        isActive: activeItemKey.value !== null
      }),
      ({ dropped, isActive }) => {
        const ctx = context.value;
        clearAnimatedTimeout(ctx.measureTimeoutId);
        if (isActive) return;

        ctx.anchor = undefined;
        ctx.pendingHandle = undefined;
        if (!isCollapsed() || ctx.phase === 'resetting') return;

        if (!dropped) {
          // Keep the collapsed positions while onDragEnd updates the content.
          ctx.dropSizes = layoutSizes.value;
          if (!measureItems) return;

          ctx.measureTimeoutId = setAnimatedTimeout(() => {
            if (activeAnimationProgress.value > 0) measureItems();
          });
        } else if (ctx.dropSizes === expandedSizes.value) {
          // If all cards already fit, no size change will reset the offset.
          setOffset(null);
          layoutRequestId.value++;
        }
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
        if (ctx.phase === 'resizing') ctx.phase = 'idle';

        const offset = additionalCrossOffset.value;
        const released = activeItemKey.value === null;
        if (released && offset === null) return props;
        if (waitForDrag?.value === false) return props;

        const itemKey = activeItemKey.value ?? prevActiveItemKey.value;
        if (ctx.phase === 'resetting' || itemKey === null) {
          // Wait for the scroll adjustment before checking the visible bounds.
          if (ctx.droppedItem) setAnimatedTimeout(keepDroppedItemInView);
          setOffset(null);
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
          setOffset(null);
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
          setOffset(null);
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
          ctx.phase = 'resetting';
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
        setOffset(startCrossOffset);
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
        hasDragged,
        itemLayoutPositions,
        keepDroppedItemInView,
        prevActiveItemKey,
        scrollPadding,
        scrollOffset,
        scrollableRef,
        setOffset,
        sizeKey,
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
        <CommonValuesContextProvider value={itemValues}>
          <GridLayoutProvider
            {...layout}
            adaptLayoutProps={adaptLayoutProps}
            additionalCrossOffset={additionalCrossOffset}
            isLayoutPending={isLayoutPending}
            layoutRequestId={layoutRequestId}>
            {handleValues ? (
              <CustomHandleContextProvider value={handleValues}>
                {children}
              </CustomHandleContextProvider>
            ) : (
              children
            )}
          </GridLayoutProvider>
        </CommonValuesContextProvider>
      ),
      value: {
        containerId,
        dragOffsets,
        getLayoutTiming,
        isDragBlocked: isCollapsed,
        setDragAnchor
      }
    };
  },
  DragLayoutContext
);

export { CollapsibleGridLayoutProvider };
