import React, {
  useCallback,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore
} from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type {
  TransferChange,
  TransferSection
} from 'react-native-sortables/transfer';
import {
  type PairHandle,
  PairTransferBoard
} from 'react-native-sortables/two-lists';
import { Card } from './Card';
import { cardName, categories, keyExtractor, makeData } from './catalog';
import type { ExampleProps } from './Examples';
import type { Probe } from './telemetry';
import { useOwner } from './useOwner';

// Different scroll surfaces have separate React parents. Keep durable edits
// with the screen, even for an item that has been recycled or changed panes.
function createChecklist() {
  const done = new Set<number>();
  const listeners = new Map<number, Set<() => void>>();
  return {
    entry(id: number) {
      return {
        get: () => done.has(id),

        subscribe(listener: () => void) {
          let group = listeners.get(id);
          if (!group) {
            group = new Set();
            listeners.set(id, group);
          }
          group.add(listener);
          return () => {
            group.delete(listener);
            if (!group.size) listeners.delete(id);
          };
        },

        toggle() {
          if (!done.delete(id)) done.add(id);
          listeners.get(id)?.forEach(f => f());
        }
      };
    }
  };
}

function ChecklistTask({
  item,
  list,
  probe
}: {
  item: number;
  list: ReturnType<typeof createChecklist>;
  probe?: Probe;
}) {
  const entry = useMemo(() => list.entry(item), [list, item]);
  const value = useSyncExternalStore(entry.subscribe, entry.get, entry.get);

  return (
    <Card
      id={item}
      layout='chip'
      probe={probe}
      completion={{ value, toggle: entry.toggle }}
    />
  );
}
const snapshot = (sections: readonly TransferSection<number>[]) => ({
  sections
});
const preview = ({ item }: { item: number }) => (
  <View
    style={[
      s.preview,
      { backgroundColor: categories[item % categories.length].fill }
    ]}>
    <Text numberOfLines={2} style={s.text}>
      {cardName(item)}
    </Text>
  </View>
);
const heading = ({ section }: { section: TransferSection<number> }) => (
  <View style={s.heading}>
    <Text style={s.text}>{section.label}</Text>
    <Text style={s.count}>{section.data.length.toLocaleString('en-US')}</Text>
  </View>
);

export function PairExample(props: ExampleProps) {
  const { fixture, jump, width, height, probe } = props;
  const [list] = useState(createChecklist);
  const { count } = fixture;

  const { state, ref, propose } = useOwner<
    TransferSection<number>[],
    PairHandle
  >({
    ...props,
    initial: () => [
      {
        key: 'today',
        label: 'FlatList',
        columns: 1,
        itemHeight: 58,
        data: makeData(count)
      },
      {
        key: 'next',
        label: 'LegendList',
        columns: 1,
        itemHeight: 58,
        data: makeData(fixture.emptyRight ? 0 : count, count)
      }
    ],
    snapshot
  });

  const sections = useMemo(
    () =>
      state.map(section => ({
        ...section,
        virtual: { height: Math.max(height - 32, 116) }
      })),
    [state, height]
  );

  useLayoutEffect(() => {
    if (!jump) return;
    jump.current = fraction =>
      state.forEach(section => {
        if (section.data.length)
          ref.current?.scrollTo(
            Math.round(fraction * (section.data.length - 1)),
            section.key
          );
      });
    return () => {
      jump.current = null;
    };
  }, [jump, state, ref]);

  const render = useCallback(
    ({ item }: { item: number }) => {
      probe?.event('renderItem', item);
      return <ChecklistTask item={item} probe={probe} list={list} />;
    },
    [probe, list]
  );

  const onDragEnd = useCallback(
    (change: TransferChange<number>) => propose(change, change.sections),
    [propose]
  );

  return (
    <PairTransferBoard
      ref={ref}
      testID='transfer'
      width={width}
      sections={sections}
      keyExtractor={keyExtractor}
      renderItem={render}
      renderPreview={preview}
      renderHeader={heading}
      headerHeight={32}
      sectionGap={10}
      onDragEnd={onDragEnd}
      dropDuration={fixture.duration}
      decisionTimeout={fixture.timeout}
    />
  );
}

const s = StyleSheet.create({
  heading: {
    height: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  text: { fontSize: 14, fontWeight: '600', color: '#173D30' },
  count: { fontSize: 12, color: '#697970' },
  preview: {
    flex: 1,
    borderRadius: 12,
    paddingHorizontal: 9,
    marginVertical: 2,
    justifyContent: 'center',
    borderColor: '#387E62',
    borderWidth: 1
  }
});
