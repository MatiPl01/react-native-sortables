import { createRef, type RefObject } from 'react';
import type { View } from 'react-native';
import { makeMutable, type SharedValue } from 'react-native-reanimated';

import { pose } from '../../motion/utils';
import { send } from '../../shared/platform';
import { createWindow } from '../../virtualization/window/registry';
import {
  createController,
  type Frame,
  install,
  type Runtime,
  type Size
} from '../core';
import type { Flow, Model } from '../layout';
import { createRetention } from '../retention';
import type { Placement } from './slots';

type PlacementUpdate = {
  channel: SharedValue<Placement>;
  next: Placement;
  clear?: Channels;
};

// Switch ownership and remove the old preview in one UI operation. React owns
// the ordered sibling keys. The positioned surface owns their presentation.
function apply(
  runtime: Runtime,
  frame: Frame,
  ack: number,
  updates: PlacementUpdate[],
  origin: SharedValue<number>,
  top: number
) {
  'worklet';
  for (const { channel, next, clear } of updates) {
    channel.value = next;
    if (clear) {
      clear.motion.value = pose();
      clear.size.value = { width: next.width, height: next.height };
    }
  }
  origin.value = top;
  install(runtime, frame, ack);
}

export function channels(initial: Size) {
  return {
    motion: makeMutable(pose()),
    size: makeMutable({ width: initial.width, height: initial.height })
  };
}
type Channels = ReturnType<typeof channels>;

export function createLiveController<T>(initialTop: number) {
  const window = createWindow();
  const pins = createRetention(window);
  const updates = new Map<string, PlacementUpdate>();
  const regular = new WeakSet<RefObject<View | null>>();
  const virtual = {
    origin: makeMutable(initialTop),
    viewport: makeMutable(pose()),
    active: channels({ width: 0, height: 0 })
  };
  const board = createController<T>(true, {
    retain: pins.retain,
    retire: pins.retire,
    dispose: pins.dispose,

    commit(runtime, frame, ack) {
      pins.commit(ack);
      const top = frame.home.bands[frame.layout.tracks.length - 1].top;
      send(
        apply,
        runtime,
        frame,
        ack,
        Array.from(updates.values()),
        virtual.origin,
        top
      );
      updates.clear();
    }
  });
  const { registry } = board;

  function register(
    id: string,
    node: RefObject<View | null>,
    motion: Channels,
    update: PlacementUpdate
  ) {
    const next = update.next;
    // Drop a former grid owner's motion when the same key joins the list.
    const movingToList = next.virtual && regular.delete(node);
    const queued = movingToList ? { ...update, clear: motion } : update;
    updates.set(id, queued);
    if (!next.virtual) {
      regular.add(node);
      registry.set(id, {
        node,
        cell: {
          slot: { section: next.section, index: next.index },
          origin: {
            x: next.x,
            y: next.y,
            width: next.width,
            height: next.height
          },
          masked: false,
          ...motion
        }
      });
    }
    return () => {
      if (updates.get(id) === queued) updates.delete(id);
      if (registry.get(id)?.node === node) registry.delete(id);
    };
  }

  // These two bindings represent a viewport and its current active presentation.
  // They contain no React subtree. The original card reads the active signals.
  function observeViewport(model: Model, home: Flow) {
    const { layout } = model;
    const section = layout.tracks.length - 1;
    const track = layout.tracks[section];
    const y = home.bands[section].top;
    const width = layout.width;
    registry.set('viewport', {
      node: createRef(),
      cell: {
        slot: { section, index: -2 },
        origin: { x: 0, y, width, height: track.viewport },
        masked: false,
        motion: virtual.viewport
      }
    });
    registry.set('activeSignals', {
      node: createRef(),
      cell: {
        slot: { section, index: -3 },
        origin: { x: 0, y: 0, width, height: track.itemHeight },
        masked: false,
        ...virtual.active
      }
    });
  }

  return { ...board, window, virtual, register, observeViewport };
}

export type LiveController<T> = ReturnType<typeof createLiveController<T>>;
