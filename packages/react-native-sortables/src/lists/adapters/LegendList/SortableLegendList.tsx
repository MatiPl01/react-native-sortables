import { LegendList } from '@legendapp/list/react-native';
import React, { useCallback } from 'react';

import {
  type ListProps,
  PlainList,
  renderScrollComponent,
  tapPolicy
} from '../../core';

export function SortableLegendList<T>(props: ListProps<T>) {
  const { data, itemHeight, keyExtractor, onScroll } = props;
  const size = useCallback(() => itemHeight, [itemHeight]);

  return (
    <PlainList {...props}>
      {render => (
        <LegendList
          data={data}
          keyExtractor={keyExtractor}
          renderItem={render}
          renderScrollComponent={renderScrollComponent}
          onScroll={onScroll}
          maintainVisibleContentPosition={false}
          drawDistance={8 * itemHeight}
          getFixedItemSize={size}
          estimatedItemSize={itemHeight}
          recycleItems
          keyboardShouldPersistTaps={tapPolicy(props)}
        />
      )}
    </PlainList>
  );
}
