import { type RefCallback, useMemo } from 'react';
import { StyleSheet, type View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { IS_WEB } from '../../constants';
import type { Dimension, ItemContentProps, ItemSizes } from '../../types';
import { resolveDimension } from '../../utils';
import AnimatedOnLayoutView from '../shared/AnimatedOnLayoutView';

type CollapsibleItemProps = ItemContentProps & {
  itemKey: string;
  getItemRef?: (key: string) => RefCallback<View>;
  dimension: Dimension;
  expandedSizes: SharedValue<ItemSizes>;
  progress: SharedValue<number>;
  collapseSize: number;
};

export default function CollapsibleItem({
  children,
  collapseSize,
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
    const length = resolveDimension(expandedSizes.value, itemKey);
    return {
      [dimension]:
        length !== null && length > collapseSize
          ? length - (length - collapseSize) * progress.value
          : 'auto'
    };
  });

  // The card changes size every frame. Keep onLayout at its natural size until expansion ends.
  const measurementStyle = useAnimatedStyle(() => ({
    [dimension]: resolveDimension(expandedSizes.value, itemKey) ?? 'auto'
  }));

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
