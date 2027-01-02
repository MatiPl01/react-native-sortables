// The published 1.11.1 entry, mounted only by the comparison harness.
import React, { useCallback, useLayoutEffect, useState } from 'react';
import { View } from 'react-native';

import Sortable from 'react-native-sortables-v1';
import { Card } from './Card';
import { keyExtractor, layoutFor, makeData } from './catalog';
import type { ExampleProps } from './Examples';
import { connect } from './telemetry';

export function Legacy({ fixture, width, height, probe }: ExampleProps) {
  const [data, setData] = useState(() => makeData(fixture.count));
  const { cols, w, h, gap } = layoutFor(fixture, width, height);

  const renderItem = useCallback(
    ({ item }: { item: number }) => {
      probe?.event('renderItem', item);

      return (
        <View style={{ width: w, height: h }}>
          <Card
            layout={fixture.count > 24 || h < 62 ? 'tiny' : 'tile'}
            probe={probe}
            id={item}
          />
        </View>
      );
    },
    [fixture.count, h, probe, w]
  );

  useLayoutEffect(
    () =>
      connect(probe, {
        read: () => ({ data }),
        revision: () => 0,
        inspect: () => null,
        invoke: () => {
          throw new Error('Legacy is driven by actual pointer input');
        }
      }),
    [data, probe]
  );

  return (
    <View style={{ width: cols * w + gap * (cols - 1) }}>
      <Sortable.Grid
        data={data}
        columns={cols}
        keyExtractor={keyExtractor}
        dragActivationDelay={140}
        dropAnimationDuration={fixture.duration ?? 160}
        rowGap={gap}
        columnGap={gap}
        activeItemScale={1}
        inactiveItemScale={1}
        renderItem={renderItem}
        onDragEnd={event => {
          const { fromIndex, toIndex, key } = event;
          probe?.change({ key, fromIndex, toIndex });
          setData(event.data);
        }}
      />
    </View>
  );
}
