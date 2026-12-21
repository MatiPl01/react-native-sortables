import { type PropsWithChildren, useCallback, useEffect } from 'react';
import type { StyleProp, ViewStyle } from 'react-native';
import { View } from 'react-native';
import { runOnUI, useAnimatedRef } from 'react-native-reanimated';

import {
  useCommonValuesContext,
  useCustomHandleContext,
  useDragLayoutContext,
  useIsInPortalOutlet,
  useItemContext
} from '../../providers';
import { error } from '../../utils';
import SortableGestureDetector from './SortableGestureDetector';

/** Props for the Sortable Handle component */
export type CustomHandleProps = PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  /** Controls how the item behaves in the sortable component
   * - 'draggable': Item can be dragged and moves with reordering (default)
   * - 'non-draggable': Item cannot be dragged but moves with reordering
   * - 'fixed-order': Item stays in place and cannot be dragged
   * @default 'draggable'
   */
  mode?: 'draggable' | 'fixed-order' | 'non-draggable';
}>;

export default function CustomHandle({
  children,
  mode,
  style
}: CustomHandleProps) {
  // The item is teleported when it is rendered within the PortalOutlet
  // component
  const isTeleported = useIsInPortalOutlet();

  // In case of teleported handle items, we want to render just the
  // handle component without any functionality
  return isTeleported ? (
    <View style={style}>{children}</View>
  ) : (
    <CustomHandleComponent mode={mode} style={style}>
      {children}
    </CustomHandleComponent>
  );
}

function CustomHandleComponent({
  children,
  mode = 'draggable',
  style
}: CustomHandleProps) {
  const customHandleContext = useCustomHandleContext();
  if (!customHandleContext) {
    throw error(
      'Please add a `customHandle` property on the Sortable component to use a custom handle component.'
    );
  }

  const { gesture, isActive, itemKey } = useItemContext();
  const { containerId } = useCommonValuesContext();
  const handleRefs = useDragLayoutContext(containerId)?.handleRefs;
  const handleRef = useAnimatedRef<View>();

  const { registerHandle, updateActiveHandleMeasurements } =
    customHandleContext;

  useEffect(() => {
    const unregister = registerHandle(
      itemKey,
      handleRef,
      mode === 'fixed-order'
    );
    if (!handleRefs) return unregister;

    handleRefs.set(itemKey, handleRef);
    return () => {
      handleRefs.delete(itemKey);
      unregister();
    };
  }, [handleRef, handleRefs, itemKey, registerHandle, mode]);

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
      onLayout={handleRefs ? undefined : () => runOnUI(onLayout)()}>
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
