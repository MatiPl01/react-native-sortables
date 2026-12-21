import { StyleSheet } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import {
  type CollapseMeasurements,
  useItemMeasurement
} from '../../providers/grid/hooks/useCollapseMeasurements';
import type { Dimension, ItemContentProps, ItemSizes } from '../../types';
import { resolveDimension } from '../../utils';
import AnimatedOnLayoutView from '../shared/AnimatedOnLayoutView';

type CollapsibleItemProps = ItemContentProps & {
  dimension: Dimension;
  collapsedSizes: SharedValue<ItemSizes>;
  expandedSizes: SharedValue<ItemSizes>;
  measurements: CollapseMeasurements;
  progress: SharedValue<number>;
};

export default function CollapsibleItem({
  cellStyle,
  children,
  collapsedSizes,
  dimension,
  expandedSizes,
  itemKey,
  measurements,
  onLayout,
  progress,
  style,
  ...props
}: CollapsibleItemProps) {
  const { measuring, probeStyle, ref } = useItemMeasurement(
    measurements,
    onLayout ? itemKey : undefined
  );

  const resizeStyle = useAnimatedStyle(() => {
    const collapsed = resolveDimension(collapsedSizes.value, itemKey);
    if (collapsed === null) return { [dimension]: 'auto' };
    const expanded =
      resolveDimension(expandedSizes.value, itemKey) ?? collapsed;
    return { [dimension]: expanded - (expanded - collapsed) * progress.value };
  });

  // Keep the measurement independent of the animated card until expansion ends.
  const measurementStyle = useAnimatedStyle(() => {
    const sizes = collapsedSizes.value === null ? null : expandedSizes.value;
    return { [dimension]: resolveDimension(sizes, itemKey) ?? 'auto' };
  });

  const row = dimension === 'width' && styles.row;
  return (
    <Animated.View style={[cellStyle, row, resizeStyle]}>
      <Animated.View
        {...props}
        ref={ref}
        style={[style, row, !measuring && styles.shrink, probeStyle]}>
        {children}
        {onLayout && (
          <AnimatedOnLayoutView
            pointerEvents='none'
            style={[StyleSheet.absoluteFill, measurementStyle]}
            onLayout={probeStyle ? undefined : onLayout}
          />
        )}
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  shrink: { flexShrink: 1 }
});
