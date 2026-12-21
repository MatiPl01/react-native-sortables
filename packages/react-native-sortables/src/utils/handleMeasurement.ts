import type { View } from 'react-native';

import type { Dimension } from '../types';

type HandleMeasurement = {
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

// Both Fabric and the web expose these bounds in screen coordinates.
// Convert to card coordinates to account for scrolling and activeItemScale.
export function measureHandle(
  view: null | Pick<View, 'getBoundingClientRect'>,
  handle: null | undefined | View,
  { dimension, limit }: HandleRequest
): HandleMeasurement | undefined {
  if (!view?.getBoundingClientRect || !handle?.getBoundingClientRect) return;
  const box = view.getBoundingClientRect();
  const grip = handle.getBoundingClientRect();
  if (!box[dimension] || !grip[dimension]) return;
  const axis = dimension === 'height' ? 'top' : 'left';
  const scale = limit / box[dimension];
  return {
    length: grip[dimension] * scale,
    offset: (grip[axis] - box[axis]) * scale
  };
}
