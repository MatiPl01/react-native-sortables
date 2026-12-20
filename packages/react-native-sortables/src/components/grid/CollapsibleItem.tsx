import { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { IS_WEB } from '../../constants';
import type {
  CollapseMeasurements,
  Dimension,
  ItemContentProps,
  ItemSizes
} from '../../types';
import { resolveDimension } from '../../utils';
import AnimatedOnLayoutView from '../shared/AnimatedOnLayoutView';

type CollapsibleItemProps = ItemContentProps & {
  getItemRef?: CollapseMeasurements['getItemRef'];
  dimension: Dimension;
  collapsedSizes: SharedValue<ItemSizes>;
  expandedSizes: SharedValue<ItemSizes>;
  progress: SharedValue<number>;
};

export default function CollapsibleItem({
  children,
  collapsedSizes,
  dimension,
  expandedSizes,
  getItemRef,
  itemKey,
  onLayout,
  progress,
  style,
  ...props
}: CollapsibleItemProps) {
  const itemRef = useMemo(
    () => (onLayout ? getItemRef?.(itemKey) : undefined),
    [getItemRef, itemKey, onLayout]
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

  return (
    <Animated.View
      {...props}
      ref={itemRef}
      style={[dimension === 'width' && styles.row, style, resizeStyle]}>
      {children}
      {onLayout && (
        <AnimatedOnLayoutView
          pointerEvents='none'
          style={[StyleSheet.absoluteFill, measurementStyle]}
          onLayout={onLayout}
        />
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', ...(IS_WEB && { flex: 1 }) }
});
