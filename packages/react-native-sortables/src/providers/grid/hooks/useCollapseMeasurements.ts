import { useMemo } from 'react';

import type { Dimension, MeasurementsContextType } from '../../../types';
import { useMeasurementsContext } from '../../shared';

export type ItemViews = Map<string, HTMLElement>;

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
  return useMemo(() => {
    const views = new Map<string, HTMLElement>();
    return {
      measureItems: () => measureItems(views, dimension, handleItemMeasurement),
      views
    };
  }, [dimension, handleItemMeasurement]);
}
