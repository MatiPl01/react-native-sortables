import { useCallback, useEffect } from 'react';
import { type SharedValue, useAnimatedReaction } from 'react-native-reanimated';

export default function usePreventScrollDuringDrag(
  activeItemKey: SharedValue<null | string>
) {
  // Each list owns its listener so unmounting one can't unlock another.
  const preventScroll = useCallback(
    (event: Event) => event.preventDefault(),
    []
  );

  const removeListeners = useCallback(() => {
    document.removeEventListener('touchmove', preventScroll);
    document.removeEventListener('pointermove', preventScroll);
  }, [preventScroll]);

  useAnimatedReaction(
    () => activeItemKey.value !== null,
    (active, previous) => {
      if (active) {
        // WebKit can also scroll a dragged selection past the list's bounds.
        document.addEventListener('pointermove', preventScroll);
        document.addEventListener('touchmove', preventScroll, {
          passive: false
        });
      } else if (previous) {
        removeListeners();
      }
    }
  );

  useEffect(() => removeListeners, [removeListeners]);
}
