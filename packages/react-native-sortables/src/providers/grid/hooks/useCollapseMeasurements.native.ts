import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { View } from 'react-native';
import { runOnJS, runOnUI } from 'react-native-reanimated';

import { isFabric } from '../../../constants';
import { useMeasurementsContext } from '../../shared';
import type { HandleRefs } from '../../shared/DragLayoutContext';
import {
  type HandleRequest,
  measureHandle,
  type OnHandleMeasured
} from '../handleMeasurement';

type Request = 'expand' | HandleRequest | null;
export type CollapseMeasurements = ReturnType<typeof useCollapseMeasurements>;

export default function useCollapseMeasurements(onMeasured?: OnHandleMeasured) {
  const { handleItemMeasurement } = useMeasurementsContext();

  return useMemo(() => {
    const requests = new Map<string, (request: Request) => void>();
    const handleRefs: HandleRefs | undefined =
      isFabric() && onMeasured ? new Map() : undefined;
    const finish = handleRefs && onMeasured && runOnUI(onMeasured);
    const measure = () => requests.forEach(request => request('expand'));

    const measureItems = () => {
      'worklet';
      runOnJS(measure)();
    };

    const requestHandle = (request: HandleRequest) => {
      const setRequest = requests.get(request.key);
      if (setRequest) setRequest(request);
      else finish?.(request.id);
    };

    const measureCollapsedHandle = (request: HandleRequest) => {
      'worklet';
      runOnJS(requestHandle)(request);
    };

    return {
      finish,
      handleItemMeasurement,
      handleRefs,
      measureCollapsedHandle: handleRefs && measureCollapsedHandle,
      measureItems: isFabric() ? measureItems : undefined,
      requests
    };
  }, [handleItemMeasurement, onMeasured]);
}

export function useItemMeasurement(
  {
    finish,
    handleItemMeasurement,
    handleRefs,
    measureItems,
    requests
  }: CollapseMeasurements,
  key?: string
) {
  const ref = useRef<View>(null);
  const [request, setRequest] = useState<Request>(null);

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
    const view = ref.current;
    if (request === 'expand') {
      if (view && key !== undefined) {
        const { offsetHeight: height, offsetWidth: width } = view;
        if (height && width) handleItemMeasurement(key, { height, width });
      }
    } else {
      const handle = handleRefs?.get(request.key)?.current;
      finish?.(
        request.id,
        view && handle
          ? measureHandle(view, handle, request.dimension)
          : undefined
      );
    }
    setRequest(null);
  }, [finish, handleItemMeasurement, handleRefs, key, request]);

  const measuring = request === 'expand';
  const probeStyle =
    request && !measuring ? { [request.dimension]: request.limit } : undefined;
  return { measuring, probeStyle, ref };
}
