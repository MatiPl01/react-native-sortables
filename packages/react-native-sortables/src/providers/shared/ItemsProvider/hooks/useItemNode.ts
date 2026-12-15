import { useCallback, useSyncExternalStore } from 'react';

import { useItemsContext } from '../ItemsProvider';

export default function useItemNode(itemKey: string) {
  const { getNode, subscribeItem } = useItemsContext();

  const subscribe = useCallback(
    (listener: () => void) => subscribeItem(itemKey, listener),
    [itemKey, subscribeItem]
  );
  const getSnapshot = () => getNode(itemKey);

  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
