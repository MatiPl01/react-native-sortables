import { useCallback, useMemo } from 'react';
import type { View } from 'react-native';

import { useMeasurementsContext } from '../../shared';

export type CollapseMeasurements = ReturnType<typeof useCollapseMeasurements>;

export default function useCollapseMeasurements() {
  const { handleItemMeasurement } = useMeasurementsContext();

  return useMemo(() => {
    const views = new Map<string, HTMLElement>();

    const measureItems = () => {
      // Batch writes before reads to measure every card in one browser layout.
      try {
        for (const view of views.values()) view.style.flexShrink = '0';

        for (const [key, view] of views) {
          const { offsetHeight: height, offsetWidth: width } = view;
          if (height && width) handleItemMeasurement(key, { height, width });
        }
      } finally {
        for (const view of views.values()) view.style.flexShrink = '1';
      }
    };

    return { measureItems, views };
  }, [handleItemMeasurement]);
}

export function useItemMeasurement(
  { views }: CollapseMeasurements,
  key?: string
) {
  const ref = useCallback(
    (view: null | View) => {
      if (key === undefined) return;
      if (view) views.set(key, view as unknown as HTMLElement);
      else views.delete(key);
    },
    [key, views]
  );

  return { measuring: false, ref };
}
