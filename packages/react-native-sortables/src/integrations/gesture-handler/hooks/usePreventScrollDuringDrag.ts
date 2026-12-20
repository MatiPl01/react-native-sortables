import { useCallback, useEffect } from 'react';
import { type SharedValue, useAnimatedReaction } from 'react-native-reanimated';

export default function usePreventScrollDuringDrag(
  activeItemKey: SharedValue<null | string>
) {
  // Each list owns its listener so unmounting one can't unlock another.
  const preventScroll = useCallback(
    (event: TouchEvent) => event.preventDefault(),
    []
  );

  useAnimatedReaction(
    () => activeItemKey.value !== null,
    (active, previous) => {
      if (active) {
        document.addEventListener('touchmove', preventScroll, {
          passive: false
        });
      } else if (previous) {
        document.removeEventListener('touchmove', preventScroll);
      }
    }
  );

  useEffect(
    () => () => document.removeEventListener('touchmove', preventScroll),
    [preventScroll]
  );
}
