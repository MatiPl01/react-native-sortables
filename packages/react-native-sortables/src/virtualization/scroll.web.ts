import type { ScrollView, ViewStyle } from 'react-native';
import {
  type AnimatedRef,
  scrollTo,
  type SharedValue
} from 'react-native-reanimated';

// Keep the viewport at the drag offset when keyed slots change order.
// The browser would otherwise follow a displaced row during the commit.
export const scrollStyle = { overflowAnchor: 'none' } as ViewStyle;

export function stepScroll(
  ref: AnimatedRef<ScrollView>,
  offset: SharedValue<number>,
  next: number
) {
  'worklet';
  const view = ref() as unknown as HTMLElement | null;
  if (!view) return;
  scrollTo(ref, 0, next, false);
  // Browser scroll events arrive on a later frame. Read the actual clamped
  // offset now so the active card follows this step before the next paint.
  offset.value = view.scrollTop;
}
