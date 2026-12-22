import { type PropsWithChildren, useCallback } from 'react';
import type {
  GestureTouchEvent,
  TouchData
} from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import { withTiming } from 'react-native-reanimated';

import { IS_WEB } from '../../constants';
import { useHaptics } from '../../integrations/haptics';
import {
  clearAnimatedTimeout,
  setAnimatedTimeout,
  useMutableValue
} from '../../integrations/reanimated';
import type {
  Dimensions,
  DragContextType,
  DragStartParams,
  OrderChangeParams,
  OverDrag,
  ReorderTriggerOrigin,
  SortableCallbacks,
  Vector
} from '../../types';
import { DragActivationState, LayerState } from '../../types';
import { getItemDimensions, getKeyToIndex } from '../../utils';
import { createProvider } from '../utils';
import { useCommonValuesContext } from './CommonValuesProvider';
import useDragPosition, {
  type DragPositionState
} from './hooks/useDragPosition';
import { useLayerContext } from './LayerProvider';
import { useMultiZoneContext } from './MultiZoneProvider';

type StateContextType = DragPositionState & {
  dragStartIndex: number;
  lastOrderChange?: OrderChangeParams;
  pendingDragStart: DragStartParams | null;
  dropTimeoutId: number;
  activationTimeoutId: number;
};

const INITIAL_STATE: StateContextType = {
  activationTimeoutId: -1,
  dragStartIndex: -1,
  dropTimeoutId: -1,
  initialTouch: null,
  pendingDragStart: null,
  pickup: null
};

type DragProviderProps = PropsWithChildren<
  Required<SortableCallbacks> & {
    hapticsEnabled: boolean;
    overDrag: OverDrag;
    reorderTriggerOrigin: ReorderTriggerOrigin;
  }
>;

const { DragProvider, useDragContext } = createProvider('Drag')<
  DragProviderProps,
  DragContextType
>(({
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
    containerId,
    dragActivationDelay,
    dragActivationDistance,
    dragActivationFailOffset,
    dropAnimationDuration,
    inactiveAnimationProgress,
    inactiveItemOpacity,
    inactiveItemScale,
    indexToKey,
    itemHeights,
    itemLayoutPositions,
    itemWidths,
    keyToIndex,
    prevActiveItemKey,
    touchPosition,
    usesAbsoluteLayout
  } = useCommonValuesContext();
  const { updateLayer } = useLayerContext() ?? {};
  const {
    activeContainerId,
    activeItemDimensions: multiZoneActiveItemDimensions
  } = useMultiZoneContext() ?? {};

  const haptics = useHaptics(hapticsEnabled);

  const context = useMutableValue<StateContextType>({ ...INITIAL_STATE });

  const currentTouch = useMutableValue<null | TouchData>(null);
  const {
    activeHandleMeasurements,
    canStartDrag,
    capturePickupOffset,
    setActiveItemPosition,
    triggerOriginPosition
  } = useDragPosition(context, currentTouch, overDrag, reorderTriggerOrigin);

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
      prevActiveItemKey.value = null;
      activeItemKey.value = key;
      setActiveItemPosition(key, itemPosition);
      activeItemDimensions.value = itemDimensions;
      activationState.value = DragActivationState.ACTIVE;
      hasDragged.value = false;
      ctx.dragStartIndex = keyToIndex.value[key] ?? -1;

      const offset = capturePickupOffset(key, touch, itemDimensions);
      // A second container measurement can be stale on Android Fabric.
      const position = {
        x: itemPosition.x + offset.x,
        y: itemPosition.y + offset.y
      };
      touchPosition.value = position;
      ctx.pickup = { offset, position };
      activeItemDropped.value = false;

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
      hasDragged,
      activeItemDimensions,
      activeItemDropped,
      activationState,
      activeItemKey,
      context,
      dragActivationDistance,
      capturePickupOffset,
      setActiveItemPosition,
      startDrag,
      haptics,
      inactiveAnimationProgress,
      inactiveItemOpacity,
      inactiveItemScale,
      indexToKey,
      keyToIndex,
      prevActiveItemKey,
      touchPosition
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
        !canStartDrag() ||
        // On web a resize can remount the list just before the press.
        // Check the layout at activation, after the long press delay.
        (!IS_WEB && !usesAbsoluteLayout.value) ||
        // Another item is already being touched/activated
        activationAnimationProgress.value > 0 ||
        activeItemKey.value !== null
      ) {
        fail();
        return;
      }

      const ctx = context.value;
      ctx.initialTouch = touch;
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
      canStartDrag,
      usesAbsoluteLayout
    ]
  );

  const handleTouchesMove = useCallback(
    (e: GestureTouchEvent, fail: () => void) => {
      'worklet';
      const touch = e.allTouches[0];
      const start = context.value.initialTouch;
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

      ctx.initialTouch = null;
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

      const { dragStartIndex: fromIndex, lastOrderChange } = ctx;
      // The derived indices can lag a reorder in the release frame.
      const order = indexToKey.value;
      const indices =
        lastOrderChange?.indexToKey === order
          ? lastOrderChange.keyToIndex
          : keyToIndex.value;
      const toIndex = indices[key]!;

      prevActiveItemKey.value = activeItemKey.value;
      ctx.pickup = null;
      activeItemPosition.value = null;
      activeItemDimensions.value = null;
      touchPosition.value = null;
      activeItemKey.value = null;
      ctx.dragStartIndex = -1;
      ctx.lastOrderChange = undefined;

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
          indexToKey: order,
          key,
          keyToIndex: indices,
          toIndex
        });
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

      const change = {
        fromIndex,
        indexToKey: newOrder,
        key,
        keyToIndex: getKeyToIndex(newOrder),
        toIndex
      };
      context.value.lastOrderChange = change;
      onOrderChange(change);
    },
    [context, indexToKey, onOrderChange, haptics]
  );

  return {
    value: {
      currentTouch,
      handleDragEnd,
      handleOrderChange,
      handleTouchesMove,
      handleTouchStart,
      triggerOriginPosition
    }
  };
});

export { DragProvider, useDragContext };
