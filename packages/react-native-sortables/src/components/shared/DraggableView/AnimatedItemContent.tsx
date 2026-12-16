import { type PropsWithChildren, useContext } from 'react';
import {
  type LayoutChangeEvent,
  StyleSheet,
  View,
  type ViewStyle
} from 'react-native';
import { useAnimatedStyle } from 'react-native-reanimated';

import { IS_WEB } from '../../../constants';
import type { LayoutAnimation } from '../../../integrations/reanimated';
import { useCommonValuesContext } from '../../../providers';
import { CollapseMeasurementContext } from '../../../providers/shared/CollapsibleItemsProvider';
import { getCollapseStyle } from '../../../utils';
import AnimatedOnLayoutView from '../AnimatedOnLayoutView';

export type ItemContentProps = PropsWithChildren<{
  itemKey: string;
  entering?: LayoutAnimation;
  exiting?: LayoutAnimation;
  onLayout?: (event: LayoutChangeEvent) => void;
}>;

export default function AnimatedItemContent({
  children,
  itemKey,
  onLayout,
  style,
  ...props
}: ItemContentProps & { style?: ViewStyle }) {
  const { collapse, overriddenCellDimensions } = useCommonValuesContext();
  const vertical = collapse?.dimension === 'height';

  const contentStyle = useAnimatedStyle(() => {
    if (!collapse) return overriddenCellDimensions.value;
    const resize = getCollapseStyle(collapse, itemKey);
    return IS_WEB ? { ...overriddenCellDimensions.value, ...resize } : resize;
  });

  return (
    <AnimatedOnLayoutView
      {...props}
      style={[
        IS_WEB && !vertical && styles.fill,
        collapse?.dimension === 'width' && styles.row,
        contentStyle,
        style
      ]}
      onLayout={onLayout}>
      {collapse ? (
        <CollapsibleContent itemKey={itemKey} vertical={vertical}>
          {children}
        </CollapsibleContent>
      ) : (
        children
      )}
    </AnimatedOnLayoutView>
  );
}

function CollapsibleContent({
  children,
  itemKey,
  vertical
}: PropsWithChildren<{ itemKey: string; vertical: boolean }>) {
  const measure = useContext(CollapseMeasurementContext);

  const measureContent = (view: null | View) => {
    if (!view || !measure) return;
    const { offsetHeight: height, offsetWidth: width } = view;
    if (height && width) measure(itemKey, { height, width });
  };

  return (
    <View
      ref={measure ? measureContent : undefined}
      style={[!vertical && styles.row, !measure && styles.shrink]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row' },
  shrink: { flexShrink: 1 }
});
