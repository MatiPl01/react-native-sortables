import { useCallback, useMemo } from 'react';
import type { View } from 'react-native';

import { useMeasurementsContext } from '../../shared';
import type { HandleRefs } from '../../shared/DragLayoutContext';
import {
  type HandleRequest,
  measureHandle,
  type OnHandleMeasured
} from '../handleMeasurement';

export type CollapseMeasurements = ReturnType<typeof useCollapseMeasurements>;

export default function useCollapseMeasurements(onMeasured?: OnHandleMeasured) {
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

    const handleRefs: HandleRefs | undefined = onMeasured && new Map();
    const measureCollapsedHandle = ({
      dimension,
      id,
      key,
      limit
    }: HandleRequest) => {
      const view = views.get(key);
      const handle = handleRefs?.get(key)?.current;
      if (!view || !handle) return onMeasured?.(id);

      const previous = view.style[dimension];
      let measurement;
      try {
        view.style[dimension] = `${limit}px`;
        measurement = measureHandle(view, handle, dimension);
      } finally {
        view.style[dimension] = previous;
      }
      onMeasured?.(id, measurement);
    };

    return {
      handleRefs,
      measureCollapsedHandle: handleRefs && measureCollapsedHandle,
      measureItems,
      views
    };
  }, [handleItemMeasurement, onMeasured]);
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

  return { measuring: false, probeStyle: undefined, ref };
}
