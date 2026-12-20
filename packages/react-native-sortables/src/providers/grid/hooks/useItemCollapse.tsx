import { useMemo } from 'react';
import {
  type SharedValue,
  useDerivedValue,
  withTiming
} from 'react-native-reanimated';

import CollapsibleItem from '../../../components/grid/CollapsibleItem';
import type { CommonValuesContextType, ItemSizes } from '../../../types';
import { error } from '../../../utils';
import { useCommonValuesContext } from '../../shared';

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

export default function useItemCollapse(
  size: number,
  pendingOffset: SharedValue<null | number>
) {
  if (!Number.isFinite(size) || size <= 0) {
    throw error('collapseSize must be a positive number');
  }

  const common = useCommonValuesContext();
  const {
    activeItemBroughtToFront,
    activeItemDropped,
    controlledItemDimensions
  } = common;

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

  // Zero still represents a pending adjustment. Expand once the offset is cleared.
  const progress = useDerivedValue<number>(() =>
    withTiming(pendingOffset.value === null ? 0 : 1)
  );

  const resizingSizes = useDerivedValue(() =>
    progress.value > 0 ? expandedSizes.value : null
  );

  const itemValues = useMemo<CommonValuesContextType>(
    () => ({
      ...common,
      renderItemContent: (itemKey, props) => (
        <CollapsibleItem
          {...props}
          collapseSize={size}
          dimension={dimension}
          expandedSizes={resizingSizes}
          itemKey={itemKey}
          progress={progress}
        />
      ),
      [sizeKey]: layoutSizes
    }),
    [common, dimension, layoutSizes, progress, resizingSizes, size, sizeKey]
  );

  return { itemValues, resizeProgress: progress };
}
