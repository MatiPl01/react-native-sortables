import type { Dimension } from '../../../types';

// Native cards return to automatic sizing after expansion.
const measurements = { getItemRef: undefined, measureItems: undefined };

export default function useCollapseMeasurements(_dimension: Dimension) {
  return measurements;
}
