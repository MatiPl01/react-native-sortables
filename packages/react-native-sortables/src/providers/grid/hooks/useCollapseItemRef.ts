import { useCallback } from 'react';
import { StyleSheet, type View } from 'react-native';

import { useIsInPortalOutlet } from '../../shared';
import type { ItemViews } from './useCollapseMeasurements';

export const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' }
});

export default function useCollapseItemRef(views: ItemViews, itemKey: string) {
  const isTeleported = useIsInPortalOutlet();
  const ref = useCallback(
    (view: null | View) => {
      if (view) views.set(itemKey, view as unknown as HTMLElement);
      else views.delete(itemKey);
    },
    [itemKey, views]
  );
  return isTeleported ? undefined : ref;
}
