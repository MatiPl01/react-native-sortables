import type { SetStateAction } from 'react';
import { useSyncExternalStore } from 'react';

import { useItemContext } from '../ItemContextProvider';
import { useItemsContext } from '../ItemsProvider';
import { useIsInPortalOutlet } from '../PortalOutletProvider';

type Listener = () => void;

function subscribeTo(listeners: Set<Listener>, onEmpty?: Listener) {
  return (listener: Listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
      if (!listeners.size) onEmpty?.();
    };
  };
}

function createState<T>(initial: T) {
  let value = initial;
  let sourceValue = initial;
  const source = new Set<Listener>();
  const portal = new Set<Listener>();

  const syncSource = () => {
    if (Object.is(sourceValue, value)) return;
    sourceValue = value;
    source.forEach(notify => notify());
  };

  const setValue = (update: SetStateAction<T>) => {
    const next =
      typeof update === 'function' ? (update as (prev: T) => T)(value) : update;
    if (Object.is(value, next)) return;

    value = next;
    if (portal.size) portal.forEach(notify => notify());
    else syncSource();
  };

  return {
    getPortalSnapshot: () => value,
    getSourceSnapshot: () => sourceValue,
    setValue,
    subscribePortal: subscribeTo(portal, syncSource),
    subscribeSource: subscribeTo(source),
    syncSource
  };
}

/** Local UI state shared by an item and its active portal copy. */
export default function useItemState<T>(field: string, initial: T) {
  const { itemKey } = useItemContext();
  const { getItemState } = useItemsContext();
  const inPortal = useIsInPortalOutlet();
  const state = getItemState(itemKey, field, () => createState(initial));
  const getSnapshot = inPortal
    ? state.getPortalSnapshot
    : state.getSourceSnapshot;
  const value = useSyncExternalStore(
    inPortal ? state.subscribePortal : state.subscribeSource,
    getSnapshot,
    getSnapshot
  );

  return [value, state.setValue] as const;
}
