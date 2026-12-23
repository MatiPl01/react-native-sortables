import { useCallback } from 'react';
import {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle
} from 'react-native-reanimated';

import {
  setAnimatedTimeout,
  useMutableValue
} from '../../../integrations/reanimated';
import { useAutoScrollContext, useCommonValuesContext } from '../../shared';

type Expansion = {
  key: string;
  itemOffset: number;
  scrollOffset: number;
  correction: number;
  startProgress: number;
};

export default function useAndroidExpansionScroll(
  axis: 'x' | 'y',
  resizeProgress: SharedValue<number>,
  duration: number,
  getScrollCorrection: (offset: number, size: number) => number
) {
  const { activeItemKey, itemCurrentPositions } = useCommonValuesContext();
  const { scrollBy, scrollOffset } = useAutoScrollContext() ?? {};
  const expansion = useMutableValue<Expansion | null>(null);

  const scrollOnExpand = useCallback(
    (key: string, from: number, to: number, size: null | number) => {
      'worklet';
      if (!scrollBy || !scrollOffset) return;
      const itemDistance = to - from;
      const correction = size === null ? 0 : getScrollCorrection(from, size);
      const available = Math.max(0, scrollOffset.value);
      const distance = Math.max(itemDistance + correction, -available);
      const progress = resizeProgress.value;
      const animate = duration > 0 && progress > 0;
      if (animate && Math.abs(distance) >= 1) {
        expansion.value = {
          correction: distance - itemDistance,
          itemOffset: to,
          key,
          scrollOffset: scrollOffset.value + distance,
          startProgress: progress
        };
      }
      scrollBy(distance, animate);
    },
    [
      duration,
      expansion,
      getScrollCorrection,
      resizeProgress,
      scrollBy,
      scrollOffset
    ]
  );

  // The native scroll and row animation can finish in either order.
  const containerStyle = useAnimatedStyle(() => {
    const target = expansion.value;
    const position = target && itemCurrentPositions.value[target.key]?.value;
    let shift = 0;
    if (target && position && scrollOffset) {
      const progress = resizeProgress.value;
      shift = scrollOffset.value - target.scrollOffset;
      if (progress) {
        shift += target.itemOffset - position[axis];
        shift += target.correction * (progress / target.startProgress);
      }
    }
    return {
      transform: [axis === 'y' ? { translateY: shift } : { translateX: shift }]
    };
  });

  useAnimatedReaction(
    () => {
      if (!expansion.value) return;
      if (activeItemKey.value !== null) return null;
      return resizeProgress.value ? undefined : scrollOffset?.value;
    },
    offset => {
      const target = expansion.value;
      if (!target || offset === undefined) return;
      if (offset === null || Math.abs(offset - target.scrollOffset) < 1) {
        expansion.value = null;
        return;
      }
      // Android can stop short of the requested offset at the edge.
      setAnimatedTimeout(() => {
        if (expansion.value === target && scrollOffset?.value === offset) {
          expansion.value = null;
        }
      });
    }
  );

  return {
    containerStyle: scrollOffset ? containerStyle : undefined,
    scrollOnExpand
  };
}
