import type { PropsWithChildren } from 'react';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { SharedValue } from 'react-native-reanimated';
import {
  clamp,
  makeMutable,
  measure,
  useAnimatedReaction
} from 'react-native-reanimated';

import {
  clearAnimatedTimeout,
  setAnimatedTimeout,
  useMutableValue
} from '../../integrations/reanimated';
import type {
  AutoOffsetAdjustmentContextType,
  Dimensions,
  GridLayoutProps
} from '../../types';
import {
  calculateSnapOffset,
  getItemDimensions,
  resolveDimension
} from '../../utils';
import {
  useAutoScrollContext,
  useCommonValuesContext,
  useDragContext
} from '../shared';
import { createProvider } from '../utils';
import { calculateItemCrossOffset } from './GridLayoutProvider/utils';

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
    autoAdjustOffsetScrollPadding
  }) => {
    const {
      activeItemDimensions,
      activeItemDropped,
      activeItemKey,
      containerRef,
      customHandle,
      enableActiveItemSnap,
      itemLayoutPositions,
      keyToIndex,
      prevActiveItemKey,
      snapOffsetX,
      snapOffsetY,
      sortLocked
    } = useCommonValuesContext();
    const { getTouchOffset } = useDragContext();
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

    const contextRef = useRef<null | SharedValue<StateContextType>>(null);
    contextRef.current ??= makeMutable<StateContextType>({
      keepInViewData: null,
      resetTimeoutId: -1,
      state: AutoOffsetAdjustmentState.DISABLED
    });
    const context = contextRef.current;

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
        clearAnimatedTimeout(context.value.resetTimeoutId);
        // Enabled only from the drag start, so that a finished drag doesn't
        // leave it waiting for size changes that are not related to a drag
        if (isActive) {
          context.value.state = AutoOffsetAdjustmentState.ENABLED;
        } else if (
          dropped &&
          context.value.state !== AutoOffsetAdjustmentState.DISABLED
        ) {
          context.value.resetTimeoutId = setAnimatedTimeout(() => {
            // Only a timeout clears the offset outside a layout pass.
            const hadOffset = additionalCrossOffset.value !== null;
            disableAutoOffsetAdjustment();
            if (hadOffset) layoutRequestId.value++;
          }, autoAdjustOffsetResetTimeout);
        }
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
        if (!size || customHandle) return 0;

        const previousSize = getItemDimensions(
          key,
          previous.itemWidths,
          previous.itemHeights
        );
        if (!previousSize) return 0;

        const getOffset = (dimensions: Dimensions) =>
          enableActiveItemSnap.value
            ? calculateSnapOffset(
                snapOffsetX.value,
                snapOffsetY.value,
                dimensions
              )
            : getTouchOffset(dimensions);
        const before = getOffset(previousSize);
        const after = getOffset(size);
        if (!before || !after) return 0;

        return previous.isVertical ? before.y - after.y : before.x - after.x;
      },
      [
        activeItemDimensions,
        customHandle,
        enableActiveItemSnap,
        getTouchOffset,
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

        if (!crossOffsetsChanged) {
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
        activeItemKey,
        additionalCrossOffset,
        adjustScrollToKeepItemInView,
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
      value: {
        adaptLayoutProps,
        additionalCrossOffset,
        layoutRequestId
      }
    };
  });

export { AutoOffsetAdjustmentProvider, useAutoOffsetAdjustmentContext };
