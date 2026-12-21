import { type AnimatableValue, withTiming } from 'react-native-reanimated';

export function withResizeTiming<T extends AnimatableValue>(
  target: T,
  duration?: number
): T {
  'worklet';
  if (duration === undefined) return withTiming(target);
  return duration === 0 ? target : withTiming(target, { duration });
}
