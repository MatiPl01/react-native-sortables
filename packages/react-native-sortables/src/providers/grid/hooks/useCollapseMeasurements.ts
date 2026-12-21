import { useLayoutEffect, useMemo, useRef } from 'react';
import type { View } from 'react-native';
import type { AnimatedRef } from 'react-native-reanimated';

import {
  type HandleRequest,
  measureHandle,
  type OnHandleMeasured
} from '../../../utils';
import { useMeasurementsContext } from '../../shared';

type Cell = {
  handle?: AnimatedRef<View>;
  view: HTMLElement;
};

export type CollapseMeasurements = ReturnType<typeof useCollapseMeasurements>;

export default function useCollapseMeasurements(onMeasured: OnHandleMeasured) {
  const { handleItemMeasurement } = useMeasurementsContext();

  return useMemo(() => {
    const cells = new Map<string, Cell>();

    const measureItems = (request?: HandleRequest) => {
      if (request) {
        const { dimension, key, limit } = request;
        const cell = cells.get(key);
        if (!cell?.handle?.current) return onMeasured(request.id);
        const { view } = cell;

        const previous = view.style[dimension];
        let grip;
        try {
          view.style[dimension] = `${limit}px`;
          grip = measureHandle(view, cell.handle.current, request);
        } finally {
          view.style[dimension] = previous;
        }
        return onMeasured(request.id, grip);
      }

      // Batch writes before reads to measure every card in one browser layout.
      try {
        for (const { view } of cells.values()) view.style.flexShrink = '0';

        for (const [key, { view }] of cells) {
          const { offsetHeight: height, offsetWidth: width } = view;
          if (height && width) handleItemMeasurement(key, { height, width });
        }
      } finally {
        for (const { view } of cells.values()) view.style.flexShrink = '1';
      }
    };

    return { cells, measureItems };
  }, [handleItemMeasurement, onMeasured]);
}

export function useItemMeasurement(
  { cells }: CollapseMeasurements,
  key?: string
) {
  const ref = useRef<View>(null);

  useLayoutEffect(() => {
    if (key === undefined || !ref.current) return;
    cells.set(key, { view: ref.current as unknown as HTMLElement });
    return () => {
      cells.delete(key);
    };
  }, [cells, key]);

  return { measuring: false, probeStyle: undefined, ref };
}
