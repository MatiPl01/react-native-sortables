import type { PropsWithChildren } from 'react';
import { useCallback, useEffect, useMemo } from 'react';
import { clamp, measure, useAnimatedReaction } from 'react-native-reanimated';

import {
  clearAnimatedTimeout,
  setAnimatedTimeout,
  useMutableValue
} from '../../integrations/reanimated';
import type {
  AutoOffsetAdjustmentContextType,
  Dimensions,
  DragAdjustment,
  GridLayoutProps,
  Vector
} from '../../types';
import {
  calculateSnapOffset,
  getContextProvider,
  getItemDimensions,
  resolveDimension
} from '../../utils';
import {
  CommonValuesContext,
  useAutoScrollContext,
  useCommonValuesContext
} from '../shared';
import { createProvider } from '../utils';
import { calculateItemCrossOffset } from './GridLayoutProvider/utils';

const Provider = getContextProvider(CommonValuesContext);

enum AutoOffsetAdjustmentState {
  ENABLED,
  DISABLED,
  RESET
}

type KeepInViewData = {
  itemCrossOffset: number;
  itemCrossSize: number;
  isVertical: boolean;
};

type StateContextType = {
  state: AutoOffsetAdjustmentState;
  anchor?: { size: Dimensions; ratio: Vector };
  resetTimeoutId: number;
  keepInViewData: KeepInViewData | null;
};

type AutoOffsetAdjustmentProviderProps = PropsWithChildren<{
  autoAdjustOffsetResetTimeout: number;
  autoAdjustOffsetScrollPadding: [number, number] | null | number;
}>;

const { AutoOffsetAdjustmentProvider, useAutoOffsetAdjustmentContext } =
  createProvider('AutoOffsetAdjustment', {
    guarded: false
  })<AutoOffsetAdjustmentProviderProps, AutoOffsetAdjustmentContextType>(({
    autoAdjustOffsetResetTimeout,
    autoAdjustOffsetScrollPadding,
    children
  }) => {
    const common = useCommonValuesContext();
    const {
      activeItemDimensions,
      activeItemDropped,
      activeItemKey,
      collapse,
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
    } = common;
    const { scrollableRef, scrollBy, scrollOffset } =
      useAutoScrollContext() ?? {};

    const additionalCrossOffset = useMutableValue<null | number>(null);
    const layoutRequestId = useMutableValue(0);

    const scrollPadding = useMemo<[number, number] | null>(
      () =>
        autoAdjustOffsetScrollPadding === null
          ? null
          : Array.isArray(autoAdjustOffsetScrollPadding)
            ? autoAdjustOffsetScrollPadding
            : [autoAdjustOffsetScrollPadding, autoAdjustOffsetScrollPadding],
      [autoAdjustOffsetScrollPadding]
    );

    const context = useMutableValue<StateContextType>({
      keepInViewData: null,
      resetTimeoutId: -1,
      state: AutoOffsetAdjustmentState.DISABLED
    });

    const dragAdjustment = useMemo<DragAdjustment>(
      () => ({
        adjustOffset: (size, offset) => {
          'worklet';
          const anchor = context.value.anchor;
          if (!anchor || anchor.size === size) return offset;
          return {
            x: offset.x + (size.width - anchor.size.width) * anchor.ratio.x,
            y: offset.y + (size.height - anchor.size.height) * anchor.ratio.y
          };
        },
        animation: collapse,
        onPickup: (size, offset, handleRatio = 0) => {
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
        }
      }),
      [collapse, context, controlledItemDimensions, customHandle]
    );

    const values = useMemo(
      () => ({ ...common, dragAdjustment }),
      [common, dragAdjustment]
    );

    const disableAutoOffsetAdjustment = useCallback(() => {
      'worklet';
      const ctx = context.value;
      clearAnimatedTimeout(ctx.resetTimeoutId);
      ctx.state = AutoOffsetAdjustmentState.DISABLED;
      sortLocked.value = false;
      additionalCrossOffset.value = null;
    }, [additionalCrossOffset, context, sortLocked]);

    // The lock is kept in the common values, which stay mounted when this
    // provider is removed with the offset still applied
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
        if (isActive) {
          ctx.state = AutoOffsetAdjustmentState.ENABLED;
          return;
        }
        ctx.anchor = undefined;
        if (!dropped || ctx.state === AutoOffsetAdjustmentState.DISABLED) {
          return;
        }

        // Only caller-managed sizes can arrive asynchronously after drop.
        const delay = collapse ? 0 : autoAdjustOffsetResetTimeout;
        ctx.resetTimeoutId = setAnimatedTimeout(() => {
          // A pending scroll reset releases the lock in its own layout pass.
          if (collapse && ctx.state === AutoOffsetAdjustmentState.RESET) {
            return;
          }
          const hadOffset = additionalCrossOffset.value !== null;
          disableAutoOffsetAdjustment();
          if (hadOffset) layoutRequestId.value++;
        }, delay);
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
      (key: string, previous: GridLayoutProps) => {
        'worklet';
        const size = activeItemDimensions.value;
        if (!size) return 0;

        const previousSize = getItemDimensions(
          key,
          previous.itemWidths,
          previous.itemHeights
        );
        if (!previousSize) return 0;

        const { isVertical } = previous;
        if (enableActiveItemSnap.value && !customHandle) {
          const snap = (dimensions: Dimensions) =>
            calculateSnapOffset(
              snapOffsetX.value,
              snapOffsetY.value,
              dimensions
            );
          const before = snap(previousSize);
          const after = snap(size);
          return isVertical ? before.y - after.y : before.x - after.x;
        }

        const ratio = context.value.anchor?.ratio;
        if (!ratio) return 0;
        return isVertical
          ? (previousSize.height - size.height) * ratio.y
          : (previousSize.width - size.width) * ratio.x;
      },
      [
        activeItemDimensions,
        customHandle,
        enableActiveItemSnap,
        context,
        snapOffsetX,
        snapOffsetY
      ]
    );

    const adaptLayoutProps = useCallback(
      (
        props: GridLayoutProps,
        prevProps: GridLayoutProps | null
      ): GridLayoutProps => {
        'worklet';
        const itemKey = activeItemKey.value ?? prevActiveItemKey.value;

        const ctx = context.value;
        if (ctx.state === AutoOffsetAdjustmentState.DISABLED) {
          return props;
        }
        if (ctx.state === AutoOffsetAdjustmentState.RESET || itemKey === null) {
          // This auto adjustment must be delayed one frame after the scrollBy call
          if (scrollPadding) {
            setAnimatedTimeout(() =>
              adjustScrollToKeepItemInView(scrollPadding)
            );
          }
          disableAutoOffsetAdjustment();
          return props;
        }

        const {
          gaps,
          indexToKey,
          isVertical,
          itemHeights,
          itemWidths,
          numGroups
        } = props;
        const crossItemSizes = isVertical ? itemHeights : itemWidths;
        const previousCrossSizes = isVertical
          ? prevProps?.itemHeights
          : prevProps?.itemWidths;
        const crossOffsetsChanged =
          crossItemSizes !== previousCrossSizes ||
          gaps.cross !== prevProps?.gaps.cross;

        // A new measurement during drop must not start the scroll reset early.
        const dropping =
          collapse && activeItemKey.value === null && !activeItemDropped.value;
        if (!crossOffsetsChanged || dropping) {
          return { ...props, startCrossOffset: additionalCrossOffset.value };
        }

        const crossCoordinate = isVertical ? 'y' : 'x';
        const autoOffsetAdjustmentCommonProps = {
          crossGap: gaps.cross,
          crossItemSizes,
          indexToKey,
          numGroups
        } as const;

        if (
          activeItemKey.value === null &&
          additionalCrossOffset.value !== null &&
          previousCrossSizes !== null &&
          previousCrossSizes !== undefined
        ) {
          if (!scrollableRef) {
            disableAutoOffsetAdjustment();
            return props;
          }

          const oldCrossOffset =
            itemLayoutPositions.value[itemKey]?.[crossCoordinate] ?? 0;
          const newCrossOffset = calculateItemCrossOffset({
            ...autoOffsetAdjustmentCommonProps,
            itemKey
          });

          // Only compensate for the distance we can actually scroll back.
          const available = Math.max(0, scrollOffset?.value ?? 0);
          const scrollDistance = Math.max(
            newCrossOffset - oldCrossOffset,
            -available
          );
          const startCrossOffset = additionalCrossOffset.value + scrollDistance;

          const itemCrossSize = resolveDimension(crossItemSizes, itemKey);
          ctx.keepInViewData =
            itemCrossSize === null
              ? null
              : {
                  isVertical,
                  itemCrossOffset: newCrossOffset,
                  itemCrossSize
                };

          ctx.state = AutoOffsetAdjustmentState.RESET;

          return {
            ...props,
            gaps: prevProps?.gaps ?? gaps,
            [isVertical ? 'itemHeights' : 'itemWidths']: previousCrossSizes,
            scrollAdjustment: scrollDistance,
            shouldAnimateLayout: false,
            startCrossOffset
          };
        }

        if (collapse && activeItemDimensions.value) {
          const length = resolveDimension(crossItemSizes, itemKey);
          const { dimension } = collapse;
          const active = activeItemDimensions.value;
          if (length !== null && active[dimension] !== length) {
            activeItemDimensions.value = { ...active, [dimension]: length };
          }
        }

        const anchorShift = prevProps ? getAnchorShift(itemKey, prevProps) : 0;

        const activeItemCrossOffset = calculateItemCrossOffset({
          ...autoOffsetAdjustmentCommonProps,
          itemKey
        });

        const activeItemIndex = keyToIndex.value[itemKey];
        const itemAtActiveIndexKey = indexToKey[activeItemIndex!];
        const itemAtActiveIndexOffset =
          itemLayoutPositions.value[itemAtActiveIndexKey!]?.[crossCoordinate] ??
          0;

        const startCrossOffset = Math.max(
          0,
          itemAtActiveIndexOffset - activeItemCrossOffset + anchorShift
        );

        additionalCrossOffset.value = startCrossOffset;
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
        collapse,
        disableAutoOffsetAdjustment,
        getAnchorShift,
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
      children: <Provider value={values}>{children}</Provider>,
      value: {
        adaptLayoutProps,
        additionalCrossOffset,
        layoutRequestId
      }
    };
  });

export { AutoOffsetAdjustmentProvider, useAutoOffsetAdjustmentContext };
