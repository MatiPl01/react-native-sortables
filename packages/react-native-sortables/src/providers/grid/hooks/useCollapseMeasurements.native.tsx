import { useMemo } from 'react';
import { runOnJS } from 'react-native-reanimated';

import CollapsibleContent from '../../../components/grid/CollapsibleContent';
import { isFabric } from '../../../constants';
import type { CollapseMeasurements, Dimension } from '../../../types';
import { useMeasurementsContext } from '../../shared';

export default function useCollapseMeasurements(dimension: Dimension) {
  const { handleItemMeasurement } = useMeasurementsContext();
  return useMemo<CollapseMeasurements>(() => {
    if (!isFabric()) return {};
    const requests = new Set<() => void>();
    const measure = () => requests.forEach(request => request());
    return {
      measureItems() {
        'worklet';
        runOnJS(measure)();
      },
      wrapContent: (itemKey, children) => (
        <CollapsibleContent
          horizontal={dimension === 'width'}
          itemKey={itemKey}
          requests={requests}
          onMeasure={handleItemMeasurement}>
          {children}
        </CollapsibleContent>
      )
    };
  }, [dimension, handleItemMeasurement]);
}
