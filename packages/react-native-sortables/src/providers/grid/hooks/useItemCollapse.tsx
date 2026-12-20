import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  withTiming
} from 'react-native-reanimated';

import AnimatedOnLayoutView from '../../../components/shared/AnimatedOnLayoutView';
import { IS_WEB } from '../../../constants';
import type {
  CommonValuesContextType,
  Dimension,
  ItemContentProps,
  ItemSizes
} from '../../../types';
import { error, resolveDimension } from '../../../utils';
import { useCommonValuesContext } from '../../shared';

type Collapse = {
  dimension: Dimension;
  resizingSizes: SharedValue<ItemSizes>;
  progress: SharedValue<number>;
  size: number;
};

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

function resizedLength(expanded: number, size: number, progress: number) {
  'worklet';
  return expanded - (expanded - size) * progress;
}

function CollapsibleItem({
  children,
  collapse,
  itemKey,
  onLayout,
  style,
  ...props
}: ItemContentProps & {
  collapse: Collapse;
  itemKey: string;
}) {
  const horizontal = collapse.dimension === 'width';
  const { dimension, progress, resizingSizes, size } = collapse;
  const resize = useAnimatedStyle(() => {
    const expanded = resolveDimension(resizingSizes.value, itemKey);
    return {
      [dimension]:
        expanded !== null && expanded > size
          ? resizedLength(expanded, size, progress.value)
          : 'auto'
    };
  });

  // Keep the layout listener at the natural size until expansion finishes.
  const measurement = useAnimatedStyle(() => ({
    [dimension]: resolveDimension(resizingSizes.value, itemKey) ?? 'auto'
  }));

  return (
    <Animated.View {...props} style={[horizontal && styles.row, style, resize]}>
      {children}
      {onLayout && (
        <AnimatedOnLayoutView
          pointerEvents='none'
          style={[StyleSheet.absoluteFill, measurement]}
          onLayout={onLayout}
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', ...(IS_WEB && { flex: 1 }) }
});

export default function useItemCollapse(
  size: number,
  pendingOffset: SharedValue<null | number>,
  waitForDrag?: SharedValue<boolean>
) {
  if (!Number.isFinite(size) || size <= 0) {
    throw error('collapseSize must be a positive number');
  }

  const common = useCommonValuesContext();
  const {
    activeItemDimensions,
    activeItemDropped,
    activeItemKey,
    controlledItemDimensions
  } = common;

  const vertical = controlledItemDimensions.width;
  const dimension = vertical ? 'height' : 'width';
  const sizeKey = vertical ? 'itemHeights' : 'itemWidths';
  const expandedSizes = common[sizeKey];

  // Measurements stay natural. Sorting only sees the target sizes.
  const layoutSizes = useDerivedValue(() => {
    const sizes = expandedSizes.value;
    if (activeItemDropped.value || waitForDrag?.value === false) return sizes;
    return limitSizes(sizes, size);
  });

  // Zero still represents a pending adjustment. Expand once the offset is cleared.
  const progress = useDerivedValue<number>(() =>
    withTiming(pendingOffset.value === null ? 0 : 1)
  );

  const resizingSizes = useDerivedValue(() =>
    progress.value > 0 ? expandedSizes.value : null
  );

  const grabDimensions = useDerivedValue(() => {
    const key = activeItemKey.value;
    const target = activeItemDimensions.value;
    if (key === null || !target || progress.value === 1) return null;
    const expanded = resolveDimension(expandedSizes.value, key);
    if (expanded === null || expanded <= size) return null;
    return {
      ...target,
      [dimension]: resizedLength(expanded, size, progress.value)
    };
  });

  const itemValues = useMemo<CommonValuesContextType>(() => {
    const collapse: Collapse = { dimension, progress, resizingSizes, size };
    return {
      ...common,
      renderItemContent: (itemKey, props) => (
        <CollapsibleItem {...props} collapse={collapse} itemKey={itemKey} />
      ),
      [sizeKey]: layoutSizes
    };
  }, [common, dimension, layoutSizes, progress, resizingSizes, size, sizeKey]);

  return { grabDimensions, itemValues };
}
