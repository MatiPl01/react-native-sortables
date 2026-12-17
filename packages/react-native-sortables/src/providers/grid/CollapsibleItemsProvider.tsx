import {
  createContext,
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
  ItemSizes,
  MeasurementsContextType
} from '../../types';
import { error, getContextProvider } from '../../utils';
import {
  CommonValuesContext,
  useCommonValuesContext
} from '../shared/CommonValuesProvider';
import { useMeasurementsContext } from '../shared/MeasurementsProvider';

export const CollapseMeasurementContext = createContext<
  MeasurementsContextType['handleItemMeasurement'] | null
>(null);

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
    activeAnimationProgress,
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
      if (sortLocked.value && activeAnimationProgress.value > 0) {
        runOnJS(setMeasuring)(true);
      }
    });
  }, [activeAnimationProgress, canMeasure, sortLocked]);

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
      collapse: {
        dimension,
        expandedSizes,
        measureBeforeExpansion,
        progress,
        size
      },
      [sizeKey]: layoutSizes
    }),
    [
      common,
      dimension,
      expandedSizes,
      layoutSizes,
      measureBeforeExpansion,
      progress,
      size,
      sizeKey
    ]
  );

  return (
    <Provider value={value}>
      <MeasurementProvider value={measuring ? handleItemMeasurement : null}>
        {children}
      </MeasurementProvider>
    </Provider>
  );
}
