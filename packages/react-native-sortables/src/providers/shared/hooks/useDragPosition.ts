import { useCallback } from 'react';
import type { TouchData } from 'react-native-gesture-handler';
import {
  clamp,
  type SharedValue,
  useDerivedValue
} from 'react-native-reanimated';

import { interpolateVector } from '../../../integrations/reanimated';
import type {
  Dimensions,
  OverDrag,
  ReorderTriggerOrigin,
  Vector
} from '../../../types';
import { areVectorsDifferent, calculateSnapOffset } from '../../../utils';
import { useAutoScrollContext } from '../AutoScrollProvider';
import { useCommonValuesContext } from '../CommonValuesProvider';
import { useCustomHandleContext } from '../CustomHandleProvider';
import { useDragOffsetContext } from '../DragOffsetContext';
import { usePortalContext } from '../PortalProvider';

export type DragPositionState = {
  initialTouch: null | TouchData;
  pickup: null | { offset: Vector; origin?: Vector; position: Vector };
};

export default function useDragPosition<State extends DragPositionState>(
  context: SharedValue<State>,
  currentTouch: SharedValue<null | TouchData>,
  overDrag: OverDrag,
  reorderTriggerOrigin: ReorderTriggerOrigin
) {
  const {
    activeAnimationProgress,
    activeItemBroughtToFront: hasDragged,
    activeItemDimensions,
    activeItemKey,
    activeItemPosition,
    containerHeight,
    containerId,
    containerWidth,
    enableActiveItemSnap,
    itemCurrentPositions,
    snapOffsetX,
    snapOffsetY,
    sortEnabled,
    touchPosition
  } = useCommonValuesContext();
  const {
    activeHandleMeasurements,
    activeHandleOffset,
    updateActiveHandleMeasurements
  } = useCustomHandleContext() ?? {};
  const { activeItemAbsolutePosition } = usePortalContext() ?? {};
  const { dragOffsets, isDragBlocked, setDragAnchor } =
    useDragOffsetContext(containerId) ?? {};
  const { isVerticalScroll, scrollOffsetDiff } = useAutoScrollContext() ?? {};

  const overDragX = overDrag === 'horizontal' || overDrag === 'both';
  const overDragY = overDrag === 'vertical' || overDrag === 'both';

  const canStartDrag = useCallback(() => {
    'worklet';
    return sortEnabled.value && !isDragBlocked?.();
  }, [sortEnabled, isDragBlocked]);

  const capturePickupOffset = useCallback(
    (key: string, touch: TouchData, size: Dimensions) => {
      'worklet';
      const handleRatio = updateActiveHandleMeasurements?.(key);
      const handle = activeHandleOffset?.value;
      const offset = {
        x: touch.x + (handle?.x ?? 0),
        y: touch.y + (handle?.y ?? 0)
      };
      setDragAnchor?.(size, offset, handleRatio);
      return offset;
    },
    [activeHandleOffset, setDragAnchor, updateActiveHandleMeasurements]
  );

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

  const updatePosition = useCallback(
    (key: string, touch: TouchData, pointer: Vector, position: Vector) => {
      'worklet';
      if (
        !touchPosition.value ||
        areVectorsDifferent(pointer, touchPosition.value)
      ) {
        touchPosition.value = pointer;
      }
      setActiveItemPosition(key, position);

      if (activeItemAbsolutePosition) {
        activeItemAbsolutePosition.value = {
          x: touch.absoluteX + position.x - pointer.x,
          y: touch.absoluteY + position.y - pointer.y
        };
      }
    },
    [activeItemAbsolutePosition, setActiveItemPosition, touchPosition]
  );

  // Declare the sort position as an output so sorting runs after the latest move.
  const triggerOriginPosition = useDerivedValue<null | Vector>(() => {
    const key = activeItemKey.value;
    const touch = currentTouch.value;
    const { initialTouch, pickup } = context.value;
    const size = activeItemDimensions.value;
    const width = containerWidth.value;
    const height = containerHeight.value;
    if (
      key === null ||
      !touch ||
      !initialTouch ||
      !pickup ||
      !size ||
      width === null ||
      height === null
    ) {
      return null;
    }

    const pointer = {
      x: pickup.position.x + (touch.absoluteX - initialTouch.absoluteX),
      y: pickup.position.y + (touch.absoluteY - initialTouch.absoluteY)
    };
    const scroll = scrollOffsetDiff?.value;
    if (scroll) pointer[isVerticalScroll ? 'y' : 'x'] += scroll;

    const positionFor = (offset: Vector) => {
      const x = pointer.x - offset.x;
      const y = pointer.y - offset.y;
      return {
        x: overDragX ? x : clamp(x, 0, width - size.width),
        y: overDragY ? y : clamp(y, 0, height - size.height)
      };
    };

    const offsets = dragOffsets?.value;
    const snap = enableActiveItemSnap.value;
    const target =
      offsets?.target ??
      (snap
        ? calculateSnapOffset(
            snapOffsetX.value,
            snapOffsetY.value,
            activeHandleMeasurements?.value ?? size,
            activeHandleOffset?.value
          )
        : pickup.offset);
    const current = offsets?.current ?? target;
    const progress = activeAnimationProgress.value;
    const grab =
      snap && progress !== 1
        ? interpolateVector(progress, offsets?.touch ?? pickup.offset, current)
        : current;

    const position = positionFor(grab);
    updatePosition(key, touch, pointer, position);
    if (!hasDragged.value) return null;

    let origin = pointer;
    if (reorderTriggerOrigin !== 'touch') {
      const end = grab === target ? position : positionFor(target);
      origin = { x: end.x + size.width / 2, y: end.y + size.height / 2 };
    }

    // A pickup animation can move the item without changing the sort position.
    if (pickup.origin && !areVectorsDifferent(pickup.origin, origin)) {
      return pickup.origin;
    }
    pickup.origin = origin;
    return origin;
  });

  return {
    activeHandleMeasurements,
    canStartDrag,
    capturePickupOffset,
    setActiveItemPosition,
    triggerOriginPosition
  };
}
