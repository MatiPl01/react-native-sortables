import type { RefObject } from 'react';
import React, { useCallback, useLayoutEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { GridHandle, OrderChange } from 'react-native-sortables';
import type { ListHandle } from 'react-native-sortables/flat-list';
import type {
  TransferChange,
  TransferHandle,
  TransferSection
} from 'react-native-sortables/transfer';
import { Card } from './Card';
import type { Bucket, Fixture } from './catalog';
import {
  isBoard,
  keyExtractor,
  layoutFor,
  makeData,
  makeSections,
  metrics
} from './catalog';
import type { Change, Probe } from './telemetry';
import { useOwner } from './useOwner';

export type ExampleProps = {
  fixture: Fixture;
  width: number;
  height: number;
  probe?: Probe;
  onChange?: (event: Change) => void;
  jump?: RefObject<((index: number) => void) | null>;
};

type RenderInfo = { item: number; index?: number };
const snapshotData = (data: readonly number[]) => ({ data });
const snapshotSections = (sections: readonly Bucket[]) => ({ sections });
const identity = (keys: number[]) => keys;

function useCard(
  { probe, fixture }: ExampleProps,
  layout: 'tile' | 'row' | 'chip' | 'tiny'
) {
  return useCallback(
    ({ item, index }: RenderInfo) => {
      probe?.event('renderItem', item);
      const card = (
        <Card
          id={item}
          index={index}
          layout={layout}
          probe={probe}
          editable={fixture.editable}
        />
      );
      return probe?.wrap ? probe.wrap(item, card) : card;
    },
    [probe, layout, fixture.editable]
  );
}

function GridExample(props: ExampleProps) {
  const { fixture, width, height } = props;
  const { cols, w, h, gap } = layoutFor(fixture, width, height);

  const { state, ref, propose } = useOwner<number[], GridHandle>({
    ...props,
    initial: () => makeData(fixture.count),
    snapshot: snapshotData,
    replace: identity
  });

  const render = useCard(props, fixture.count > 24 || h < 62 ? 'tiny' : 'tile');

  const onDragEnd = useCallback(
    (change: OrderChange<number>) => {
      const next = change.data;
      if (
        fixture.decision === 'replace' &&
        next.length > 2 &&
        change.fromIndex !== change.toIndex
      ) {
        const swap = state.slice();
        [swap[0], swap[1]] = [swap[1], swap[0]];
        propose(change, swap);
      } else propose(change, next);
    },
    [propose, fixture.decision, state]
  );

  // Load each adapter only for its own example.
  const {
    Grid
  }: typeof import('react-native-sortables') = require('react-native-sortables');

  return (
    <Grid
      testID='grid'
      protectFocus={fixture.protectFocus ?? fixture.editable}
      ref={ref}
      data={state}
      keyExtractor={keyExtractor}
      columns={cols}
      itemWidth={w}
      itemHeight={h}
      gap={gap}
      rtl={fixture.rtl}
      mode={fixture.mode}
      previewClock={fixture.previewClock}
      dropDuration={fixture.duration}
      decisionTimeout={fixture.timeout}
      onDragEnd={onDragEnd}
      {...(fixture.indexed
        ? { renderItemWithIndex: render }
        : { renderItem: render })}
    />
  );
}

function header({ section }: { section: Bucket }) {
  return (
    <View style={s.header}>
      <Text style={s.heading}>{section.label}</Text>
      <Text style={s.size}>{section.data.length.toLocaleString('en-US')}</Text>
    </View>
  );
}
const itemWidth = (id: number) => (id % 2 ? 124 : 135);

function makeBoard(
  fixture: Fixture,
  height: number
): TransferSection<number>[] {
  const virtual = fixture.route !== 'board';
  return [
    {
      key: 'today',
      label: 'On stage',
      columns: 2,
      itemHeight: 54,
      gap: 6,
      data: makeData(4)
    },
    ...(virtual
      ? []
      : [
          {
            key: 'later',
            label: 'Backstage',
            columns: 1,
            itemHeight: 42,
            gap: 5,
            wrap: true,
            minRows: 1,
            data: makeData(2, 4)
          }
        ]),
    {
      key: 'next',
      label: 'Run of show',
      columns: 1,
      itemHeight: 52,
      gap: virtual ? 0 : 5,
      minRows: 1,
      virtual: virtual ? { height: Math.max(125, height - 190) } : undefined,
      data: virtual ? makeData(fixture.count, 4) : makeData(2, 6)
    }
  ];
}

function BoardExample(props: ExampleProps) {
  const { fixture, width, height, jump } = props;

  const { state, ref, propose } = useOwner<
    TransferSection<number>[],
    TransferHandle
  >({
    ...props,
    initial: () => makeBoard(fixture, height),
    snapshot: snapshotSections
  });

  const renderItem = useCard(props, 'chip');

  useLayoutEffect(() => {
    if (!jump || fixture.route === 'board') return;
    jump.current = fraction =>
      ref.current?.scrollTo(
        Math.max(
          0,
          Math.round((state[state.length - 1].data.length - 1) * fraction)
        )
      );
    return () => {
      jump.current = null;
    };
  }, [jump, fixture.route, ref, state]);

  const sections = useMemo(
    () =>
      state.map((section, index) => {
        const first = state[0];
        const available = height - 2 * metrics.boardHeader - metrics.boardGap;
        const minQueue = 76;
        if (!section.virtual) {
          if (index !== 0 || fixture.route !== 'live') return section;
          // Leave a visible queue to drag back into on short screens.
          const gap = first.gap ?? 0;
          const rows = Math.floor(
            (available - minQueue + gap) / (first.itemHeight + gap)
          );
          return {
            ...section,
            maxItems: Math.max(first.data.length, rows * first.columns)
          };
        }
        const rowCount = Math.max(
          1,
          Math.ceil(first.data.length / first.columns)
        );
        const space =
          available -
          rowCount * first.itemHeight -
          (rowCount - 1) * (first.gap ?? 0);
        return { ...section, virtual: { height: Math.max(minQueue, space) } };
      }),
    [fixture.route, height, state]
  );

  const onDragEnd = useCallback(
    (change: TransferChange<number>) => propose(change, change.sections),
    [propose]
  );

  const Board: typeof import('./BoardWindow').BoardWindow =
    fixture.route === 'live'
      ? require('react-native-sortables/live-transfer-list')
          .LiveTransferBoardWithList
      : fixture.route === 'mixed'
        ? require('react-native-sortables/transfer-list').TransferBoardWithList
        : props.probe
          ? require('react-native-sortables/transfer').TransferBoard
          : require('./BoardWindow').BoardWindow;

  return (
    <Board
      ref={ref}
      height={height}
      testID='transfer'
      protectFocus={fixture.protectFocus ?? fixture.editable}
      width={width}
      sections={sections}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      renderHeader={header}
      headerHeight={metrics.boardHeader}
      sectionGap={metrics.boardGap}
      onDragEnd={onDragEnd}
      getItemWidth={fixture.route === 'board' ? itemWidth : undefined}
      dropDuration={fixture.duration}
    />
  );
}

function useJump(
  jump: ExampleProps['jump'],
  ref: RefObject<ListHandle | null>,
  count: number
) {
  useLayoutEffect(() => {
    if (!jump) return;
    jump.current = fraction =>
      ref.current?.scrollToIndex(
        Math.max(0, Math.round((count - 1) * fraction))
      );
    return () => {
      jump.current = null;
    };
  }, [jump, ref, count]);
}

function ListExample(props: ExampleProps) {
  const { fixture, width, height } = props;

  const { state, ref, propose } = useOwner<number[], ListHandle>({
    ...props,
    initial: () => makeData(fixture.count),
    snapshot: snapshotData,
    replace: identity
  });

  const renderItem = useCard(props, 'row');

  useJump(props.jump, ref, fixture.count);

  const onDragEnd = useCallback(
    (event: OrderChange<number>) => propose(event, event.data),
    [propose]
  );

  const List: typeof import('react-native-sortables/flat-list').SortableFlatList =
    fixture.route === 'flash'
      ? require('react-native-sortables/flash-list').SortableFlashList
      : fixture.route === 'legend'
        ? require('react-native-sortables/legend-list').SortableLegendList
        : require('react-native-sortables/flat-list').SortableFlatList;

  return (
    <List
      testID='list'
      ref={ref}
      width={width}
      height={height}
      itemHeight={metrics.row}
      protectFocus={fixture.protectFocus ?? fixture.editable}
      decisionTimeout={fixture.timeout}
      motionMode={fixture.motionMode}
      data={state}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      onDragEnd={onDragEnd}
      dropDuration={fixture.duration}
    />
  );
}

function SectionsExample(props: ExampleProps) {
  const { fixture, width, height } = props;

  const { state, ref, propose } = useOwner<readonly Bucket[], ListHandle>({
    ...props,
    initial: () => makeSections(fixture.count),
    snapshot: snapshotSections
  });

  const renderItem = useCard(props, 'row');

  useJump(props.jump, ref, fixture.count);

  const onDragEnd = useCallback(
    (event: Change & { sections: Bucket[] }) => propose(event, event.sections),
    [propose]
  );

  const {
    SortableSectionList
  }: typeof import('react-native-sortables/section-list') = require('react-native-sortables/section-list');

  return (
    <SortableSectionList
      testID='list'
      ref={ref}
      width={width}
      height={height}
      protectFocus={fixture.protectFocus ?? fixture.editable}
      decisionTimeout={fixture.timeout}
      motionMode={fixture.motionMode}
      sections={state}
      itemHeight={metrics.row}
      headerHeight={metrics.header}
      keyExtractor={keyExtractor}
      renderItem={renderItem}
      renderSectionHeader={header}
      onDragEnd={onDragEnd}
      dropDuration={fixture.duration}
    />
  );
}

export function Example(props: ExampleProps) {
  const { route } = props.fixture;
  if (route === 'grid') return <GridExample {...props} />;
  if (route === 'pair') {
    const {
      PairExample
    }: typeof import('./PairExample') = require('./PairExample');
    return <PairExample {...props} />;
  }
  if (isBoard(route)) return <BoardExample {...props} />;
  if (route === 'section') return <SectionsExample {...props} />;
  return <ListExample {...props} />;
}

const s = StyleSheet.create({
  header: {
    height: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  heading: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#233E34'
  },
  size: { fontSize: 12, fontVariant: ['tabular-nums'], color: '#687C72' }
});
