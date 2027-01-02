import Animated, {
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useDerivedValue
} from 'react-native-reanimated';

import { rowZIndex } from './geometry';
import { type Driver, followPointer, type Motion } from './motion';

export const RowView = Animated.View;

export function useFollowPointer(rt: Driver) {
  const { offset } = rt;

  useAnimatedReaction(
    () => offset.value,
    () => followPointer(rt)
  );
}

export function useRowMotion(
  index: number,
  top: number,
  motion: Motion,
  projected: Readonly<SharedValue<number>>,
  mode?: 'top' | 'transform',
  focused?: SharedValue<boolean>
) {
  const { drag, cursor, progress } = motion;

  const visual = useDerivedValue(() => {
    const current = drag.value;
    if (current?.from.index !== index) return projected.value;
    const start = cursor.value;
    return current.phase === 'dragging'
      ? start
      : start + (current.to.y - start) * progress.value;
  });

  const style = useAnimatedStyle(() => {
    const current = drag.value;
    const zIndex = rowZIndex(
      current?.from.index === index,
      focused?.value ?? false
    );
    if (mode !== 'transform') return { top: visual.value, zIndex };
    if (current?.phase === 'dragging' || current?.phase === 'settling') {
      return { transform: [{ translateY: visual.value - top }], zIndex };
    }
    return { top: visual.value, transform: [{ translateY: 0 }], zIndex };
  });

  return { node: undefined, style };
}
