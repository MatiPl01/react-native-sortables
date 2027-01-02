import { useMemo } from 'react';
import {
  GestureStateManager,
  type PanGestureConfig,
  usePanGesture
} from 'react-native-gesture-handler';
import { type SharedValue, useSharedValue } from 'react-native-reanimated';

import { captureUp } from '../../shared';
import { hit } from '../layout';
import type { Touch } from '../types';
import { beginAt, cancel, moveAt, release } from './drag';
import type { Runtime } from './runtime';

export type Clip = { height: number; offset: SharedValue<number> };

export function useTransferPan(
  runtime: Runtime,
  activationDelay: number,
  editing: (x: number, y: number) => boolean,
  clip?: Clip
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
        const frame = runtime.frame.value;
        const slot =
          frame &&
          hit(frame.layout, frame.home, point, runtime.list?.offset.value ?? 0);
        if (
          !frame ||
          !slot ||
          runtime.drag.value ||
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
        const scrollBottom =
          clip && clip.offset.value > 0 ? clip.height + clip.offset.value : 0;
        const id =
          start &&
          start.revision === runtime.frame.value?.revision &&
          !editing(e.absoluteX, e.absoluteY)
            ? beginAt(runtime, start.point, start.slot, scrollBottom)
            : 0;
        if (!start || !id) {
          pointer.value = null;
          GestureStateManager.fail(e.handlerTag);
          return;
        }
        pointer.value = { ...start, id };
        moveAt(runtime, { x: e.x, y: e.y }, id);
      },

      onUpdate(e) {
        'worklet';
        const id = pointer.value?.id;
        if (!id) return;
        if (e.numberOfPointers > 1) {
          cancel(runtime, id);
          pointer.value = null;
        } else moveAt(runtime, { x: e.x, y: e.y }, id);
      },

      onDeactivate(e) {
        'worklet';
        const active = pointer.value;
        pointer.value = null;
        if (!active?.id) return;
        const point = active.up ?? { x: e.x, y: e.y };
        // The bottom of a growing board can be hidden behind its scroll view.
        const y = point.y - (clip?.offset.value ?? 0);
        if (e.canceled || (clip && (y < 0 || y >= clip.height)))
          cancel(runtime, active.id);
        else release(runtime, active.id, point);
      },

      onFinalize() {
        'worklet';
        const id = pointer.value?.id;
        if (id) cancel(runtime, id);
        pointer.value = null;
      }
    }),
    [activationDelay, clip, editing, pointer, runtime]
  );

  return usePanGesture(config);
}
