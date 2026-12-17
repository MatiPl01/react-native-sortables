import { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue,
  withTiming
} from 'react-native-reanimated';

import AnimatedOnLayoutView from '../../components/shared/AnimatedOnLayoutView';
import { IS_WEB } from '../../constants';
import type {
  CommonValuesContextType,
  Dimension,
  ItemContentProps,
  ItemSizes
} from '../../types';
import { error, resolveDimension } from '../../utils';
import { useCommonValuesContext, useMeasurementsContext } from '../shared';

type Collapse = {
  dimension: Dimension;
  expandedSizes: SharedValue<ItemSizes>;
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

function collapseAmount(expanded: number, size: number, progress: number) {
  'worklet';
  return Math.max(0, expanded - size) * progress;
}

function CollapsibleItem({
  children,
  collapse,
  itemKey,
  onLayout,
  style,
  views,
  ...props
}: ItemContentProps & {
  collapse: Collapse;
  itemKey: string;
  views?: Map<string, HTMLElement>;
}) {
  const horizontal = collapse.dimension === 'width';
  const register = useCallback(
    (view: null | View) => {
      if (view) views?.set(itemKey, view as unknown as HTMLElement);
      else views?.delete(itemKey);
    },
    [itemKey, views]
  );

  const resize = useAnimatedStyle(() => {
    const expanded =
      resolveDimension(collapse.expandedSizes.value, itemKey) ?? 0;
    const delta = collapseAmount(
      expanded,
      collapse.size,
      collapse.progress.value
    );
    const length: 'auto' | number = delta > 0 ? expanded : 'auto';
    // Padding resizes the content while keeping the measured bounds stable.
    return horizontal
      ? { marginEnd: -delta, paddingEnd: delta, width: length }
      : { height: length, marginBottom: -delta, paddingBottom: delta };
  });

  return (
    <AnimatedOnLayoutView
      {...props}
      style={[
        horizontal && styles.row,
        IS_WEB && horizontal && styles.fill,
        style,
        resize
      ]}
      onLayout={onLayout}>
      {IS_WEB ? (
        <View
          ref={onLayout ? register : undefined}
          style={[styles.shrink, horizontal && styles.row]}>
          {children}
        </View>
      ) : (
        children
      )}
    </AnimatedOnLayoutView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row' },
  shrink: { flexShrink: 1 }
});

function useWebMeasurements() {
  const { handleItemMeasurement } = useMeasurementsContext();
  return useMemo(() => {
    if (!IS_WEB) return;
    const views = new Map<string, HTMLElement>();
    const measureItems = () => {
      // Batch the writes so the browser only needs one layout before paint.
      try {
        for (const { style } of views.values()) style.flexShrink = '0';
        for (const [key, view] of views) {
          const { offsetHeight: height, offsetWidth: width } = view;
          if (height && width) handleItemMeasurement(key, { height, width });
        }
      } finally {
        for (const { style } of views.values()) style.flexShrink = '1';
      }
    };
    return { measureItems, views };
  }, [handleItemMeasurement]);
}

export default function useItemCollapse(size: number) {
  if (!Number.isFinite(size) || size <= 0) {
    throw error('collapseSize must be a positive number');
  }

  const common = useCommonValuesContext();
  const {
    activeItemBroughtToFront,
    activeItemDimensions,
    activeItemDropped,
    activeItemKey,
    controlledItemDimensions,
    sortLocked
  } = common;
  const measurements = useWebMeasurements();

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

  const grab = useMemo(
    () => ({
      getDimensions(fraction: number) {
        'worklet';
        if (fraction === 1) return;
        const key = activeItemKey.value;
        const target = activeItemDimensions.value;
        if (key === null || !target) return;
        const expanded = resolveDimension(expandedSizes.value, key);
        if (expanded === null || expanded <= size) return;
        return {
          ...target,
          [dimension]: expanded - collapseAmount(expanded, size, fraction)
        };
      },
      progress
    }),
    [
      activeItemDimensions,
      activeItemKey,
      dimension,
      expandedSizes,
      progress,
      size
    ]
  );

  const itemValues = useMemo<CommonValuesContextType>(() => {
    const collapse: Collapse = { dimension, expandedSizes, progress, size };
    return {
      ...common,
      renderItemContent: (itemKey, props) => (
        <CollapsibleItem
          {...props}
          collapse={collapse}
          itemKey={itemKey}
          views={measurements?.views}
        />
      ),
      [sizeKey]: layoutSizes
    };
  }, [
    common,
    dimension,
    expandedSizes,
    layoutSizes,
    measurements,
    progress,
    size,
    sizeKey
  ]);

  return { grab, itemValues, measureItems: measurements?.measureItems };
}
