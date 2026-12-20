import { type PropsWithChildren, useCallback, useEffect } from 'react';
import { type SharedValue, useAnimatedReaction } from 'react-native-reanimated';

import type { SortableGesture } from '../../../integrations/gesture-handler';
import { SortableGestureDetectorView } from '../../../integrations/gesture-handler';
import { useCommonValuesContext } from '../../../providers';

export function usePreventScrollDuringDrag(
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

type SortableGestureDetectorProps = PropsWithChildren<{
  gesture: SortableGesture;
}>;

export default function SortableGestureDetector({
  children,
  gesture
}: SortableGestureDetectorProps) {
  const { autoScrollDirection } = useCommonValuesContext();
  const touchAction = autoScrollDirection === 'horizontal' ? 'pan-x' : 'pan-y';

  return (
    <SortableGestureDetectorView
      gesture={gesture}
      touchAction={touchAction}
      userSelect='none'>
      {children}
    </SortableGestureDetectorView>
  );
}
