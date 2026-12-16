import {
  type PropsWithChildren,
  useCallback,
  useLayoutEffect,
  useMemo,
  useState
} from 'react';
import { runOnJS, useDerivedValue, withTiming } from 'react-native-reanimated';

import { isPaper } from '../../constants';
import { setAnimatedTimeout } from '../../integrations/reanimated';
import type {
  CommonValuesContextType,
  Dimensions,
  ItemSizes
} from '../../types';
import { error, getCollapsingSize, getContextProvider } from '../../utils';
import {
  CommonValuesContext,
  useCommonValuesContext
} from '../shared/CommonValuesProvider';
import {
  CollapseMeasurementContext,
  useMeasurementsContext
} from '../shared/MeasurementsProvider';

const MeasurementProvider = getContextProvider(CollapseMeasurementContext);
const Provider = getContextProvider(CommonValuesContext);

function limitSizes(sizes: ItemSizes, limit: number): ItemSizes {
  'worklet';
  if (sizes === null) return null;
  if (typeof sizes === 'number') return Math.min(sizes, limit);

  let capped: Record<string, number> | undefined;
  for (const key in sizes) {
    if (sizes[key]! > limit) {
      capped ??= { ...sizes };
      capped[key] = limit;
    }
  }
  return capped ?? sizes;
}

export default function CollapsibleItemsProvider({
  children,
  size
}: PropsWithChildren<{ size: number }>) {
  if (!Number.isFinite(size) || size <= 0) {
    throw error('collapseSize must be a positive number');
  }

  const common = useCommonValuesContext();
  const {
    activeItemBroughtToFront,
    activeItemDropped,
    controlledItemDimensions,
    sortLocked
  } = common;
  const { handleItemMeasurement } = useMeasurementsContext();
  const [measuring, setMeasuring] = useState(false);

  // Read the unconstrained sizes during drop, then restore the cap before paint.
  useLayoutEffect(() => {
    if (measuring) setMeasuring(false);
  }, [measuring]);

  const canMeasure = !isPaper();
  const measureBeforeExpansion = useCallback(() => {
    'worklet';
    if (!canMeasure || !sortLocked.value) return;

    // Give onDragEnd a chance to update the content while the item settles.
    setAnimatedTimeout(() => {
      if (sortLocked.value && !activeItemDropped.value) {
        runOnJS(setMeasuring)(true);
      }
    });
  }, [activeItemDropped, canMeasure, sortLocked]);

  const vertical = controlledItemDimensions.width;
  const dimension: keyof Dimensions = vertical ? 'height' : 'width';
  const sizeKey = vertical ? 'itemHeights' : 'itemWidths';
  const expandedSizes = common[sizeKey];

  // Measurements stay natural. Sorting only sees the target sizes.
  const layoutSizes = useDerivedValue(() => {
    const sizes = expandedSizes.value;
    return activeItemBroughtToFront.value && !activeItemDropped.value
      ? limitSizes(sizes, size)
      : sizes;
  });

  // The offset is locked until the scroll position is restored after drop.
  const progress = useDerivedValue<number>(() =>
    withTiming(activeItemBroughtToFront.value && sortLocked.value ? 1 : 0)
  );

  const value = useMemo<CommonValuesContextType>(() => {
    const animation = { dimension, expandedSizes, progress, size } as const;
    return {
      ...common,
      collapse: {
        ...animation,
        getDimensions: (key: null | string, target: Dimensions | null) => {
          'worklet';
          if (!target || key === null) return target;
          const length = getCollapsingSize(animation, key);
          return length === undefined || length === target[dimension]
            ? target
            : { ...target, [dimension]: length };
        },
        onDrop: measureBeforeExpansion
      },
      [sizeKey]: layoutSizes
    };
  }, [
    common,
    dimension,
    expandedSizes,
    layoutSizes,
    measureBeforeExpansion,
    progress,
    size,
    sizeKey
  ]);

  return (
    <Provider value={value}>
      <MeasurementProvider value={measuring ? handleItemMeasurement : null}>
        {children}
      </MeasurementProvider>
    </Provider>
  );
}
