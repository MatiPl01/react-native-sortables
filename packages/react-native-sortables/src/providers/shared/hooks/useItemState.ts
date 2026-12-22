import type { Dispatch, SetStateAction } from 'react';
import { useSyncExternalStore } from 'react';

import { useItemContext } from '../ItemContextProvider';
import { useItemsContext } from '../ItemsProvider';
import { useIsInPortalOutlet } from '../PortalOutletProvider';

type InitialState<T> = (() => T) | T;
type Listener = () => void;

function subscribeTo(listeners: Set<Listener>) {
  return (listener: Listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
}

function createState<T>(initial: InitialState<T>, isTeleported: () => boolean) {
  let value = typeof initial === 'function' ? (initial as () => T)() : initial;
  let sourceValue = value;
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
    portal.forEach(notify => notify());
    if (!isTeleported()) syncSource();
  };

  return {
    getPortalSnapshot: () => value,
    getSourceSnapshot: () => sourceValue,
    setValue,
    subscribePortal: subscribeTo(portal),
    subscribeSource: subscribeTo(source),
    syncSource
  };
}

/** Local UI state shared by an item and its active portal copy. */
export default function useItemState<T>(
  field: string,
  initial: InitialState<T>
): [T, Dispatch<SetStateAction<T>>] {
  const { itemKey } = useItemContext();
  const { getItemState } = useItemsContext();
  const inPortal = useIsInPortalOutlet();
  const state = getItemState(itemKey, field, isTeleported =>
    createState(initial, isTeleported)
  );
  const getSnapshot = inPortal
    ? state.getPortalSnapshot
    : state.getSourceSnapshot;
  const value = useSyncExternalStore(
    inPortal ? state.subscribePortal : state.subscribeSource,
    getSnapshot,
    getSnapshot
  );

  return [value, state.setValue];
}
