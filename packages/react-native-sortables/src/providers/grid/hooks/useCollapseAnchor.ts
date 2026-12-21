import { useCallback, useMemo } from 'react';
import { type SharedValue, useDerivedValue } from 'react-native-reanimated';

import type {
  CommonValuesContextType,
  CustomHandleContextType,
  Dimension,
  Dimensions,
  ItemSizes,
  Vector
} from '../../../types';
import {
  calculateSnapOffset,
  getOffsetDistance,
  type OnHandleMeasured
} from '../../../utils';
import { useCustomHandleContext } from '../../shared';
import useCollapseMeasurements from './useCollapseMeasurements';

type Pickup = { length: number; offset: Vector };

type Anchor = Pickup & {
  pending?: false;
  touchRatio: number;
  handleMoveRatio?: number;
  handleResizeRatio?: number;
};

export type CollapseAnchorState = {
  dropSizes?: ItemSizes;
  handleRequestId: number;
  anchor?: Anchor | (Pickup & { pending: true; delta: number });
};

export default function useCollapseAnchor<State extends CollapseAnchorState>(
  common: CommonValuesContextType,
  context: SharedValue<State>,
  dimension: Dimension,
  collapseSize: number,
  resizeProgress: SharedValue<number>
) {
  const {
    activeItemDimensions,
    activeItemKey,
    customHandle,
    enableActiveItemSnap,
    snapOffsetX,
    snapOffsetY
  } = common;
  const handles = useCustomHandleContext();
  const {
    activeHandleMeasurements: handleSize,
    activeHandleOffset: handleOffset
  } = handles ?? {};
  const axis = dimension === 'height' ? 'y' : 'x';
  const snapOffset = axis === 'y' ? snapOffsetY : snapOffsetX;

  const onHandleMeasured = useCallback<OnHandleMeasured>(
    (id, grip) => {
      'worklet';
      const ctx = context.value;
      const anchor = ctx.anchor;
      if (!anchor?.pending || id !== ctx.handleRequestId) return;

      const start = handleOffset?.value?.[axis];
      const length = handleSize?.value?.[dimension];
      let resolved: Anchor | undefined;
      if (grip && length && start !== undefined) {
        const move = grip.offset - start;
        const resize = grip.length - length;
        if (move || resize) {
          // Keep the handle's movement and resize separate so snap can change mid-drag.
          const { delta } = anchor;
          const fraction = (anchor.offset[axis] - start) / length;
          resolved = {
            handleMoveRatio: move / delta,
            handleResizeRatio: resize / delta,
            length: anchor.length,
            offset: anchor.offset,
            touchRatio: (move + fraction * resize) / delta
          };
        }
      }
      context.value = { ...ctx, anchor: resolved };
    },
    [handleSize, handleOffset, axis, context, dimension]
  );

  const measurements = useCollapseMeasurements(onHandleMeasured);
  const { cells, measureItems } = measurements;

  const handleValues = useMemo<CustomHandleContextType | null>(() => {
    if (!customHandle || !handles || !measureItems) return null;

    // Measure at the two endpoints instead of following every layout event.
    return {
      ...handles,
      onHandleLayout: undefined,
      registerHandle(key, ref, fixed) {
        const unregister = handles.registerHandle(key, ref, fixed);
        const cell = cells.get(key);
        if (!cell || fixed) return unregister;
        cell.handle = ref;
        return () => {
          cell.handle = undefined;
          unregister();
        };
      }
    };
  }, [cells, customHandle, handles, measureItems]);

  const setDragAnchor = useCallback(
    (size: Dimensions, offset: Vector) => {
      'worklet';
      const ctx = context.value;
      ctx.dropSizes = undefined;
      const length = size[dimension];
      if (!customHandle) {
        ctx.anchor = {
          length,
          offset,
          touchRatio: length ? offset[axis] / length : 0
        };
        return;
      }

      if (!measureItems || length <= collapseSize) return;
      const key = activeItemKey.value;
      if (key === null || !handleSize?.value) return;

      ctx.anchor = {
        delta: collapseSize - length,
        length,
        offset,
        pending: true
      };
      measureItems({
        dimension,
        id: ++ctx.handleRequestId,
        key,
        limit: collapseSize
      });
    },
    [
      handleSize,
      activeItemKey,
      axis,
      collapseSize,
      context,
      customHandle,
      dimension,
      measureItems
    ]
  );

  const getAnchorShift = useCallback(
    (delta: number) => {
      'worklet';
      const anchor = context.value.anchor;
      if (!anchor || anchor.pending || !delta) return 0;
      if (!enableActiveItemSnap.value) return delta * anchor.touchRatio;

      const move = (anchor.handleMoveRatio ?? 0) * delta;
      const resize = (anchor.handleResizeRatio ?? 1) * delta;
      const snap = snapOffset.value;
      return typeof snap === 'number' || !resize
        ? move
        : move + getOffsetDistance(snap, resize);
    },
    [context, enableActiveItemSnap, snapOffset]
  );

  const dragOffsets = useDerivedValue(() => {
    const anchor = context.value.anchor;
    const size = activeItemDimensions.value;
    if (!anchor || anchor.pending || !size) return null;
    const delta = size[dimension] - anchor.length;
    if (!delta) return null;

    const progress = resizeProgress.value;
    const shift = (offset: Vector, distance: number) =>
      distance ? { ...offset, [axis]: offset[axis] + distance } : offset;

    const touchShift = delta * anchor.touchRatio;
    const touch = shift(anchor.offset, touchShift * progress);
    if (!enableActiveItemSnap.value) {
      const target = progress === 1 ? touch : shift(anchor.offset, touchShift);
      return { current: touch, target, touch };
    }

    const snap = calculateSnapOffset(
      snapOffsetX.value,
      snapOffsetY.value,
      handleSize?.value ?? size,
      handleOffset?.value
    );
    const snapShift = getAnchorShift(delta);
    const target = customHandle ? shift(snap, snapShift) : snap;
    const current = shift(target, snapShift * (progress - 1));
    return { current, target, touch };
  });

  return {
    dragOffsets,
    getAnchorShift,
    handleValues,
    measurements,
    setDragAnchor
  };
}
