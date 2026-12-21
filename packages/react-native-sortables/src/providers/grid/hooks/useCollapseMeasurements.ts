import { useCallback, useMemo } from 'react';
import type { View } from 'react-native';

import { useCustomHandleContext, useMeasurementsContext } from '../../shared';
import {
  type HandleRequest,
  measureHandle,
  type OnHandleMeasured
} from '../handleMeasurement';

export type CollapseMeasurements = ReturnType<typeof useCollapseMeasurements>;

export default function useCollapseMeasurements(onMeasured: OnHandleMeasured) {
  const getHandleView = useCustomHandleContext()?.getHandleView;
  const { handleItemMeasurement } = useMeasurementsContext();

  return useMemo(() => {
    const views = new Map<string, HTMLElement>();

    const measureItems = (request?: HandleRequest) => {
      if (request) {
        const { dimension, key, limit } = request;
        const view = views.get(key);
        if (!view) return onMeasured(request.id);

        const previous = view.style[dimension];
        let grip;
        try {
          view.style[dimension] = `${limit}px`;
          grip = measureHandle(view, getHandleView?.(key), request);
        } finally {
          view.style[dimension] = previous;
        }
        return onMeasured(request.id, grip);
      }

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
  }, [getHandleView, handleItemMeasurement, onMeasured]);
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
