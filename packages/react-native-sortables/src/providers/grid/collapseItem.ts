import { useCallback, useMemo } from 'react';
import { StyleSheet, type View } from 'react-native';

import type { Dimension } from '../../types';
import { useMeasurementsContext } from '../shared';

export const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' }
});

export function useCollapseMeasurements(dimension: Dimension) {
  const { handleItemMeasurement } = useMeasurementsContext();
  return useMemo(() => {
    const views = new Map<string, HTMLElement>();
    const measureItems = () => {
      // Batch the writes so the browser only needs one layout before paint.
      const lengths = new Map<HTMLElement, string>();
      try {
        for (const view of views.values()) {
          lengths.set(view, view.style[dimension]);
          view.style[dimension] = 'auto';
        }
        for (const [key, view] of views) {
          const { offsetHeight: height, offsetWidth: width } = view;
          if (height && width) handleItemMeasurement(key, { height, width });
        }
      } finally {
        for (const [view, length] of lengths) view.style[dimension] = length;
      }
    };
    return { measureItems, views };
  }, [dimension, handleItemMeasurement]);
}

export function useCollapseItemRef(
  { views }: ReturnType<typeof useCollapseMeasurements>,
  itemKey: string
) {
  return useCallback(
    (view: null | View) => {
      if (view) views.set(itemKey, view as unknown as HTMLElement);
      else views.delete(itemKey);
    },
    [itemKey, views]
  );
}
