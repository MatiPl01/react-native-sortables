import type { ReactNode } from 'react';

import type {
  ItemsContextType,
  ItemStateField,
  RenderItem
} from '../../../types';
import { areArraysDifferent } from '../../../utils';

export type Store<I> = ItemsContextType & {
  update: (
    entries: Array<[key: string, item: I]>,
    renderItem?: RenderItem<I>
  ) => void;
};

export function createItemsStore<I>(
  initialItems?: Array<[string, I]>,
  initialRenderItem?: RenderItem<I>
): Store<I> {
  let keys: Array<string> = [];
  const nodes = new Map<string, ReactNode>();
  const meta = new Map<string, { item: I; index: number }>();

  let itemStates: Map<string, Map<string, ItemStateField>> | undefined;

  const syncItemState = (key: string) =>
    itemStates?.get(key)?.forEach(field => field.syncSource());

  const getItemState = <T extends ItemStateField>(
    key: string,
    field: string,
    create: () => T
  ) => {
    itemStates ??= new Map();
    let fields = itemStates.get(key);
    if (!fields) {
      fields = new Map();
      itemStates.set(key, fields);
    }

    const existing = fields.get(field);
    if (existing) return existing as T;

    const state = create();
    fields.set(field, state);
    return state;
  };

  const keyListeners = new Set<() => void>();
  const itemListeners = new Map<string, Set<() => void>>();

  // Track the renderer to detect changes
  let currentRenderer: RenderItem<I> | undefined = initialRenderItem;

  const getKeys = () => keys;
  const getNode = (key: string) => nodes.get(key);

  const subscribeKeys = (listener: () => void) => {
    keyListeners.add(listener);
    return () => keyListeners.delete(listener);
  };

  const subscribeItem = (key: string, listener: () => void) => {
    let set = itemListeners.get(key);
    if (!set) itemListeners.set(key, (set = new Set()));
    set.add(listener);
    return () => {
      set.delete(listener);
      if (!set.size) itemListeners.delete(key);
    };
  };

  // Core logic for init + updates
  function apply(
    entries: Array<[string, I]>,
    renderItem?: RenderItem<I>,
    notify = true
  ) {
    const nextKeys = entries.map(([k]) => k);
    const keysChanged = areArraysDifferent(keys, nextKeys);

    // If renderer changed, we’ll force-recompute all items
    const rendererChanged = renderItem !== currentRenderer;
    currentRenderer = renderItem;

    if (keysChanged) {
      const nextSet = new Set(nextKeys);
      for (const k of keys) {
        if (!nextSet.has(k)) {
          itemStates?.delete(k);
          meta.delete(k);
          nodes.delete(k);
        }
      }
      keys = nextKeys;
    }

    const touched = new Set<string>();

    entries.forEach(([k, item], index) => {
      const prev = meta.get(k);
      const changed =
        rendererChanged || !prev || prev.item !== item || prev.index !== index;

      if (!changed) return;

      const info = { index, item };
      meta.set(k, info);
      // getNode returns undefined only for a key that is not in the store, so
      // an item rendered as undefined is stored as null
      nodes.set(
        k,
        (renderItem ? renderItem(info) : (item as ReactNode)) ?? null
      );
      touched.add(k);
    });

    if (!notify) return;

    if (keysChanged) keyListeners.forEach(fn => fn());
    touched.forEach(k => {
      const subs = itemListeners.get(k);
      if (subs) subs.forEach(fn => fn());
    });
  }

  // Initial snapshot (sync), no notifications
  if (initialItems) apply(initialItems, initialRenderItem, false);

  const update: Store<I>['update'] = (entries, renderItem) =>
    apply(entries, renderItem, true);

  return {
    getItemState,
    getKeys,
    getNode,
    subscribeItem,
    subscribeKeys,
    syncItemState,
    update
  };
}
