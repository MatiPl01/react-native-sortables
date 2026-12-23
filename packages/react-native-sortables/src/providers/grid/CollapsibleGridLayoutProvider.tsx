import { type PropsWithChildren, useCallback, useMemo } from 'react';
import {
  clamp,
  measure,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue,
  withTiming
} from 'react-native-reanimated';

import CollapsibleItem from '../../components/grid/CollapsibleItem';
import { IS_ANDROID, IS_WEB } from '../../constants';
import {
  clearAnimatedTimeout,
  setAnimatedTimeout,
  useMutableValue
} from '../../integrations/reanimated';
import type {
  CommonValuesContextType,
  GridCollapseSettings,
  GridLayoutProps,
  ItemSizes
} from '../../types';
import {
  error,
  getContextProvider,
  resolveDimension,
  toPair
} from '../../utils';
import {
  CommonValuesContext,
  CustomHandleContext,
  useAutoScrollContext,
  useCommonValuesContext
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
import useCollapseAnchor, {
  type CollapseAnchorState
} from './hooks/useCollapseAnchor';

const CommonValuesContextProvider = getContextProvider(CommonValuesContext);
const CustomHandleContextProvider = getContextProvider(CustomHandleContext);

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

type StateContextType = CollapseAnchorState & {
  phase: 'idle' | 'resetting' | 'resizing';
  measureTimeoutId: number;
  expansionScroll?: {
    key: string;
    origin: number;
    correction: number;
    progress: number;
  };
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
      itemCurrentPositions,
      itemLayoutPositions,
      prevActiveItemKey
    } = common;
    const { scrollableRef, scrollBy, scrollOffset } =
      useAutoScrollContext() ?? {};

    const resizeProgress = useMutableValue(0);
    const scrollShift = useMutableValue(0);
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
    const sizeKey = vertical ? 'itemHeights' : 'itemWidths';
    const expandedSizes = common[sizeKey];

    const anchor = useCollapseAnchor(
      common,
      context,
      dimension,
      collapseSize,
      resizeProgress
    );
    const { getAnchorShift, handleValues, measurements } = anchor;
    const { measureItems } = measurements;

    // With pickup enabled, the first move must not invalidate the layout.
    const waitForDrag = collapseOnPickup ? undefined : hasDragged;
    const layoutSizes = useDerivedValue(() => {
      const sizes = expandedSizes.value;
      if (
        activeItemDropped.value ||
        waitForDrag?.value === false ||
        context.value.anchor?.pending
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
        context.value.anchor?.pending === true ||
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

    useAnimatedReaction(
      () => ({
        dropped: activeItemDropped.value,
        isActive: activeItemKey.value !== null
      }),
      ({ dropped, isActive }) => {
        const ctx = context.value;
        clearAnimatedTimeout(ctx.measureTimeoutId);
        if (isActive) {
          ctx.expansionScroll = undefined;
          scrollShift.value = 0;
          return;
        }

        ctx.anchor = undefined;
        if (!isCollapsed() || ctx.phase === 'resetting') return;

        if (!dropped) {
          // Keep the collapsed positions while onDragEnd updates the content.
          ctx.dropSizes = layoutSizes.value;
          // Fabric on Android can paint the unconstrained measurement pass.
          // Let the natural layout report any new sizes after expansion instead.
          if (IS_ANDROID || !measureItems) return;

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

    const getScrollCorrection = useCallback(
      (offset: number, size: number) => {
        'worklet';
        if (!scrollableRef || !scrollPadding) return 0;
        const container = measure(containerRef);
        const viewport = measure(scrollableRef);
        if (!container || !viewport) return 0;

        const page = vertical ? 'pageY' : 'pageX';
        const start = offset + container[page] - viewport[page];
        const min = scrollPadding[0];
        const max = viewport[dimension] - size - scrollPadding[1];
        // Center the item if it cannot fit between the padded edges.
        const target = min > max ? (min + max) / 2 : clamp(start, min, max);
        return start - target;
      },
      [containerRef, dimension, scrollableRef, scrollPadding, vertical]
    );

    const keepDroppedItemInView = useCallback(() => {
      'worklet';
      const item = context.value.droppedItem;
      context.value.droppedItem = null;
      if (item) scrollBy?.(getScrollCorrection(item.offset, item.size), true);
    }, [context, getScrollCorrection, scrollBy]);

    const androidOffset = IS_ANDROID ? scrollOffset : undefined;

    // Let Android scroll once at its own speed. Translate the grid by the
    // difference to keep the card anchored while the rows expand.
    useAnimatedReaction(
      () => {
        if (!androidOffset || !context.value.expansionScroll) return null;
        return { offset: androidOffset.value, progress: resizeProgress.value };
      },
      frame => {
        const scroll = context.value.expansionScroll;
        if (!frame || !scroll) return;

        const { correction, key, origin } = scroll;
        const { offset, progress } = frame;
        const position = progress
          ? itemCurrentPositions.value[key]?.value
          : itemLayoutPositions.value[key];
        if (!position) {
          scrollShift.value = 0;
          context.value.expansionScroll = undefined;
          return;
        }

        const target = origin - correction * (1 - progress / scroll.progress);
        const shift = target - (position[axis] - offset);
        scrollShift.value = shift;
        if (progress) return;

        // A short resize can finish first. Release the translation when the
        // scroll reaches its target or stops at the edge of the viewport.
        const finish = () => {
          if (
            context.value.expansionScroll === scroll &&
            scrollShift.value === shift
          ) {
            context.value.expansionScroll = undefined;
            scrollShift.value = 0;
          }
        };
        if (Math.abs(shift) < 1) finish();
        else setAnimatedTimeout(finish);
      }
    );

    const scrollStyle = useAnimatedStyle(() => ({
      transform: [
        vertical
          ? { translateY: scrollShift.value }
          : { translateX: scrollShift.value }
      ]
    }));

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
          const correction =
            IS_ANDROID && itemCrossSize !== null
              ? getScrollCorrection(oldOffset, itemCrossSize)
              : 0;
          const available = Math.max(0, scrollOffset?.value ?? 0);
          const scrollDistance = Math.max(
            itemCrossOffset - oldOffset + correction,
            -available
          );
          if (IS_ANDROID && scrollBy && scrollOffset) {
            const progress = resizeProgress.value;
            const animate = duration > 0 && progress > 0;
            if (animate && Math.abs(scrollDistance) >= 1) {
              ctx.expansionScroll = {
                correction: scrollDistance - (itemCrossOffset - oldOffset),
                key: itemKey,
                origin: oldOffset - scrollOffset.value,
                progress
              };
            }
            scrollBy(scrollDistance, animate);
            setOffset(null);
            return props;
          }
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
        duration,
        getAnchorShift,
        getScrollCorrection,
        hasDragged,
        itemLayoutPositions,
        keepDroppedItemInView,
        prevActiveItemKey,
        resizeProgress,
        scrollBy,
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
        containerStyle: androidOffset ? scrollStyle : undefined,
        dragOffsets: anchor.dragOffsets,
        getLayoutTiming,
        isDragBlocked: isCollapsed,
        setDragAnchor: anchor.setDragAnchor
      }
    };
  },
  DragLayoutContext
);

export { CollapsibleGridLayoutProvider };
