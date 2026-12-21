import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { View } from 'react-native';
import type { AnimatedRef } from 'react-native-reanimated';
import { runOnJS, runOnUI } from 'react-native-reanimated';

import { isFabric } from '../../../constants';
import {
  type HandleRequest,
  measureHandle,
  type OnHandleMeasured
} from '../../../utils';
import { useMeasurementsContext } from '../../shared';

type Request = 'expand' | HandleRequest;

type Cell = {
  handle?: AnimatedRef<View>;
  start: (request: Request) => void;
};

export type CollapseMeasurements = ReturnType<typeof useCollapseMeasurements>;

export default function useCollapseMeasurements(onMeasured: OnHandleMeasured) {
  const { handleItemMeasurement } = useMeasurementsContext();

  return useMemo(() => {
    const cells = new Map<string, Cell>();
    const finish = runOnUI(onMeasured);

    function requestMeasurement(request?: HandleRequest) {
      if (!request) return cells.forEach(cell => cell.start('expand'));
      const cell = cells.get(request.key);
      if (cell?.handle) cell.start(request);
      else finish(request.id);
    }

    const measureItems = (request?: HandleRequest) => {
      'worklet';
      runOnJS(requestMeasurement)(request);
    };

    return {
      cells,
      finish,
      handleItemMeasurement,
      measureItems: isFabric() ? measureItems : undefined
    };
  }, [handleItemMeasurement, onMeasured]);
}

export function useItemMeasurement(
  { cells, finish, handleItemMeasurement, measureItems }: CollapseMeasurements,
  key?: string
) {
  const ref = useRef<View>(null);
  const [request, setRequest] = useState<null | Request>(null);

  useLayoutEffect(() => {
    if (!measureItems || key === undefined) return;
    cells.set(key, { start: setRequest });
    return () => {
      cells.delete(key);
    };
  }, [key, measureItems, cells]);

  // Restore the card before Fabric paints the measured size.
  useLayoutEffect(() => {
    if (!request) return;
    if (request !== 'expand') {
      const handle = cells.get(request.key)?.handle?.current;
      finish(request.id, measureHandle(ref.current, handle, request));
    } else if (ref.current && key !== undefined) {
      const { offsetHeight: height, offsetWidth: width } = ref.current;
      if (height && width) handleItemMeasurement(key, { height, width });
    }
    setRequest(null);
  }, [cells, finish, handleItemMeasurement, key, request]);

  const measuring = request === 'expand';
  const probeStyle =
    request && !measuring ? { [request.dimension]: request.limit } : undefined;
  return { measuring, probeStyle, ref };
}
