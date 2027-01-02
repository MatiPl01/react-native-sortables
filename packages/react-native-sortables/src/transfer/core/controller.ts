import { createRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { makeMutable } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { afterPress } from '../../shared';
import { moveBetween } from '../../shared/moveBetween';
import { editGuard, handoff, send } from '../../shared/platform';
import {
  type Flow,
  type Model,
  rememberKeys,
  rememberProposal,
  samePositions,
  sameTracks
} from '../layout';
import type {
  Intent,
  TransferBoardProps,
  TransferHandle,
  TransferSection
} from '../types';
import { begin, cancel, install, moveAt, moveTo, release } from './drag';
import type { Cell, Frame, Landing, Runtime } from './runtime';

export type Registry = Map<
  string,
  { cell: Cell; node: RefObject<View | null> }
>;
export type PreviewPort<T> = {
  show(id: number, item: T): void;
  hide(id: number): void;
};
export type LiveOwner = {
  retain: (id: number, source: number, target: number) => void;
  retire: (id: number, distant: boolean) => void;
  commit: (rt: Runtime, frame: Frame, ack: number) => void;
  dispose: () => void;
};

type Input<T> = {
  props: TransferBoardProps<T>;
  duration: number;
  model: Model;
  home: Flow;
};

type Expected<T> = { id: number; sections: TransferSection<T>[] };

// An unrelated render cannot acknowledge the proposal. Conservative on cloned
// arrays or changed constraints, which go through the recovery path instead.
function matches<T>(prev: Input<T>, next: Input<T>, expected: Expected<T>) {
  return (
    sameTracks(prev.model.layout, next.model.layout) &&
    prev.props.getItemWidth === next.props.getItemWidth &&
    next.props.sections.every(
      (section, i) => section.data === expected.sections[i].data
    )
  );
}

export function createController<T>(withList: boolean, owner?: LiveOwner) {
  const node = createRef<View>();
  const registry: Registry = new Map();
  const port = createRef<PreviewPort<T>>();
  let input: Input<T> | undefined;
  let frame: Frame | undefined;
  let revision = 0;
  let cancelledThrough = 0;
  let pending: Expected<T> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const runtime: Runtime = {
    frame: makeMutable<Frame | null>(null),
    drag: makeMutable<Runtime['drag']['value']>(null),
    extent: makeMutable(0),
    sequence: makeMutable(0),
    point: makeMutable({ x: 0, y: 0 }),
    list: withList
      ? {
          landing: owner ? makeMutable<Landing | null>(null) : undefined,
          sourceIndex: makeMutable(-1),
          insertAt: makeMutable(-1),
          offset: makeMutable(0),
          edge: makeMutable(0),
          dwell: makeMutable(0),
          requestOffset: makeMutable(-1)
        }
      : null,
    request: (version, id, move) => {
      'worklet';
      scheduleOnRN(publish, version, id, move);
    },
    retire: owner
      ? (id, distant) => {
          'worklet';
          scheduleOnRN(unpin, id, distant);
        }
      : undefined,
    preview: (version, id, index) => {
      'worklet';
      scheduleOnRN(preview, version, id, index);
    }
  };

  function unpin(id: number, distant: boolean) {
    owner?.retire(id, distant);
  }

  function preview(version: number, id: number, index: number) {
    if (index < 0) return port.current?.hide(id);
    if (!input || frame?.revision !== version || runtime.drag.value?.id !== id)
      return;
    if (owner) return owner.retain(id, index, -1);
    const list = input.props.sections[input.props.sections.length - 1];
    port.current?.show(id, list.data[index]);
  }

  function retire() {
    if (timer != null) clearTimeout(timer);
    timer = undefined;
    pending = undefined;
  }

  function reject(id?: number) {
    if (id != null && pending?.id !== id) return;
    // A worklet may already have queued a proposal while JS was busy.
    const token = id ?? pending?.id ?? runtime.drag.value?.id;
    if (token) cancelledThrough = Math.max(cancelledThrough, token);
    retire();
    send(cancel, runtime, token);
  }

  function publish(version: number, id: number, intent: Intent) {
    afterPress(node.current, () => deliver(version, id, intent));
  }

  function deliver(version: number, id: number, { from, to }: Intent) {
    if (
      !input ||
      frame?.revision !== version ||
      pending ||
      id <= cancelledThrough
    )
      return;
    const active = runtime.drag.value;
    if (active?.id !== id || active.phase !== 'pending') return;

    const { props, model } = input;
    const move = {
      key: model.keys[from.section][from.index],
      fromSection: props.sections[from.section].key,
      fromIndex: from.index,
      toSection: props.sections[to.section].key,
      toIndex: to.index
    };
    const sections = moveBetween(props.sections, move, props.keyExtractor);
    if (!sections) return reject();

    rememberProposal(model, move, sections, props.keyExtractor);
    pending = { id, sections };
    owner?.retain(
      id,
      props.sections[from.section].virtual ? from.index : -1,
      props.sections[to.section].virtual ? to.index : -1
    );
    timer = setTimeout(() => reject(id), props.decisionTimeout ?? 2500);

    try {
      props.onDragEnd({ ...move, sections });
    } catch (error) {
      reject(id);
      throw error;
    }
  }

  function observe(next: Input<T>) {
    const previous = input;
    input = next;

    if (withList && previous?.model !== next.model)
      rememberKeys(
        next.props.sections,
        next.props.keyExtractor,
        next.model.keys
      );

    const ack =
      previous && pending && matches(previous, next, pending) ? pending.id : 0;
    if (
      !ack &&
      previous &&
      previous.duration === next.duration &&
      samePositions(previous.model, next.model)
    )
      return;

    const cells = Array.from(registry.values(), entry => entry.cell);
    frame = {
      revision: ++revision,
      cells,
      duration: next.duration,
      native: !owner && handoff === 'relative',
      layout: next.model.layout,
      home: next.home
    };

    retire();
    if (owner) owner.commit(runtime, frame, ack);
    else send(install, runtime, frame, ack);
  }

  function slot(key: string, index: number) {
    const section =
      frame?.layout.tracks.findIndex(track => track.key === key) ?? -1;
    return { section, index };
  }

  const handle: TransferHandle = {
    begin: (key, index) => send(begin, runtime, slot(key, index)),
    moveAt: (x, y) => send(moveAt, runtime, { x, y }),
    moveTo: (key, index) => send(moveTo, runtime, slot(key, index)),
    release: () => send(release, runtime),
    cancel: () => reject(),

    scrollTo(index) {
      if (!frame || !runtime.list || !Number.isInteger(index)) return;
      const last = frame.layout.tracks.length - 1;
      const list = frame.layout.tracks[last];
      if (!list?.viewport) return;
      const height = frame.home.bands[last].height;
      const max = Math.max(
        0,
        (list.count + Number(index === list.count)) * list.itemHeight - height
      );
      runtime.list.requestOffset.value = Math.max(
        0,
        Math.min(max, (index + 0.5) * list.itemHeight - height / 2)
      );
    },

    drag(a, i, b, j) {
      send(runDrag, runtime, { from: slot(a, i), to: slot(b, j) });
    },

    inspect(details = false) {
      const drag = runtime.drag.value;
      return {
        revision,
        phase: drag?.phase ?? 'idle',
        fromSection: drag
          ? (frame?.layout.tracks[drag.from.section]?.key ?? null)
          : null,
        toSection: drag?.to
          ? (frame?.layout.tracks[drag.to.section]?.key ?? null)
          : null,
        fromIndex: drag?.from.index ?? null,
        toIndex: drag?.to?.index ?? null,
        offset: runtime.list?.offset.value ?? 0,
        cells: details
          ? Array.from(registry, ([id, { cell, node }]) => {
              const r = node.current?.getBoundingClientRect();
              return {
                id,
                masked: cell.masked,
                ...cell.motion.value,
                rect: r && { x: r.x, y: r.y, width: r.width, height: r.height }
              };
            })
          : undefined
      };
    }
  };

  function dispose() {
    input = undefined;
    frame = undefined;
    retire();
    owner?.dispose();
    send(install, runtime, null, 0);
  }

  return {
    runtime,
    port,
    registry,
    observe,
    handle,
    dispose,
    node,
    editing: editGuard(node)
  };
}

function runDrag(rt: Runtime, move: Intent) {
  'worklet';
  const id = begin(rt, move.from);
  if (id) {
    moveTo(rt, move.to);
    release(rt, id);
  }
}
