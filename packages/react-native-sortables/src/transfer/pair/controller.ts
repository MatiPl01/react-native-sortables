import { createRef } from 'react';
import type { View } from 'react-native';
import { makeMutable, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { moveBetween } from '../../shared/moveBetween';
import { editGuard, send } from '../../shared/platform';
import { createWindow } from '../../virtualization/window/registry';
import { createRetention } from '../retention';
import type { Intent, Slot, TransferSection } from '../types';
import {
  begin,
  cancel,
  type Frame,
  install,
  jump,
  moveAt,
  moveTo,
  release,
  run,
  type Runtime
} from './engine';
import {
  type PairHandle,
  type PairLayout,
  type PairProps,
  pendingBox,
  rememberPair
} from './model';

type Port<T> = {
  show(id: number, key: string, item: T): void;
  hide(id: number): void;
};
type Position = { cell: SharedValue<number>; index: number };

function apply(rt: Runtime, frame: Frame, rows: Position[]) {
  'worklet';
  // Apply new physical row positions and clear the open gaps together.
  for (const { cell, index } of rows) cell.value = index;
  install(rt, frame);
}

export function createPair<T>() {
  const root = createRef<View>();
  const port = createRef<Port<T>>();
  const windows = [createWindow(), createWindow()];
  const pins = windows.map(createRetention);
  const updates = new Set<Position>();
  let input: PairProps<T> | undefined;
  let frame: Frame | undefined;
  let revision = 0;
  let cancelledThrough = 0;
  let pending:
    | { id: number; to: Slot; sections?: TransferSection<T>[] }
    | undefined;
  let stop: (() => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const rt: Runtime = {
    frame: makeMutable<Frame | null>(null),
    drag: makeMutable<Runtime['drag']['value']>(null),
    point: makeMutable({ x: 0, y: 0 }),
    box: makeMutable({ x: 0, y: 0, width: 0, height: 0 }),
    sequence: makeMutable(0),
    held: makeMutable<string | null>(null),
    panes: windows.map(() => ({
      offset: makeMutable(0),
      edge: makeMutable(0),
      jump: makeMutable(-1)
    })),

    lift(version, id, from) {
      'worklet';
      scheduleOnRN(showPreview, version, id, from);
    },

    publish(version, id, move) {
      'worklet';
      scheduleOnRN(requestMove, version, id, move);
    },

    retire(id) {
      'worklet';
      scheduleOnRN(clearPreview, id);
    }
  };

  function clearPending() {
    stop?.();
    stop = undefined;
    if (timer != null) clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  }

  function reject(id?: number) {
    if (id != null && pending?.id !== id) return;
    const token = id ?? pending?.id ?? rt.drag.value?.id;
    if (token) cancelledThrough = Math.max(cancelledThrough, token);
    clearPending();
    send(cancel, rt, token);
  }

  function showPreview(version: number, id: number, from: Slot) {
    if (
      !input ||
      version !== frame?.revision ||
      id <= cancelledThrough ||
      rt.drag.value?.id !== id
    )
      return;
    if (!port.current) return reject();
    const item = input.sections[from.section].data[from.index];
    pins[from.section].retain(id, from.index, -1);
    port.current.show(id, input.keyExtractor(item), item);
  }

  function clearPreview(id: number) {
    if (pending?.id === id) clearPending();
    port.current?.hide(id);
    for (const pin of pins) pin.retire(id);
  }

  function requestMove(version: number, id: number, { from, to }: Intent) {
    if (
      !input ||
      version !== frame?.revision ||
      pending ||
      id <= cancelledThrough ||
      rt.drag.value?.id !== id
    )
      return;
    const targetCount = input.sections[to.section].data.length;
    pending = { id, to };
    timer = setTimeout(() => reject(id), input.decisionTimeout ?? 2500);

    function deliver() {
      if (
        !input ||
        version !== frame?.revision ||
        id !== pending?.id ||
        rt.drag.value?.phase !== 'pending'
      )
        return;

      const { sections, keyExtractor, onDragEnd } = input;
      const move = {
        key: keyExtractor(sections[from.section].data[from.index]),
        fromSection: sections[from.section].key,
        fromIndex: from.index,
        toSection: sections[to.section].key,
        toIndex: to.index
      };
      const next = moveBetween(sections, move, keyExtractor);
      if (!next) return reject(id);

      pins[to.section].retain(
        id,
        from.section === to.section ? from.index : -1,
        to.index
      );
      pending.sections = next;
      rememberPair(next, keyExtractor);

      try {
        onDragEnd({ ...move, sections: next });
      } catch (error) {
        reject(id);
        throw error;
      }
    }

    // A scroll jump may still be filling its window. For append use the
    // preceding row. An empty pane has no physical binding to wait for.
    if (!targetCount) deliver();
    else
      stop = windows[to.section].whenMounted(
        Math.min(to.index, targetCount - 1),
        deliver
      );
  }

  function observe(props: PairProps<T>, layout: PairLayout) {
    const previous = input;
    input = props;
    if (
      previous &&
      frame &&
      previous.keyExtractor === props.keyExtractor &&
      props.sections.every((s, i) => s.data === previous.sections[i].data) &&
      frame.duration === layout.duration &&
      JSON.stringify(frame.lanes) === JSON.stringify(layout.lanes)
    )
      return;

    rememberPair(props.sections, props.keyExtractor);
    const receipt = pending?.sections;
    let ack = 0;
    if (
      pending &&
      receipt &&
      props.sections.every(
        (s, i) => s.key === receipt[i].key && s.data === receipt[i].data
      )
    ) {
      // Do not wait forever for a slot scrolled away during a delayed decision.
      const { to } = pending;
      if (
        windows[to.section].isMounted(to.index) ||
        pendingBox(layout, to, rt.panes[to.section].offset.value).height > 0
      )
        ack = pending.id;
    }

    for (const pin of pins) pin.commit(ack);
    clearPending();
    frame = { ...layout, revision: ++revision };
    send(apply, rt, frame, Array.from(updates));
    updates.clear();
  }

  function slot(key: string, index: number) {
    return {
      section: frame?.lanes.findIndex(lane => lane.key === key) ?? -1,
      index
    };
  }

  const handle: PairHandle = {
    begin: (key, i) => send(begin, rt, slot(key, i)),
    moveAt: (x, y) => send(moveAt, rt, { x, y }),
    moveTo: (key, i) => send(moveTo, rt, slot(key, i)),
    release: () => send(release, rt),
    cancel: () => reject(),
    drag: (a, i, b, j) => send(run, rt, { from: slot(a, i), to: slot(b, j) }),
    scrollTo: (index, key?: string) =>
      send(jump, rt, key == null ? { section: 0, index } : slot(key, index)),

    inspect() {
      const d = rt.drag.value;
      const panes = windows.map((window, i) => {
        const mounted = window.mounted().sort((a, b) => a - b);
        return {
          key: frame?.lanes[i].key ?? '',
          offset: rt.panes[i].offset.value,
          mounted,
          retained: window.snapshot().filter(index => !window.isMounted(index))
        };
      });
      return {
        revision,
        phase: d?.phase ?? 'idle',
        preview: rt.held.value != null,
        panes,
        fromSection: d ? panes[d.from.section].key : null,
        fromIndex: d?.from.index ?? null,
        toSection: d?.to ? panes[d.to.section].key : null,
        toIndex: d?.to?.index ?? null,
        offset: panes[d?.to?.section ?? 0].offset
      };
    }
  };

  function dispose() {
    clearPending();
    for (const pin of pins) pin.dispose();
    input = frame = undefined;
    send(install, rt, null);
  }

  return {
    rt,
    root,
    port,
    handle,
    windows,
    updates,
    observe,
    dispose,
    editing: editGuard(root)
  };
}

export type Pair<T> = ReturnType<typeof createPair<T>>;
