import { type PropsWithChildren, useCallback } from 'react';
import type {
  GestureTouchEvent,
  TouchData
} from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import {
  clamp,
  useAnimatedReaction,
  withTiming
} from 'react-native-reanimated';

import { useHaptics } from '../../integrations/haptics';
import {
  clearAnimatedTimeout,
  interpolateVector,
  setAnimatedTimeout,
  useMutableValue
} from '../../integrations/reanimated';
import type {
  Dimensions,
  DragContextType,
  DragStartParams,
  OverDrag,
  ReorderTriggerOrigin,
  SortableCallbacks,
  Vector
} from '../../types';
import { DragActivationState, LayerState } from '../../types';
import {
  areVectorsDifferent,
  calculateSnapOffset,
  getCollapsingSize,
  getItemDimensions,
  getKeyToIndex
} from '../../utils';
import { createProvider } from '../utils';
import { useAutoScrollContext } from './AutoScrollProvider';
import { useCommonValuesContext } from './CommonValuesProvider';
import { useCustomHandleContext } from './CustomHandleProvider';
import { useLayerContext } from './LayerProvider';
import { useMultiZoneContext } from './MultiZoneProvider';
import { usePortalContext } from './PortalProvider';

type StateContextType = {
  touchStartTouch: null | TouchData;
  dragStartItemDimensions: Dimensions | null;
  dragStartItemTouchOffset: null | Vector;
  dragStartTouchPosition: null | Vector;
  dragStartIndex: number;
  pendingDragStart: DragStartParams | null;
  dropTimeoutId: number;
  activationTimeoutId: number;
};

const INITIAL_STATE: StateContextType = {
  activationTimeoutId: -1,
  dragStartIndex: -1,
  dragStartItemDimensions: null,
  dragStartItemTouchOffset: null,
  dragStartTouchPosition: null,
  dropTimeoutId: -1,
  pendingDragStart: null,
  touchStartTouch: null
};

type DragProviderProps = PropsWithChildren<
  Required<SortableCallbacks> & {
    autoAdjustOffsetDuringDrag?: boolean;
    hapticsEnabled: boolean;
    overDrag: OverDrag;
    reorderTriggerOrigin: ReorderTriggerOrigin;
  }
>;

const { DragProvider, useDragContext } = createProvider('Drag')<
  DragProviderProps,
  DragContextType
>(({
  autoAdjustOffsetDuringDrag,
  hapticsEnabled,
  onActiveItemDropped,
  onDragEnd: stableOnDragEnd,
  onDragMove,
  onDragStart,
  onOrderChange,
  overDrag,
  reorderTriggerOrigin
}) => {
  const {
    activationAnimationDuration,
    activationState,
    activeAnimationProgress,
    activeItemBroughtToFront: hasDragged,
    activeItemDimensions,
    activeItemDropped,
    activeItemKey,
    activeItemPosition,
    collapse,
    containerHeight,
    containerId,
    containerWidth,
    customHandle,
    dragActivationDelay,
    dragActivationDistance,
    dragActivationFailOffset,
    dropAnimationDuration,
    enableActiveItemSnap,
    inactiveAnimationProgress,
    inactiveItemOpacity,
    inactiveItemScale,
    indexToKey,
    itemCurrentPositions,
    itemHeights,
    itemLayoutPositions,
    itemWidths,
    keyToIndex,
    prevActiveItemKey,
    snapOffsetX,
    snapOffsetY,
    sortEnabled,
    sortLocked,
    touchPosition,
    usesAbsoluteLayout
  } = useCommonValuesContext();
  const { updateLayer } = useLayerContext() ?? {};
  const { isVerticalScroll, scrollOffsetDiff } = useAutoScrollContext() ?? {};
  const {
    activeHandleMeasurements,
    activeHandleOffset,
    updateActiveHandleMeasurements
  } = useCustomHandleContext() ?? {};
  const { activeItemAbsolutePosition } = usePortalContext() ?? {};
  const {
    activeContainerId,
    activeItemDimensions: multiZoneActiveItemDimensions
  } = useMultiZoneContext() ?? {};

  const haptics = useHaptics(hapticsEnabled);

  const hasHorizontalOverDrag =
    overDrag === 'horizontal' || overDrag === 'both';
  const hasVerticalOverDrag = overDrag === 'vertical' || overDrag === 'both';

  const context = useMutableValue<StateContextType>({ ...INITIAL_STATE });

  const currentTouch = useMutableValue<null | TouchData>(null);
  // Used to trigger order change of items when the active item is dragged around
  const triggerOriginPosition = useMutableValue<null | Vector>(null);

  const setActiveItemPosition = useCallback(
    (key: string, position: Vector) => {
      'worklet';
      activeItemPosition.value = position;

      // Update the dragged cell in the same frame without waking the other cells.
      const current = itemCurrentPositions.value[key];
      if (
        current &&
        (!current.value || areVectorsDifferent(current.value, position))
      ) {
        current.value = position;
      }
    },
    [activeItemPosition, itemCurrentPositions]
  );

  const getTouchOffset = useCallback(
    (size: Dimensions) => {
      'worklet';
      const {
        dragStartItemDimensions: dimensions,
        dragStartItemTouchOffset: offset
      } = context.value;
      if (!offset || !dimensions || dimensions === size) return offset;
      return {
        x: dimensions.width
          ? (offset.x * size.width) / dimensions.width
          : offset.x,
        y: dimensions.height
          ? (offset.y * size.height) / dimensions.height
          : offset.y
      };
    },
    [context]
  );

  // ACTIVE ITEM POSITION UPDATER
  useAnimatedReaction(
    () => ({
      activeDimensions: activeItemDimensions.value,
      containerH: containerHeight.value,
      containerW: containerWidth.value,
      enableSnap: enableActiveItemSnap.value,
      itemTouchOffset: context.value.dragStartItemTouchOffset,
      key: activeItemKey.value,
      offsetX: snapOffsetX.value,
      offsetY: snapOffsetY.value,
      progress: activeAnimationProgress.value,
      scrollDiff: scrollOffsetDiff?.value,
      snapItemDimensions:
        activeHandleMeasurements?.value ?? activeItemDimensions.value,
      snapItemOffset: activeHandleOffset?.value,
      startTouch: context.value.touchStartTouch,
      startTouchPosition: context.value.dragStartTouchPosition,
      touch: currentTouch.value,
      visualSize:
        collapse && !customHandle && activeItemKey.value !== null
          ? getCollapsingSize(collapse, activeItemKey.value)
          : undefined
    }),
    ({
      activeDimensions,
      containerH,
      containerW,
      enableSnap,
      itemTouchOffset,
      key,
      offsetX,
      offsetY,
      progress,
      scrollDiff,
      snapItemDimensions,
      snapItemOffset,
      startTouch,
      startTouchPosition,
      touch,
      visualSize
    }) => {
      if (
        key === null ||
        containerH === null ||
        containerW === null ||
        !activeDimensions ||
        !snapItemDimensions ||
        !itemTouchOffset ||
        !startTouchPosition ||
        !touch ||
        !startTouch
      ) {
        touchPosition.value = null;
        triggerOriginPosition.value = null;
        return;
      }

      // Touch position

      const newTouchPosition = {
        x: startTouchPosition.x + (touch.absoluteX - startTouch.absoluteX),
        y: startTouchPosition.y + (touch.absoluteY - startTouch.absoluteY)
      };

      if (scrollDiff) {
        if (isVerticalScroll) {
          newTouchPosition.y += scrollDiff;
        } else {
          newTouchPosition.x += scrollDiff;
        }
      }

      if (
        !touchPosition.value ||
        areVectorsDifferent(newTouchPosition, touchPosition.value)
      ) {
        touchPosition.value = newTouchPosition;
      }

      // Active item position

      const positionFor = (offset: Vector) => {
        const x = newTouchPosition.x - offset.x;
        const y = newTouchPosition.y - offset.y;
        return {
          x: hasHorizontalOverDrag
            ? x
            : clamp(x, 0, containerW - activeDimensions.width),
          y: hasVerticalOverDrag
            ? y
            : clamp(y, 0, containerH - activeDimensions.height)
        };
      };

      const offsetFor = (size: Dimensions) =>
        enableSnap
          ? calculateSnapOffset(offsetX, offsetY, size, snapItemOffset)
          : (getTouchOffset(size) ?? itemTouchOffset);

      // The grab point follows the animation while sorting uses the final size.
      const targetOffset = offsetFor(snapItemDimensions);
      let grabOffset = targetOffset;
      let grabDimensions = activeDimensions;
      if (
        collapse &&
        visualSize !== undefined &&
        visualSize !== activeDimensions[collapse.dimension]
      ) {
        grabDimensions = {
          ...activeDimensions,
          [collapse.dimension]: visualSize
        };
        grabOffset = offsetFor(grabDimensions);
      }
      if (enableSnap && progress !== 1) {
        grabOffset = interpolateVector(
          progress,
          getTouchOffset(grabDimensions) ?? itemTouchOffset,
          grabOffset
        );
      }
      const position = positionFor(grabOffset);
      setActiveItemPosition(key, position);

      // Trigger origin position

      if (!hasDragged.value) {
        triggerOriginPosition.value = null;
      } else if (reorderTriggerOrigin === 'touch') {
        triggerOriginPosition.value = touchPosition.value;
      } else {
        const target =
          grabOffset === targetOffset ? position : positionFor(targetOffset);
        const newTriggerOrigin = {
          x: target.x + activeDimensions.width / 2,
          y: target.y + activeDimensions.height / 2
        };
        if (
          !triggerOriginPosition.value ||
          areVectorsDifferent(newTriggerOrigin, triggerOriginPosition.value)
        ) {
          triggerOriginPosition.value = newTriggerOrigin;
        }
      }

      // Portal-related values

      if (activeItemAbsolutePosition) {
        activeItemAbsolutePosition.value = {
          x: touch.absoluteX + position.x - newTouchPosition.x,
          y: touch.absoluteY + position.y - newTouchPosition.y
        };
      }
    }
  );

  /**
   * DRAG HANDLERS
   */

  const startDrag = useCallback(() => {
    'worklet';
    const ctx = context.value;
    const params = ctx.pendingDragStart;
    if (!params) return;

    ctx.pendingDragStart = null;
    hasDragged.value = true;
    updateLayer?.(LayerState.FOCUSED);
    if (activeContainerId) activeContainerId.value = containerId;
    if (multiZoneActiveItemDimensions) {
      multiZoneActiveItemDimensions.value = activeItemDimensions.value;
    }
    onDragStart(params);
  }, [
    activeContainerId,
    activeItemDimensions,
    containerId,
    context,
    hasDragged,
    multiZoneActiveItemDimensions,
    onDragStart,
    updateLayer
  ]);

  const handlePickup = useCallback(
    (
      touch: TouchData,
      key: string,
      itemPosition: Vector,
      itemDimensions: Dimensions,
      activationAnimationProgress: SharedValue<number>
    ) => {
      'worklet';
      const ctx = context.value;
      activeAnimationProgress.value = 0;
      activeItemDropped.value = false;
      prevActiveItemKey.value = null;
      activeItemKey.value = key;
      setActiveItemPosition(key, itemPosition);
      activeItemDimensions.value = itemDimensions;
      activationState.value = DragActivationState.ACTIVE;
      hasDragged.value = false;
      ctx.dragStartIndex = keyToIndex.value[key] ?? -1;

      // We need to update the custom handle measurements if the custom handle
      // is used (touch position is relative to the handle in this case)
      updateActiveHandleMeasurements?.(key);

      // Touch position relative to the top-left corner of the sortable
      // container
      const dragStartItemTouchOffset = {
        x: touch.x + (activeHandleOffset?.value?.x ?? 0),
        y: touch.y + (activeHandleOffset?.value?.y ?? 0)
      };
      ctx.dragStartItemTouchOffset = dragStartItemTouchOffset;
      ctx.dragStartItemDimensions =
        autoAdjustOffsetDuringDrag && !customHandle ? itemDimensions : null;
      // Must be calculated relative to the item position instead of using
      // measure on the containerRef, because measure doesn't work properly
      // on Android on Fabric and returns wrong value on the second measurement
      touchPosition.value = {
        x: itemPosition.x + dragStartItemTouchOffset.x,
        y: itemPosition.y + dragStartItemTouchOffset.y
      };
      ctx.dragStartTouchPosition = touchPosition.value;

      const hasInactiveAnimation =
        inactiveItemOpacity.value !== 1 || inactiveItemScale.value !== 1;

      const animate = () =>
        withTiming(1, { duration: activationAnimationDuration.value });

      inactiveAnimationProgress.value = hasInactiveAnimation ? animate() : 0;
      activeAnimationProgress.value = animate();
      activationAnimationProgress.value = animate();

      haptics.medium();

      const params = {
        fromIndex: ctx.dragStartIndex,
        indexToKey: indexToKey.value,
        key,
        keyToIndex: keyToIndex.value,
        touchData: touch
      };
      ctx.pendingDragStart = params;
      if (dragActivationDistance.value <= 0) {
        // Give the portal time to mount before onDragStart can resize items.
        setAnimatedTimeout(() => {
          if (ctx.pendingDragStart === params) startDrag();
        });
      }
    },
    [
      activationAnimationDuration,
      activeAnimationProgress,
      activeHandleOffset,
      hasDragged,
      activeItemDimensions,
      activeItemDropped,
      activationState,
      activeItemKey,
      autoAdjustOffsetDuringDrag,
      context,
      customHandle,
      dragActivationDistance,
      setActiveItemPosition,
      startDrag,
      haptics,
      inactiveAnimationProgress,
      inactiveItemOpacity,
      inactiveItemScale,
      indexToKey,
      keyToIndex,
      prevActiveItemKey,
      touchPosition,
      updateActiveHandleMeasurements
    ]
  );

  const handleTouchStart = useCallback(
    (
      e: GestureTouchEvent,
      key: string,
      activationAnimationProgress: SharedValue<number>,
      activate: () => void,
      fail: () => void
    ) => {
      'worklet';
      const touch = e.allTouches[0];
      if (
        !touch ||
        // Sorting is disabled, or locked until the auto offset adjustment
        // is reset
        !sortEnabled.value ||
        sortLocked.value ||
        // Absolute layout is not applied yet
        !usesAbsoluteLayout.value ||
        // Another item is already being touched/activated
        activationAnimationProgress.value > 0 ||
        activeItemKey.value !== null
      ) {
        fail();
        return;
      }

      const ctx = context.value;
      ctx.touchStartTouch = touch;
      currentTouch.value = touch;
      activationState.value = DragActivationState.TOUCHED;

      clearAnimatedTimeout(ctx.activationTimeoutId);

      // Start handling touch after a delay to prevent accidental activation
      // e.g. while scrolling the ScrollView
      ctx.activationTimeoutId = setAnimatedTimeout(() => {
        if (!usesAbsoluteLayout.value) {
          return;
        }

        const itemPosition = itemLayoutPositions.value[key];
        const itemDimensions = getItemDimensions(
          key,
          itemWidths.value,
          itemHeights.value
        );

        if (!itemPosition || !itemDimensions) {
          return;
        }

        handlePickup(
          touch,
          key,
          itemPosition,
          itemDimensions,
          activationAnimationProgress
        );
        activate();
      }, dragActivationDelay.value);
    },
    [
      activeItemKey,
      activationState,
      context,
      currentTouch,
      dragActivationDelay,
      handlePickup,
      itemHeights,
      itemWidths,
      itemLayoutPositions,
      sortEnabled,
      sortLocked,
      usesAbsoluteLayout
    ]
  );

  const handleTouchesMove = useCallback(
    (e: GestureTouchEvent, fail: () => void) => {
      'worklet';
      const touch = e.allTouches[0];
      const start = context.value.touchStartTouch;
      if (!touch || !start) {
        fail();
        return;
      }

      const key = activeItemKey.value;
      if (!hasDragged.value || key === null) {
        const distance = Math.hypot(
          touch.absoluteX - start.absoluteX,
          touch.absoluteY - start.absoluteY
        );
        if (key === null) {
          if (distance >= dragActivationFailOffset.value) fail();
          return;
        }
        if (distance < dragActivationDistance.value) return;
        startDrag();
      }

      currentTouch.value = touch;
      onDragMove({
        fromIndex: context.value.dragStartIndex,
        key,
        touchData: touch
      });
    },
    [
      activeItemKey,
      context,
      currentTouch,
      dragActivationDistance,
      dragActivationFailOffset,
      hasDragged,
      onDragMove,
      startDrag
    ]
  );

  const handleDragEnd = useCallback(
    (key: string, activationAnimationProgress: SharedValue<number>) => {
      'worklet';
      if (activeItemKey.value && activeItemKey.value !== key) {
        return;
      }

      const ctx = context.value;
      clearAnimatedTimeout(ctx.activationTimeoutId);

      ctx.touchStartTouch = null;
      currentTouch.value = null;
      activationState.value = DragActivationState.INACTIVE;

      if (activeItemKey.value === null) {
        return;
      }
      if (ctx.pendingDragStart && dragActivationDistance.value <= 0) {
        startDrag();
      }
      const dragged = hasDragged.value;
      ctx.pendingDragStart = null;

      if (activeHandleMeasurements) {
        activeHandleMeasurements.value = null;
      }
      if (activeContainerId) {
        activeContainerId.value = null;
      }
      if (multiZoneActiveItemDimensions) {
        multiZoneActiveItemDimensions.value = null;
      }

      const fromIndex = ctx.dragStartIndex;
      const toIndex = keyToIndex.value[key]!;

      prevActiveItemKey.value = activeItemKey.value;
      ctx.dragStartItemTouchOffset = null;
      ctx.dragStartItemDimensions = null;
      ctx.dragStartTouchPosition = null;
      activeItemPosition.value = null;
      activeItemDimensions.value = null;
      touchPosition.value = null;
      activeItemKey.value = null;
      ctx.dragStartIndex = -1;

      // This ensures that the drop duration is reduced if the item activation
      // animation didn't complete yet
      const dropDuration =
        activeAnimationProgress.value * dropAnimationDuration.value;

      const animate = (callback?: (finished: boolean | undefined) => void) =>
        withTiming(0, { duration: dropDuration }, callback);

      activationAnimationProgress.value = animate();
      inactiveAnimationProgress.value = animate();
      activeAnimationProgress.value = animate();

      if (dragged) {
        updateLayer?.(LayerState.INTERMEDIATE);
        haptics.medium();
        stableOnDragEnd({
          fromIndex,
          indexToKey: indexToKey.value,
          key,
          keyToIndex: keyToIndex.value,
          toIndex
        });
        if (dropDuration > 0) collapse?.measureBeforeExpansion();
      }

      const dropTimeoutId = setAnimatedTimeout(() => {
        // Another item may have been picked up or dropped in the meantime
        if (
          activeItemKey.value === null &&
          ctx.dropTimeoutId === dropTimeoutId
        ) {
          activeItemDropped.value = true;
          updateLayer?.(LayerState.IDLE);
        }
        if (!dragged) return;
        onActiveItemDropped({
          fromIndex,
          indexToKey: indexToKey.value,
          key,
          keyToIndex: keyToIndex.value,
          toIndex
        });
      }, dropDuration);
      ctx.dropTimeoutId = dropTimeoutId;
    },
    [
      activeContainerId,
      hasDragged,
      activeItemKey,
      activeItemDimensions,
      activeItemDropped,
      activeItemPosition,
      prevActiveItemKey,
      context,
      activeAnimationProgress,
      activationState,
      currentTouch,
      dropAnimationDuration,
      haptics,
      inactiveAnimationProgress,
      indexToKey,
      keyToIndex,
      multiZoneActiveItemDimensions,
      onActiveItemDropped,
      dragActivationDistance,
      startDrag,
      collapse,
      stableOnDragEnd,
      touchPosition,
      updateLayer,
      activeHandleMeasurements
    ]
  );

  const handleOrderChange = useCallback(
    (
      key: string,
      fromIndex: number,
      toIndex: number,
      newOrder: Array<string>
    ) => {
      'worklet';
      indexToKey.value = newOrder;
      haptics.light();

      onOrderChange({
        fromIndex,
        indexToKey: indexToKey.value,
        key,
        keyToIndex: getKeyToIndex(newOrder),
        toIndex
      });
    },
    [indexToKey, onOrderChange, haptics]
  );

  return {
    value: {
      getTouchOffset,
      handleDragEnd,
      handleOrderChange,
      handleTouchesMove,
      handleTouchStart,
      triggerOriginPosition
    }
  };
});

export { DragProvider, useDragContext };
