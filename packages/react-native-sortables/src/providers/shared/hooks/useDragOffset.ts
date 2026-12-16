import { useCallback } from 'react';
import { useAnimatedReaction, withTiming } from 'react-native-reanimated';

import { useMutableValue } from '../../../integrations/reanimated';
import type { Dimensions, Vector } from '../../../types';
import { calculateSnapOffset } from '../../../utils';
import { useCommonValuesContext } from '../CommonValuesProvider';
import { useCustomHandleContext } from '../CustomHandleProvider';

type Pickup = {
  dimensions: Dimensions;
  offset: Vector;
};

function resizeOffset({ dimensions, offset }: Pickup, size: Dimensions) {
  'worklet';
  return {
    x: dimensions.width ? (offset.x * size.width) / dimensions.width : offset.x,
    y: dimensions.height
      ? (offset.y * size.height) / dimensions.height
      : offset.y
  };
}

export default function useDragOffset(autoAdjustOffsetDuringDrag = false) {
  const {
    activeItemDimensions,
    enableActiveItemSnap,
    snapOffsetX,
    snapOffsetY
  } = useCommonValuesContext();
  const { activeHandleMeasurements, activeHandleOffset } =
    useCustomHandleContext() ?? {};

  const pickup = useMutableValue<null | Pickup>(null);
  const targetOffset = useMutableValue<null | Vector>(null);
  const animatedOffset = useMutableValue<null | Vector>(null);

  const adjustForResize =
    autoAdjustOffsetDuringDrag && !activeHandleMeasurements;

  const getDragTarget = useCallback(() => {
    'worklet';
    const size = activeHandleMeasurements?.value ?? activeItemDimensions.value;
    if (!size || !pickup.value) return null;

    let offset = pickup.value.offset;
    if (enableActiveItemSnap.value) {
      offset = calculateSnapOffset(
        snapOffsetX.value,
        snapOffsetY.value,
        size,
        activeHandleOffset?.value
      );
    } else if (adjustForResize) {
      offset = resizeOffset(pickup.value, size);
    }
    return { offset, size };
  }, [
    activeHandleMeasurements,
    activeHandleOffset,
    activeItemDimensions,
    adjustForResize,
    enableActiveItemSnap,
    pickup,
    snapOffsetX,
    snapOffsetY
  ]);

  // Sorting uses the final offset while the card animates to it.
  useAnimatedReaction(getDragTarget, (current, previous) => {
    const offset = current?.offset ?? null;
    const resized =
      adjustForResize && previous && current && current.size !== previous.size;
    targetOffset.value = offset;
    animatedOffset.value = resized ? withTiming(current.offset) : offset;
  });

  return { animatedOffset, getDragTarget, pickup, targetOffset };
}
