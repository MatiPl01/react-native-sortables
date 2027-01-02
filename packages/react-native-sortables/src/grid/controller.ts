import { makeMutable, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { afterPress, type SortableProps } from '../shared';
import { send } from '../shared/platform';
import { editGuard } from './components';
import {
  begin,
  cancel,
  commit,
  dragTo,
  type Frame,
  matches,
  move,
  moveTo,
  type PreviewClock,
  release,
  type Runtime,
  sameOrder
} from './engine';
import type { GridHandle, Registry } from './types';

type Input<T> = Pick<SortableProps<T>, 'data' | 'onDragEnd'> & {
  keys: readonly string[];
  layout: Frame['layout'];
  driver: Frame['driver'];
  duration: number;
  timeout: number;
};

type Pending<T> = { id: number; from: number; to: number; data: T[] };

// These closures run on JS. Their only UI-facing state consists of immutable
// committed snapshots and the per-cell motion channels, never item data.
export function createController<T>(clock = false) {
  const registry: Registry = new Map();
  let input: Input<T> | undefined;
  let frame: Frame | undefined;
  let revision = 0;
  let pending: Pending<T> | undefined;
  let cancelledThrough = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const runtime: Runtime = {
    clock: clock ? makeMutable<PreviewClock['value']>(null) : undefined,
    frame: makeMutable<Frame | null>(null),
    drag: makeMutable<Runtime['drag']['value']>(null),
    sequence: makeMutable(0),
    displace: (motion, target, duration) => {
      'worklet';
      motion.value = duration ? withTiming(target, { duration }) : target;
    },
    request: (version, id, from, to) => {
      'worklet';
      scheduleOnRN(publish, version, id, from, to);
    }
  };

  function retire() {
    if (timer != null) clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  }

  function reject(id?: number) {
    if (id != null && id !== pending?.id) return;
    // A published worklet request may already be queued on JS. Fence it
    // before waiting for the UI runtime to process cancellation.
    const token = id ?? pending?.id ?? runtime.drag.value?.id;
    if (token) cancelledThrough = Math.max(cancelledThrough, token);
    retire();
    send(cancel, runtime, token);
  }

  function publish(version: number, id: number, from: number, to: number) {
    if (!input || version !== frame?.revision) return;
    const cell = registry.get(input.keys[from]);
    afterPress(cell?.node.current, () => deliver(version, id, from, to));
  }

  function deliver(version: number, id: number, from: number, to: number) {
    if (
      !input ||
      version !== frame?.revision ||
      pending ||
      id <= cancelledThrough
    )
      return;
    // A JS request queued before cancellation may arrive after it.
    const active = runtime.drag.value;
    if (active?.id !== id || active.phase !== 'pending') return;
    const data = move(input.data, from, to);
    if (from !== to) {
      pending = { id, from, to, data };
      timer = setTimeout(() => reject(id), input.timeout);
    } else {
      send(cancel, runtime, id);
    }
    try {
      input.onDragEnd({
        data,
        key: input.keys[from],
        fromIndex: from,
        toIndex: to
      });
    } catch (error) {
      reject(id);
      throw error;
    }
  }

  function observe(next: Input<T>) {
    const previous = input;
    input = next;
    if (
      previous &&
      previous.layout === next.layout &&
      previous.driver === next.driver &&
      previous.duration === next.duration &&
      sameOrder(previous.keys, next.keys)
    )
      return;

    const nextFrame: Frame = {
      revision: ++revision,
      layout: next.layout,
      driver: next.driver,
      duration: next.duration,
      cells: next.keys.map(key => {
        const cell = registry.get(key);
        if (!cell) throw new Error(`Missing grid cell for ${key}`);
        return { masked: cell.masked, motion: cell.motion };
      })
    };
    // A cloned or late array can have the same keys as a newer proposal.
    // Only the exact returned array can take the shortcut.
    const ack =
      frame &&
      pending &&
      next.data === pending.data &&
      matches(frame, nextFrame, pending)
        ? pending.id
        : 0;
    retire();
    frame = nextFrame;
    send(commit, runtime, frame, ack);
  }

  function dispose() {
    retire();
    frame = undefined;
    input = undefined;
    send(commit, runtime, null, 0);
  }

  const handle: GridHandle = {
    begin: index => send(begin, runtime, index),
    moveTo: index => send(moveTo, runtime, index),
    release: () => send(release, runtime),
    cancel: () => reject(),
    drag: (from, to) => send(dragTo, runtime, from, to),

    inspect(details = false) {
      const drag = runtime.drag.value;
      const keys = input?.keys ?? [];
      return {
        revision,
        phase: drag?.phase ?? 'idle',
        fromIndex: drag?.from ?? null,
        toIndex: drag?.to ?? null,
        keys,
        cells: details
          ? keys.map(key => {
              const cell = registry.get(key)!;
              const box = cell.node.current?.getBoundingClientRect();
              return {
                key,
                masked: cell.masked,
                ...cell.motion.value,
                rect: box && {
                  x: box.x,
                  y: box.y,
                  width: box.width,
                  height: box.height
                }
              };
            })
          : undefined
      };
    }
  };

  return {
    runtime,
    registry,
    isProposal: (data: readonly unknown[], id: number) =>
      pending?.id === id && pending.data === data,
    observe,
    dispose,
    handle,
    editing: editGuard(registry)
  };
}
