import { StyleSheet } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { IS_WEB } from '../../constants';
import type { Dimension, ItemContentProps, ItemSizes } from '../../types';
import { resolveDimension } from '../../utils';
import AnimatedOnLayoutView from '../shared/AnimatedOnLayoutView';

type CollapsibleItemProps = ItemContentProps & {
  itemKey: string;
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
  itemKey,
  onLayout,
  progress,
  style,
  ...props
}: CollapsibleItemProps) {
  const resizeStyle = useAnimatedStyle(() => {
    const length = resolveDimension(expandedSizes.value, itemKey);
    return {
      [dimension]:
        length !== null && length > collapseSize
          ? length - (length - collapseSize) * progress.value
          : 'auto'
    };
  });

  return (
    <Animated.View
      {...props}
      style={[dimension === 'width' && styles.row, style, resizeStyle]}>
      {children}
      {onLayout && (
        <ItemMeasurement
          dimension={dimension}
          expandedSizes={expandedSizes}
          itemKey={itemKey}
          onLayout={onLayout}
        />
      )}
    </Animated.View>
  );
}

// Follow the card at rest, but hold its natural size while it animates.
// Listening on the resizing view would send every frame through onLayout.
function ItemMeasurement({
  dimension,
  expandedSizes,
  itemKey,
  onLayout
}: Pick<
  CollapsibleItemProps,
  'dimension' | 'expandedSizes' | 'itemKey' | 'onLayout'
>) {
  const measurementStyle = useAnimatedStyle(() => ({
    [dimension]: resolveDimension(expandedSizes.value, itemKey) ?? 'auto'
  }));

  return (
    <AnimatedOnLayoutView
      pointerEvents='none'
      style={[StyleSheet.absoluteFill, measurementStyle]}
      onLayout={onLayout}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', ...(IS_WEB && { flex: 1 }) }
});
