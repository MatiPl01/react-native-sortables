import React, { useCallback } from 'react';
import { VirtualizedList } from 'react-native';

import {
  type ListProps,
  PlainList,
  renderScrollComponent,
  tapPolicy
} from '../../../../packages/react-native-sortables/src/lists/core';

function getItem<T>(data: readonly T[], index: number) {
  return data[index];
}

function getItemCount(data: readonly unknown[]) {
  return data.length;
}

export function SortableVirtualizedList<T>(props: ListProps<T>) {
  const { data, itemHeight, keyExtractor, onScroll } = props;

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      index,
      length: itemHeight,
      offset: itemHeight * index
    }),
    [itemHeight]
  );

  return (
    <PlainList {...props}>
      {render => (
        <VirtualizedList<T>
          data={data}
          getItem={getItem}
          getItemCount={getItemCount}
          getItemLayout={getItemLayout}
          keyExtractor={keyExtractor}
          keyboardShouldPersistTaps={tapPolicy(props)}
          renderItem={render}
          renderScrollComponent={renderScrollComponent}
          onScroll={onScroll}
          windowSize={5}
          initialNumToRender={12}
        />
      )}
    </PlainList>
  );
}

// Let the existing test cases exercise this component unchanged.
export { SortableVirtualizedList as SortableFlatList };
