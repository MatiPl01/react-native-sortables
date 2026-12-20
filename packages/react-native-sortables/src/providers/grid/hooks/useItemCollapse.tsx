import { useCallback, useMemo } from 'react';
import {
  type AnimatableValue,
  type SharedValue,
  useDerivedValue,
  withTiming
} from 'react-native-reanimated';

import CollapsibleItem from '../../../components/grid/CollapsibleItem';
import type { CommonValuesContextType, ItemSizes } from '../../../types';
import { GridLayoutPhase } from '../../../types';
import { error } from '../../../utils';
import { useCommonValuesContext } from '../../shared';
import useCollapseMeasurements from './useCollapseMeasurements';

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

export default function useItemCollapse({
  context,
  duration,
  pendingOffset,
  size,
  waitForDrag
}: {
  context: Pick<SharedValue<{ phase: GridLayoutPhase }>, 'value'>;
  duration: number;
  pendingOffset: SharedValue<null | number>;
  size: number;
  waitForDrag?: SharedValue<boolean>;
}) {
  if (!Number.isFinite(size) || size <= 0) {
    throw error('collapseSize must be a positive number');
  }

  if (!Number.isFinite(duration) || duration < 0) {
    throw error('collapseAnimationDuration must be a non-negative number');
  }

  const common = useCommonValuesContext();
  const { activeItemDropped, controlledItemDimensions } = common;

  const vertical = controlledItemDimensions.width;
  const dimension = vertical ? 'height' : 'width';
  const sizeKey = vertical ? 'itemHeights' : 'itemWidths';
  const expandedSizes = common[sizeKey];
  const { getItemRef, measureItems } = useCollapseMeasurements(dimension);

  // Measurements stay natural. Sorting only sees the target sizes.
  const layoutSizes = useDerivedValue(() => {
    const sizes = expandedSizes.value;
    if (activeItemDropped.value || waitForDrag?.value === false) return sizes;
    return limitSizes(sizes, size);
  });

  const resize = useCallback(
    <T extends AnimatableValue>(target: T) => {
      'worklet';
      return duration === 0 ? target : withTiming(target, { duration });
    },
    [duration]
  );

  // Zero still represents a pending adjustment. Expand once the offset is cleared.
  const progress = useDerivedValue<number>(() =>
    resize(pendingOffset.value === null ? 0 : 1)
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
          getItemRef={getItemRef}
          itemKey={itemKey}
          progress={progress}
        />
      ),
      [sizeKey]: layoutSizes,
      withResizeTiming(target) {
        'worklet';
        return context.value.phase === GridLayoutPhase.RESIZING
          ? resize(target)
          : withTiming(target);
      }
    }),
    [
      common,
      context,
      dimension,
      getItemRef,
      layoutSizes,
      progress,
      resize,
      resizingSizes,
      size,
      sizeKey
    ]
  );

  return { itemValues, measureItems, resizeProgress: progress };
}
