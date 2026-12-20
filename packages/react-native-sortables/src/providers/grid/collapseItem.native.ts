import { StyleSheet } from 'react-native';

import type { Dimension } from '../../types';

export const styles = StyleSheet.create({
  row: { flexDirection: 'row' }
});

// Native cards return to automatic sizing after expansion.
const measurements = { measureItems: undefined };

export function useCollapseMeasurements(_dimension: Dimension) {
  return measurements;
}

export function useCollapseItemRef(
  _measurements: typeof measurements,
  _itemKey: string
) {
  return undefined;
}
