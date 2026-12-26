import { useEffect } from 'react';
import type { HostInstance } from 'react-native';
import {
  type AnimatedRef,
  type SharedValue,
  useScrollViewOffset
} from 'react-native-reanimated';

type Scrollable = HostInstance & {
  getNativeScrollRef?: () => HostInstance | null;
};

const pendingOffsets = new WeakMap<object, SharedValue<number>>();

export default function useSortableScrollOffset(
  ref: AnimatedRef<Scrollable>,
  isVertical: boolean
) {
  const offset = useScrollViewOffset(ref);

  useEffect(() => {
    const view = ref.current;
    if (!view) return;

    // The parent may have scrolled before Reanimated started listening.
    const host = view.getNativeScrollRef?.() ?? view;
    const position = isVertical ? host.scrollTop : host.scrollLeft;
    if (typeof position === 'number') {
      offset.value = position;
      return;
    }

    // Keep the last event across keyed remounts on views without readable offsets.
    const previous = pendingOffsets.get(view);
    if (previous && previous !== offset) offset.value = previous.value;

    return () => {
      pendingOffsets.set(view, offset);
      queueMicrotask(() => pendingOffsets.delete(view));
    };
  }, [ref, offset, isVertical]);

  return offset;
}
