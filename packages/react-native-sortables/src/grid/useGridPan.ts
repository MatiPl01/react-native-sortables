import { useMemo } from 'react';
import type { PanGestureConfig } from 'react-native-gesture-handler';
import {
  GestureStateManager,
  usePanGesture
} from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';

import { captureUp, type DragPointer } from '../shared';
import { begin, cancel, hit, moveBy, release, type Runtime } from './engine';

type Grab = DragPointer & {
  x: number;
  y: number;
  index: number;
  revision: number;
};

export function useGridPan(
  rt: Runtime,
  activationDelay: number,
  editing: () => boolean
) {
  const pointer = useSharedValue<Grab | null>(null);

  const config = useMemo<PanGestureConfig>(
    () => ({
      ...(activationDelay > 0
        ? { activateAfterLongPress: activationDelay }
        : { minDistance: 4 }),
      maxPointers: 1,
      shouldCancelWhenOutside: false,
      onTouchesUp: captureUp(pointer),

      onBegin(event) {
        'worklet';
        const frame = rt.frame.value;
        const { x, y } = event;
        const index = frame && hit(x, y, frame.layout, frame.cells.length);
        if (
          !frame ||
          index == null ||
          index < 0 ||
          rt.drag.value ||
          editing()
        ) {
          pointer.value = null;
          GestureStateManager.fail(event.handlerTag);
          return;
        }
        pointer.value = { x, y, index, revision: frame.revision, id: 0 };
      },

      onActivate(event) {
        'worklet';
        const grab = pointer.value;
        const id =
          grab && grab.revision === rt.frame.value?.revision && !editing()
            ? begin(rt, grab.index)
            : 0;
        if (!grab || !id) {
          pointer.value = null;
          GestureStateManager.fail(event.handlerTag);
          return;
        }
        pointer.value = { ...grab, id };
        moveBy(rt, id, event.x - grab.x, event.y - grab.y);
      },

      onUpdate(event) {
        'worklet';
        const grab = pointer.value;
        if (!grab?.id) return;
        if (event.numberOfPointers > 1) {
          cancel(rt, grab.id);
          pointer.value = null;
          return;
        }
        moveBy(rt, grab.id, event.x - grab.x, event.y - grab.y);
      },

      onDeactivate(event) {
        'worklet';
        const grab = pointer.value;
        pointer.value = null;
        if (!grab?.id) return;
        if (event.canceled) return cancel(rt, grab.id);
        const up = grab.up ?? event;
        moveBy(rt, grab.id, up.x - grab.x, up.y - grab.y);
        release(rt, grab.id);
      },

      onFinalize() {
        'worklet';
        const id = pointer.value?.id;
        if (id) cancel(rt, id);
        pointer.value = null;
      }
    }),
    [activationDelay, editing, pointer, rt]
  );

  return usePanGesture(config);
}
