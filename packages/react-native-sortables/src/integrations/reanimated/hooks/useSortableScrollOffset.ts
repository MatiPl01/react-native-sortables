import { useEffect } from 'react';
import {
  type AnimatedRef,
  type SharedValue,
  useScrollViewOffset
} from 'react-native-reanimated';

const pendingOffsets = new WeakMap<object, SharedValue<number>>();

export default function useSortableScrollOffset(ref: AnimatedRef) {
  const offset = useScrollViewOffset(ref);

  useEffect(() => {
    const view = ref.current;
    if (!view) return;

    // A keyed remount keeps the scroll view but doesn't emit a new scroll event.
    const previous = pendingOffsets.get(view);
    if (previous && previous !== offset) offset.value = previous.value;

    return () => {
      pendingOffsets.set(view, offset);
      queueMicrotask(() => pendingOffsets.delete(view));
    };
  }, [ref, offset]);

  return offset;
}
