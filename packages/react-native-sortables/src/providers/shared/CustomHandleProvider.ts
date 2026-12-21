import { type ReactNode, useCallback, useMemo } from 'react';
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

const provider = createProvider('CustomHandle', { guarded: false })<
  CustomHandleProviderProps,
  CustomHandleContextType
>(() => {
  const { activeItemKey, containerRef, itemLayoutPositions } =
    useCommonValuesContext();
  const debounce = useAnimatedDebounce();
  // Only Paper moves a hidden item outside of the viewport (see ItemCell).
  // It is read here, because isPaper can't be called on the UI thread
  const hidesOffScreen = isPaper();

  const fixedItemKeys = useMutableValue<Record<string, boolean>>({});
  const handleRefs = useMutableValue<Record<string, AnimatedRef<View>>>({});
  const activeHandleMeasurements = useMutableValue<MeasuredDimensions | null>(
    null
  );
  const activeHandleOffset = useMutableValue<null | Vector>(null);

  const registerHandle = useCallback(
    (key: string, handleRef: AnimatedRef<View>, fixed: boolean) => {
      runOnUI(() => {
        'worklet';
        handleRefs.value[key] = handleRef;
        if (fixed) {
          fixedItemKeys.value[key] = true;
          debounce.schedule(fixedItemKeys.modify, 100);
        }
      })();

      const unregister = () => {
        'worklet';
        delete handleRefs.value[key];
        if (fixed) {
          fixedItemKeys.value[key] = false;
          debounce.schedule(fixedItemKeys.modify, 100);
        }
      };

      return runOnUI(unregister);
    },
    [debounce, fixedItemKeys, handleRefs]
  );

  const updateActiveHandleMeasurements = useCallback(
    (key: string) => {
      'worklet';
      const handleRef = handleRefs.value[key];
      const itemPosition = itemLayoutPositions.value[key];
      if (!handleRef || !itemPosition) return;

      const handleMeasurements = measure(handleRef);
      if (!handleMeasurements) return;
      const containerMeasurements = measure(containerRef);
      if (!containerMeasurements) return;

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
    },
    [
      activeHandleMeasurements,
      activeHandleOffset,
      containerRef,
      handleRefs,
      hidesOffScreen,
      itemLayoutPositions
    ]
  );

  const onHandleLayout = useMemo(
    () =>
      runOnUI((key: string) => {
        'worklet';
        if (activeItemKey.value === key) updateActiveHandleMeasurements(key);
      }),
    [activeItemKey, updateActiveHandleMeasurements]
  );

  return {
    value: {
      activeHandleMeasurements,
      activeHandleOffset,
      fixedItemKeys,
      onHandleLayout,
      registerHandle,
      updateActiveHandleMeasurements
    }
  };
});

export const {
  CustomHandleContext,
  CustomHandleProvider,
  useCustomHandleContext
} = provider;
