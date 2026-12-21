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
  measureOnLayout?: boolean;
};

const { CustomHandleProvider, useCustomHandleContext } = createProvider(
  'CustomHandle',
  { guarded: false }
)<CustomHandleProviderProps, CustomHandleContextType>(({
  measureOnLayout = true
}) => {
  const { activeItemKey, containerRef, itemLayoutPositions } =
    useCommonValuesContext();
  const debounce = useAnimatedDebounce();
  // Only Paper moves a hidden item outside of the viewport (see ItemCell).
  // It is read here, because isPaper can't be called on the UI thread
  const hidesOffScreen = isPaper();

  const fixedItemKeys = useMutableValue<Record<string, boolean>>({});
  // Layouts that measure handles directly need the JS view as well as the UI ref.
  const views = useMemo(
    () => (measureOnLayout ? undefined : new Map<string, AnimatedRef<View>>()),
    [measureOnLayout]
  );
  const handleRefs = useMutableValue<Record<string, AnimatedRef<View>>>({});
  const activeHandleMeasurements = useMutableValue<MeasuredDimensions | null>(
    null
  );
  const activeHandleOffset = useMutableValue<null | Vector>(null);

  const registerHandle = useCallback(
    (key: string, handleRef: AnimatedRef<View>, fixed: boolean) => {
      views?.set(key, handleRef);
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

      const remove = runOnUI(unregister);
      if (!views) return remove;
      return () => {
        views.delete(key);
        remove();
      };
    },
    [debounce, fixedItemKeys, handleRefs, views]
  );

  const updateActiveHandleMeasurements = useCallback(
    (key: string) => {
      'worklet';
      const handleRef = handleRefs.value[key];
      if (!handleRef) {
        return;
      }

      const handleMeasurements = measure(handleRef);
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

  const layout = useMemo(() => {
    if (views) {
      return { getHandleView: (key: string) => views.get(key)?.current };
    }

    return {
      onHandleLayout: runOnUI((key: string) => {
        'worklet';
        if (activeItemKey.value === key) updateActiveHandleMeasurements(key);
      })
    };
  }, [activeItemKey, updateActiveHandleMeasurements, views]);

  return {
    value: {
      ...layout,
      activeHandleMeasurements,
      activeHandleOffset,
      fixedItemKeys,
      registerHandle,
      updateActiveHandleMeasurements
    }
  };
});

export { CustomHandleProvider, useCustomHandleContext };
