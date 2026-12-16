import { type PropsWithChildren, useCallback, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import { runOnUI, useAnimatedRef } from 'react-native-reanimated';

import {
  useCustomHandleContext,
  useIsInPortalOutlet,
  useItemContext
} from '../../providers';
import { error } from '../../utils';
import SortableGestureDetector from './SortableGestureDetector';

const RESIZE_RATIO = { center: 0.5, end: 1, start: 0 } as const;

/** Props for the Sortable Handle component */
export type CustomHandleProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  /** Where a fixed-size handle stays along the grid's resizing axis.
   * Match the card layout when using collapseSize or autoAdjustOffsetDuringDrag.
   */
  resizeAlignment?: keyof typeof RESIZE_RATIO;
  /** Controls how the item behaves in the sortable component
   * - 'draggable': Item can be dragged and moves with reordering (default)
   * - 'non-draggable': Item cannot be dragged but moves with reordering
   * - 'fixed-order': Item stays in place and cannot be dragged
   * @default 'draggable'
   */
  mode?: 'draggable' | 'fixed-order' | 'non-draggable';
}>;

export default function CustomHandle(props: CustomHandleProps) {
  const isTeleported = useIsInPortalOutlet();

  return isTeleported ? (
    <View style={props.style}>{props.children}</View>
  ) : (
    <CustomHandleComponent {...props} />
  );
}

function CustomHandleComponent({
  children,
  mode = 'draggable',
  resizeAlignment,
  style
}: CustomHandleProps) {
  const customHandleContext = useCustomHandleContext();
  if (!customHandleContext) {
    throw error(
      'Please add a `customHandle` property on the Sortable component to use a custom handle component.'
    );
  }

  const { gesture, isActive, itemKey } = useItemContext();
  const handleRef = useAnimatedRef<View>();

  const { registerHandle, updateActiveHandleMeasurements } =
    customHandleContext;

  useEffect(() => {
    const ratio = resizeAlignment ? RESIZE_RATIO[resizeAlignment] : 0;
    return registerHandle(itemKey, handleRef, mode === 'fixed-order', ratio);
  }, [handleRef, itemKey, registerHandle, mode, resizeAlignment]);

  const onLayout = useCallback(() => {
    'worklet';
    if (isActive.value) {
      updateActiveHandleMeasurements(itemKey);
    }
  }, [itemKey, isActive, updateActiveHandleMeasurements]);

  const handle = (
    <View
      collapsable={false}
      ref={handleRef}
      style={style}
      onLayout={resizeAlignment ? undefined : () => runOnUI(onLayout)()}>
      {children}
    </View>
  );

  // Only a draggable handle attaches the drag gesture. A `non-draggable` or
  // `fixed-order` handle leaves it off, so the item cannot be picked up.
  return mode === 'draggable' ? (
    <SortableGestureDetector gesture={gesture}>
      {handle}
    </SortableGestureDetector>
  ) : (
    handle
  );
}
