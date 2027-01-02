import { useLayoutEffect, useRef } from 'react';
import { View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import { rowZIndex } from './geometry';
import { type Driver, followPointer, type Motion } from './motion';

export const RowView = View;

let listener = -1;

export function useFollowPointer(rt: Driver) {
  useLayoutEffect(() => {
    // A reaction runs inside the mapper pass. Writing the cursor there can
    // defer the already visited style mapper by one frame on web.
    const token = listener--;
    rt.offset.addListener(token, () => followPointer(rt));
    return () => rt.offset.removeListener(token);
  }, [rt]);
}

// Keep the DOM scroll and the grabbed row in the same paint. A mapper
// invalidated by an earlier mapper can wait until the following frame.
export function useRowMotion(
  index: number,
  top: number,
  motion: Motion,
  projected: Readonly<SharedValue<number>>,
  mode?: 'top' | 'transform',
  focused?: SharedValue<boolean>
) {
  const node = useRef<View>(null);
  const { drag, cursor, progress } = motion;

  useLayoutEffect(() => {
    const css = (node.current as unknown as HTMLElement).style;
    const id = listener--;
    let active = false;
    // A slot change wakes every mounted row. Only write the properties
    // that moved, starting fresh whenever this host is rebound.
    let lastTop: number | undefined;
    let lastShift: number | null | undefined;
    let lastZ: number | undefined;
    const draw = () => {
      const current = drag.value;
      let y = top;
      if (current) {
        if (!active) y = projected.value;
        else if (current.phase === 'dragging') y = cursor.value;
        else y = cursor.value + (current.to.y - cursor.value) * progress.value;
      }
      const transform =
        mode === 'transform' &&
        (current?.phase === 'dragging' || current?.phase === 'settling');
      const nextTop = transform ? top : y;
      const shift = transform ? y - top : null;
      if (nextTop !== lastTop) {
        css.top = nextTop + 'px';
        lastTop = nextTop;
      }
      if (shift !== lastShift) {
        css.transform = shift === null ? '' : 'translateY(' + shift + 'px)';
        lastShift = shift;
      }
    };
    const sync = () => {
      const selected = drag.value?.from.index === index;
      if (active !== selected) {
        active = selected;
        if (active) {
          cursor.addListener(id, draw);
          progress.addListener(id, draw);
        } else {
          cursor.removeListener(id);
          progress.removeListener(id);
        }
      }
      const z = rowZIndex(active, focused?.value ?? false, true);
      if (z !== lastZ) {
        css.zIndex = String(z);
        lastZ = z;
      }
      draw();
    };
    drag.addListener(id, sync);
    projected.addListener(id, draw);
    focused?.addListener(id, sync);
    sync();
    return () => {
      drag.removeListener(id);
      projected.removeListener(id);
      focused?.removeListener(id);
      cursor.removeListener(id);
      progress.removeListener(id);
    };
  }, [index, top, mode, projected, focused, cursor, drag, progress]);

  return { node, style: undefined };
}
