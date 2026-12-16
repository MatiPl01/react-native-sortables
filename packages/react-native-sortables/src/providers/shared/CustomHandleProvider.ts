import { type ReactNode, useCallback } from 'react';
import type { View } from 'react-native';
import type { AnimatedRef, MeasuredDimensions } from 'react-native-reanimated';
import { measure, runOnUI } from 'react-native-reanimated';

import { HIDDEN_X_OFFSET, isPaper } from '../../constants';
import {
  useAnimatedDebounce,
  useMutableValue
} from '../../integrations/reanimated';
import type { CustomHandleContextType, Vector } from '../../types';
import { createProvider } from '../utils';
import { useCommonValuesContext } from './CommonValuesProvider';

type CustomHandleProviderProps = {
  children?: ReactNode;
};

const { CustomHandleProvider, useCustomHandleContext } = createProvider(
  'CustomHandle',
  { guarded: false }
)<CustomHandleProviderProps, CustomHandleContextType>(() => {
  const { containerRef, controlledItemDimensions, itemLayoutPositions } =
    useCommonValuesContext();
  const debounce = useAnimatedDebounce();
  // Only Paper moves a hidden item outside of the viewport (see ItemCell).
  // It is read here, because isPaper can't be called on the UI thread
  const hidesOffScreen = isPaper();

  const fixedItemKeys = useMutableValue<Record<string, boolean>>({});
  const handles = useMutableValue<
    Record<string, { ref: AnimatedRef<View>; resizeRatio: number }>
  >({});
  const activeHandleMeasurements = useMutableValue<MeasuredDimensions | null>(
    null
  );
  const activeHandleOffset = useMutableValue<null | Vector>(null);

  const registerHandle = useCallback(
    (key: string, ref: AnimatedRef<View>, fixed: boolean, resizeRatio = 0) => {
      runOnUI(() => {
        'worklet';
        handles.value[key] = { ref, resizeRatio };
        if (fixed) {
          fixedItemKeys.value[key] = true;
          debounce.schedule(fixedItemKeys.modify, 100);
        }
      })();

      const unregister = () => {
        'worklet';
        delete handles.value[key];
        if (fixed) {
          fixedItemKeys.value[key] = false;
          debounce.schedule(fixedItemKeys.modify, 100);
        }
      };

      return runOnUI(unregister);
    },
    [debounce, fixedItemKeys, handles]
  );

  const updateActiveHandleMeasurements = useCallback(
    (key: string) => {
      'worklet';
      const handle = handles.value[key];
      if (!handle) {
        return;
      }

      const handleMeasurements = measure(handle.ref);
      const containerMeasurements = measure(containerRef);
      const itemPosition = itemLayoutPositions.value[key];

      if (!handleMeasurements || !containerMeasurements || !itemPosition) {
        return;
      }

      activeHandleMeasurements.value = handleMeasurements;

      const { x: itemX, y: itemY } = itemPosition;
      const { pageX: handleX, pageY: handleY } = handleMeasurements;
      const { pageX: containerX, pageY: containerY } = containerMeasurements;

      activeHandleOffset.value = {
        // The handle might be measured when the item is already hidden (put outside
        // of the viewport) so we need to adjust the measured x position accordingly
        x:
          (hidesOffScreen && handleX > HIDDEN_X_OFFSET / 2
            ? handleX - HIDDEN_X_OFFSET
            : handleX) -
          containerX -
          itemX,
        y: handleY - containerY - itemY
      };
      if (!handle.resizeRatio) return;
      return controlledItemDimensions.width
        ? { x: 0, y: handle.resizeRatio }
        : { x: handle.resizeRatio, y: 0 };
    },
    [
      activeHandleMeasurements,
      activeHandleOffset,
      containerRef,
      controlledItemDimensions,
      handles,
      hidesOffScreen,
      itemLayoutPositions
    ]
  );

  return {
    value: {
      activeHandleMeasurements,
      activeHandleOffset,
      fixedItemKeys,
      registerHandle,
      updateActiveHandleMeasurements
    }
  };
});

export { CustomHandleProvider, useCustomHandleContext };
