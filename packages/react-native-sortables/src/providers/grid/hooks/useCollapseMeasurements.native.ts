import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { View } from 'react-native';
import { runOnJS } from 'react-native-reanimated';

import { isFabric } from '../../../constants';
import { useMeasurementsContext } from '../../shared';

export type CollapseMeasurements = ReturnType<typeof useCollapseMeasurements>;

export default function useCollapseMeasurements() {
  const { handleItemMeasurement } = useMeasurementsContext();

  return useMemo(() => {
    const requests = new Set<() => void>();
    const measure = () => requests.forEach(request => request());

    const measureItems = () => {
      'worklet';
      runOnJS(measure)();
    };

    return {
      handleItemMeasurement,
      measureItems: isFabric() ? measureItems : undefined,
      requests
    };
  }, [handleItemMeasurement]);
}

export function useItemMeasurement(
  { handleItemMeasurement, measureItems, requests }: CollapseMeasurements,
  key?: string
) {
  const ref = useRef<View>(null);
  const [measuring, setMeasuring] = useState(false);

  useLayoutEffect(() => {
    if (!measureItems || key === undefined) return;
    const request = () => setMeasuring(true);
    requests.add(request);
    return () => {
      requests.delete(request);
    };
  }, [key, measureItems, requests]);

  // Restore shrinking before Fabric paints the measured size.
  useLayoutEffect(() => {
    if (!measuring) return;
    if (ref.current && key !== undefined) {
      const { offsetHeight: height, offsetWidth: width } = ref.current;
      if (height && width) handleItemMeasurement(key, { height, width });
    }
    setMeasuring(false);
  }, [handleItemMeasurement, key, measuring]);

  return { measuring, ref };
}
