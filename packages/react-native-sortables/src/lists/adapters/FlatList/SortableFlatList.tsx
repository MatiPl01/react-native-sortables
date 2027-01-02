import React, { useCallback } from 'react';
import { FlatList } from 'react-native';

import {
  type ListProps,
  PlainList,
  renderScrollComponent,
  tapPolicy
} from '../../core';

export function SortableFlatList<T>(props: ListProps<T>) {
  const { data, itemHeight, keyExtractor, onScroll } = props;

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: itemHeight,
      offset: itemHeight * index,
      index
    }),
    [itemHeight]
  );

  return (
    <PlainList {...props}>
      {render => (
        <FlatList
          data={data}
          keyExtractor={keyExtractor}
          renderItem={render}
          getItemLayout={getItemLayout}
          renderScrollComponent={renderScrollComponent}
          onScroll={onScroll}
          windowSize={5}
          initialNumToRender={12}
          keyboardShouldPersistTaps={tapPolicy(props)}
        />
      )}
    </PlainList>
  );
}
