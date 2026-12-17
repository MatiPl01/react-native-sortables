import { createContext, type PropsWithChildren, useMemo } from 'react';
import { useDerivedValue, withTiming } from 'react-native-reanimated';

import type {
  CommonValuesContextType,
  ItemSizes,
  MeasurementsContextType
} from '../../types';
import { error, getContextProvider } from '../../utils';
import {
  CommonValuesContext,
  useCommonValuesContext,
  useMeasurementsContext
} from '../shared';

export const CollapseMeasurementContext = createContext<
  MeasurementsContextType['handleItemMeasurement'] | null
>(null);

const MeasurementProvider = getContextProvider(CollapseMeasurementContext);
const CommonValues = getContextProvider(CommonValuesContext);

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

export default function CollapsibleItems({
  children,
  measuring,
  size
}: PropsWithChildren<{ measuring: boolean; size: number }>) {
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

  const vertical = controlledItemDimensions.width;
  const dimension = vertical ? 'height' : 'width';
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

  const value = useMemo<CommonValuesContextType>(
    () => ({
      ...common,
      collapse: { dimension, expandedSizes, progress, size },
      [sizeKey]: layoutSizes
    }),
    [common, dimension, expandedSizes, layoutSizes, progress, size, sizeKey]
  );

  return (
    <CommonValues value={value}>
      <MeasurementProvider value={measuring ? handleItemMeasurement : null}>
        {children}
      </MeasurementProvider>
    </CommonValues>
  );
}
