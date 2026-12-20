import { useCallback, useMemo } from 'react';
import { StyleSheet, type View } from 'react-native';
import Animated, {
  type AnimatableValue,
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
import { GridLayoutPhase } from '../../types';
import { error, resolveDimension } from '../../utils';
import { useCommonValuesContext, useMeasurementsContext } from '../shared';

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
    <Animated.View
      {...props}
      ref={views && onLayout ? register : undefined}
      style={[horizontal && styles.row, style, resize]}>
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

function useWebMeasurements(dimension: Dimension) {
  const { handleItemMeasurement } = useMeasurementsContext();
  return useMemo(() => {
    if (!IS_WEB) return;
    const views = new Map<string, HTMLElement>();
    const measureItems = () => {
      // Batch the writes so the browser only needs one layout before paint.
      const lengths = new Map<HTMLElement, string>();
      try {
        for (const view of views.values()) {
          lengths.set(view, view.style[dimension]);
          view.style[dimension] = 'auto';
        }
        for (const [key, view] of views) {
          const { offsetHeight: height, offsetWidth: width } = view;
          if (height && width) handleItemMeasurement(key, { height, width });
        }
      } finally {
        for (const [view, length] of lengths) view.style[dimension] = length;
      }
    };
    return { measureItems, views };
  }, [dimension, handleItemMeasurement]);
}

export default function useItemCollapse(
  size: number,
  duration: number,
  context: Pick<SharedValue<{ phase: GridLayoutPhase }>, 'value'>
) {
  if (!Number.isFinite(size) || size <= 0) {
    throw error('collapseSize must be a positive number');
  }

  if (!Number.isFinite(duration) || duration < 0) {
    throw error('collapseAnimationDuration must be a non-negative number');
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

  const vertical = controlledItemDimensions.width;
  const dimension = vertical ? 'height' : 'width';
  const sizeKey = vertical ? 'itemHeights' : 'itemWidths';
  const expandedSizes = common[sizeKey];
  const measurements = useWebMeasurements(dimension);

  // Measurements stay natural. Sorting only sees the target sizes.
  const layoutSizes = useDerivedValue(() => {
    const sizes = expandedSizes.value;
    return activeItemBroughtToFront.value && !activeItemDropped.value
      ? limitSizes(sizes, size)
      : sizes;
  });

  const resize = useCallback(
    <T extends AnimatableValue>(target: T) => {
      'worklet';
      return duration === 0 ? target : withTiming(target, { duration });
    },
    [duration]
  );

  // The offset is locked until the scroll position is restored after drop.
  const progress = useDerivedValue<number>(() => {
    const target = activeItemBroughtToFront.value && sortLocked.value ? 1 : 0;
    return resize(target);
  });

  const resizingSizes = useDerivedValue(() =>
    progress.value > 0 ? expandedSizes.value : null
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
          [dimension]: resizedLength(expanded, size, fraction)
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
    const collapse: Collapse = { dimension, progress, resizingSizes, size };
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
      [sizeKey]: layoutSizes,
      withResizeTiming(target) {
        'worklet';
        return context.value.phase === GridLayoutPhase.RESIZING
          ? resize(target)
          : withTiming(target);
      }
    };
  }, [
    common,
    context,
    dimension,
    layoutSizes,
    measurements,
    progress,
    resize,
    resizingSizes,
    size,
    sizeKey
  ]);

  return { grab, itemValues, measureItems: measurements?.measureItems };
}
