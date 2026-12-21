import type { View } from 'react-native';

import type { Dimension, Offset } from '../../types';
import { getOffsetDistance } from '../../utils';

export type HandleMeasurement = {
  offset: number;
  length: number;
};

export type HandleRequest = {
  dimension: Dimension;
  limit: number;
  key: string;
  id: number;
};

export type OnHandleMeasured = (
  id: number,
  measurement?: HandleMeasurement
) => void;

// Read the handle relative to the card, independent of scrolling and activeItemScale.
export function measureHandle(
  view: Pick<View, 'getBoundingClientRect' | 'offsetHeight' | 'offsetWidth'>,
  handle: View,
  dimension: Dimension
): HandleMeasurement | undefined {
  if (!view.getBoundingClientRect || !handle.getBoundingClientRect) return;
  const box = view.getBoundingClientRect();
  const grip = handle.getBoundingClientRect();
  if (!box[dimension] || !grip[dimension]) return;
  const vertical = dimension === 'height';
  const axis = vertical ? 'top' : 'left';
  const length = vertical ? view.offsetHeight : view.offsetWidth;
  if (!length) return;
  const scale = length / box[dimension];
  return {
    length: grip[dimension] * scale,
    offset: (grip[axis] - box[axis]) * scale
  };
}

// A touch follows the same fraction of the handle. A numeric snap stays fixed
// relative to its leading edge, even if the handle itself changes size.
export function getHandleRatios(
  start: number | undefined,
  length: number | undefined,
  collapsed: HandleMeasurement | undefined,
  cardDelta: number,
  touch: number,
  snap: Offset
) {
  'worklet';
  if (!collapsed || start === undefined || !length) return;

  const move = collapsed.offset - start;
  const resize = collapsed.length - length;
  if (!move && !resize) return;

  const touchRatio = (touch - start) / length;
  const snapShift =
    typeof snap === 'number' ? 0 : getOffsetDistance(snap, resize);
  return {
    ratio: (move + touchRatio * resize) / cardDelta,
    snapRatio: (move + snapShift) / cardDelta
  };
}
