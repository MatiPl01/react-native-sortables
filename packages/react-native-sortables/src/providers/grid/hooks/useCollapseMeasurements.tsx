import { useMemo } from 'react';
import type { View } from 'react-native';

import type {
  CollapseMeasurements,
  Dimension,
  MeasurementsContextType
} from '../../../types';
import { useMeasurementsContext } from '../../shared';

type ItemViews = Map<string, HTMLElement>;

function measureItems(
  views: ItemViews,
  dimension: Dimension,
  onMeasure: MeasurementsContextType['handleItemMeasurement']
) {
  // Batch the writes so the browser only needs one layout before paint.
  const lengths = new Map<HTMLElement, string>();
  try {
    for (const view of views.values()) {
      lengths.set(view, view.style[dimension]);
      view.style[dimension] = 'auto';
    }
    for (const [key, view] of views) {
      const { offsetHeight: height, offsetWidth: width } = view;
      if (height && width) onMeasure(key, { height, width });
    }
  } finally {
    for (const [view, length] of lengths) view.style[dimension] = length;
  }
}

export default function useCollapseMeasurements(dimension: Dimension) {
  const { handleItemMeasurement } = useMeasurementsContext();
  return useMemo<CollapseMeasurements>(() => {
    const views = new Map<string, HTMLElement>();
    return {
      getItemRef: (key: string) => (view: null | View) => {
        if (view) views.set(key, view as unknown as HTMLElement);
        else views.delete(key);
      },
      measureItems: () => measureItems(views, dimension, handleItemMeasurement)
    };
  }, [dimension, handleItemMeasurement]);
}
