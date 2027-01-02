import { useMemo } from 'react';
import {
  GestureStateManager,
  type PanGestureConfig,
  usePanGesture
} from 'react-native-gesture-handler';
import { useSharedValue } from 'react-native-reanimated';

import { captureUp } from '../../shared';
import type { Touch } from '../types';
import { begin, cancel, hit, moveAt, release, type Runtime } from './engine';

export function usePan(
  rt: Runtime,
  activationDelay: number,
  editing: (x: number, y: number) => boolean
) {
  const pointer = useSharedValue<Touch | null>(null);

  const config = useMemo<PanGestureConfig>(
    () => ({
      ...(activationDelay > 0
        ? { activateAfterLongPress: activationDelay }
        : { minDistance: 4 }),
      maxPointers: 1,
      shouldCancelWhenOutside: false,
      onTouchesUp: captureUp(pointer),

      onBegin(e) {
        'worklet';
        const point = { x: e.x, y: e.y };
        const slot = hit(rt, point);
        const frame = rt.frame.value;
        if (
          !frame ||
          !slot ||
          rt.drag.value ||
          editing(e.absoluteX, e.absoluteY)
        ) {
          pointer.value = null;
          GestureStateManager.fail(e.handlerTag);
          return;
        }
        pointer.value = { point, slot, revision: frame.revision, id: 0 };
      },

      onActivate(e) {
        'worklet';
        const start = pointer.value;
        const id =
          start &&
          start.revision === rt.frame.value?.revision &&
          !editing(e.absoluteX, e.absoluteY)
            ? begin(rt, start.slot, start.point)
            : 0;
        if (!start || !id) {
          pointer.value = null;
          GestureStateManager.fail(e.handlerTag);
          return;
        }
        pointer.value = { ...start, id };
        moveAt(rt, { x: e.x, y: e.y }, id);
      },

      onUpdate(e) {
        'worklet';
        const id = pointer.value?.id;
        if (!id) return;
        if (e.numberOfPointers > 1) {
          cancel(rt, id);
          pointer.value = null;
        } else moveAt(rt, { x: e.x, y: e.y }, id);
      },

      onDeactivate(e) {
        'worklet';
        const active = pointer.value;
        pointer.value = null;
        if (!active?.id) return;
        if (e.canceled) cancel(rt, active.id);
        else release(rt, active.id, active.up ?? { x: e.x, y: e.y });
      },

      onFinalize() {
        'worklet';
        if (pointer.value?.id) cancel(rt, pointer.value.id);
        pointer.value = null;
      }
    }),
    [activationDelay, editing, pointer, rt]
  );

  return usePanGesture(config);
}
