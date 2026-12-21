import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { View } from 'react-native';
import { runOnJS, runOnUI } from 'react-native-reanimated';

import { isFabric } from '../../../constants';
import { useCustomHandleContext, useMeasurementsContext } from '../../shared';
import {
  type HandleRequest,
  measureHandle,
  type OnHandleMeasured
} from '../handleMeasurement';

type Request = 'expand' | HandleRequest;
export type CollapseMeasurements = ReturnType<typeof useCollapseMeasurements>;

export default function useCollapseMeasurements(onMeasured: OnHandleMeasured) {
  const { handleItemMeasurement } = useMeasurementsContext();
  const getHandleView = useCustomHandleContext()?.getHandleView;

  return useMemo(() => {
    const requests = new Map<string, (request: Request) => void>();
    const finish = getHandleView && runOnUI(onMeasured);

    const measureGrip = (request: HandleRequest, view: null | View) => {
      const grip = getHandleView?.(request.key);
      finish?.(request.id, measureHandle(view, grip, request));
    };

    function requestMeasurement(request?: HandleRequest) {
      if (!request) return requests.forEach(start => start('expand'));
      const start = requests.get(request.key);
      if (start) start(request);
      else finish?.(request.id);
    }

    const measureItems = (request?: HandleRequest) => {
      'worklet';
      runOnJS(requestMeasurement)(request);
    };

    return {
      handleItemMeasurement,
      measureGrip,
      measureItems: isFabric() ? measureItems : undefined,
      requests
    };
  }, [getHandleView, handleItemMeasurement, onMeasured]);
}

export function useItemMeasurement(
  {
    handleItemMeasurement,
    measureGrip,
    measureItems,
    requests
  }: CollapseMeasurements,
  key?: string
) {
  const ref = useRef<View>(null);
  const [request, setRequest] = useState<null | Request>(null);

  useLayoutEffect(() => {
    if (!measureItems || key === undefined) return;
    requests.set(key, setRequest);
    return () => {
      requests.delete(key);
    };
  }, [key, measureItems, requests]);

  // Restore the card before Fabric paints the measured size.
  useLayoutEffect(() => {
    if (!request) return;
    if (request !== 'expand') {
      measureGrip(request, ref.current);
    } else if (ref.current && key !== undefined) {
      const { offsetHeight: height, offsetWidth: width } = ref.current;
      if (height && width) handleItemMeasurement(key, { height, width });
    }
    setRequest(null);
  }, [measureGrip, handleItemMeasurement, key, request]);

  const measuring = request === 'expand';
  const probeStyle =
    request && !measuring ? { [request.dimension]: request.limit } : undefined;
  return { measuring, probeStyle, ref };
}
