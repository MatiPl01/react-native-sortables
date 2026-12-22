import type { ReactNode } from 'react';

import type {
  ItemsContextType,
  ItemStateField,
  RenderItem,
  RenderItemInfo
} from '../../../types';
import { areArraysDifferent } from '../../../utils';

type ItemMeta<I> = RenderItemInfo<I> & {
  fields?: Map<string, ItemStateField>;
  isTeleported?: boolean;
};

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
  const meta = new Map<string, ItemMeta<I>>();

  const getItemState = <T extends ItemStateField>(
    key: string,
    field: string,
    create: (isTeleported: () => boolean) => T
  ) => {
    const item = meta.get(key)!;
    const fields = (item.fields ??= new Map<string, ItemStateField>());
    const existing = fields.get(field);
    if (existing) return existing as T;

    const state = create(() => !!item.isTeleported);
    fields.set(field, state);
    return state;
  };

  const setItemTeleported = (key: string, teleported: boolean) => {
    const item = meta.get(key);
    if (!item) return;
    item.isTeleported = teleported;
    if (!teleported) item.fields?.forEach(field => field.syncSource());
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

      // Fields keep a reference to this entry across reorders.
      if (prev) {
        prev.item = item;
        prev.index = index;
      } else {
        meta.set(k, { index, item });
      }

      // getNode returns undefined only for a key that is not in the store, so
      // an item rendered as undefined is stored as null
      nodes.set(
        k,
        (renderItem ? renderItem({ index, item }) : (item as ReactNode)) ?? null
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
    setItemTeleported,
    subscribeItem,
    subscribeKeys,
    update
  };
}
