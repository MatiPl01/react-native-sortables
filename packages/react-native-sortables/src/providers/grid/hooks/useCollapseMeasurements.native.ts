import type { Dimension } from '../../../types';

export type ItemViews = undefined;

// Native cards return to automatic sizing after expansion.
const measurements = { measureItems: undefined, views: undefined };

export default function useCollapseMeasurements(_dimension: Dimension) {
  return measurements;
}
