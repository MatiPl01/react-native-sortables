import type { ScrollView, ViewStyle } from 'react-native';
import {
  type AnimatedRef,
  scrollTo,
  type SharedValue
} from 'react-native-reanimated';

export const scrollStyle: ViewStyle | undefined = undefined;

export function stepScroll(
  ref: AnimatedRef<ScrollView>,
  _offset: SharedValue<number>,
  next: number
) {
  'worklet';
  scrollTo(ref, 0, next, false);
}
