import type { ComponentType, ReactNode, Ref } from 'react';
import React, {
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useState
} from 'react';
import { Text, View, type ViewStyle } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion
} from 'react-native-reanimated';

import { type ItemRenderer, useDragSurface } from '../shared';
import { Cell } from './Cell';
import {
  type Clip,
  createController,
  type PreviewPort,
  type Runtime,
  useTransferPan
} from './core';
import { flow, prepare, rect } from './layout';
import type { TransferBoardProps } from './types';

export type AdapterProps<T> = {
  runtime: Runtime;
  data: readonly T[];
  renderItem: ItemRenderer<T>;
  keyExtractor: (item: T) => string;
  width: number;
  height: number;
  itemHeight: number;
};

type Adapter<T> = {
  List: ComponentType<AdapterProps<T>>;
  Preview: ComponentType<{
    runtime: Runtime;
    port: Ref<PreviewPort<T>>;
    renderItem: ItemRenderer<T>;
  }>;
};

const headerStyle = { fontWeight: '600' } as const;
const boardStyle = {
  flexDirection: 'row',
  flexWrap: 'wrap',
  direction: 'ltr',
  alignItems: 'flex-start',
  alignContent: 'flex-start'
} as const;

function spacerStyle(width: number, height: number): ViewStyle {
  return { width, height, flexShrink: 0 };
}

export function TransferBoard<T>(props: TransferBoardProps<T>) {
  return <Board {...props} />;
}

export function Board<T>(
  props: TransferBoardProps<T> & { adapter?: Adapter<T>; clip?: Clip }
) {
  const {
    width,
    headerHeight = 32,
    sectionGap = 12,
    sections,
    keyExtractor,
    getItemWidth,
    renderHeader,
    renderItem,
    renderItemWithIndex,
    adapter,
    activationDelay = 140,
    dropDuration = 160,
    testID = 'transfer',
    ref
  } = props;
  const [board] = useState(() => createController<T>(!!adapter));
  const { runtime, registry } = board;

  const model = useMemo(
    () =>
      prepare({
        width,
        headerHeight,
        sectionGap,
        sections,
        keyExtractor,
        getItemWidth
      }),
    [width, headerHeight, sectionGap, sections, keyExtractor, getItemWidth]
  );

  const layout = model.layout;
  const home = useMemo(() => flow(layout), [layout]);
  const duration = useReducedMotion() ? 0 : Math.max(0, dropDuration);

  const gesture = useTransferPan(
    runtime,
    activationDelay,
    board.editing,
    props.clip
  );

  useDragSurface(board.node, runtime.drag);
  const extent = runtime.extent;

  const reserve = useAnimatedStyle(() => ({
    height: extent.value || ('auto' as const)
  }));

  const style = useMemo(
    () => [boardStyle, { width }, reserve],
    [width, reserve]
  );

  useLayoutEffect(() => board.dispose, [board]);
  useLayoutEffect(() => board.observe({ props, model, home, duration }));
  useImperativeHandle(ref, () => board.handle, [board]);

  // Flat sibling keys preserve content identity when crossing a section header.
  const children: ReactNode[] = [];
  for (let i = 0; i < sections.length; i++) {
    const section = sections[i];
    const track = layout.tracks[i];
    const band = home.bands[i];
    const header = 'header:' + section.key;
    children.push(
      <Cell
        key={header}
        id={header}
        registry={registry}
        section={i}
        index={-1}
        testID={testID + '-header-' + section.key}
        x={0}
        y={band.header}
        width={width}
        height={headerHeight}
        marginTop={i ? sectionGap : 0}>
        {renderHeader ? (
          renderHeader({ section })
        ) : (
          <Text style={headerStyle}>{section.label ?? section.key}</Text>
        )}
      </Cell>
    );

    if (section.virtual) {
      if (!adapter || !renderItem)
        throw new Error(
          'Use TransferBoardWithList and renderItem for a virtual section'
        );
      const id = 'list:' + section.key;
      children.push(
        <Cell
          key={id}
          id={id}
          registry={registry}
          section={i}
          index={-2}
          x={0}
          y={band.top}
          width={width}
          height={track.viewport}
          testID={testID + '-viewport'}>
          <adapter.List
            runtime={runtime}
            width={width}
            height={track.viewport}
            itemHeight={track.itemHeight}
            data={section.data}
            keyExtractor={keyExtractor}
            renderItem={renderItem}
          />
        </Cell>
      );
      // A zero-height sibling reserves no extra layout space. Only a virtual
      // source needs a second body, which lives while the recycler owns the row.
      children.unshift(
        <Cell
          key='preview'
          id='preview'
          registry={registry}
          section={i}
          index={-3}
          x={0}
          y={0}
          width={width}
          height={track.itemHeight}
          testID={testID + '-preview'}>
          <adapter.Preview
            runtime={runtime}
            port={board.port}
            renderItem={renderItem}
          />
        </Cell>
      );
      continue;
    }

    const pitch = track.itemHeight + track.gap;
    const used = band.usedRows ? band.usedRows * pitch - track.gap : 0;
    for (let index = 0; index < section.data.length; index++) {
      const key = model.keys[i][index];
      const id = 'item:' + key;
      const box = rect(layout, home, { section: i, index });
      const last = band.wrapped
        ? band.wrapped[index + 1]?.y !== box.y
        : index === band.count - 1 ||
          index % track.columns === track.columns - 1;
      const marginRight = last
        ? Math.max(0, width - box.x - box.width)
        : track.gap;
      children.push(
        <Cell
          key={id}
          id={id}
          registry={registry}
          section={i}
          index={index}
          {...box}
          marginRight={marginRight}
          marginBottom={
            box.y + box.height < band.top + used - 0.001 ? track.gap : 0
          }
          testID={testID + '-item-' + key}
          item={section.data[index]}
          renderItem={renderItem}
          protectFocus={props.protectFocus}
          renderItemWithIndex={renderItemWithIndex}
        />
      );
    }

    if (band.rows > band.usedRows) {
      children.push(
        <View
          key={'reserve:' + section.key}
          pointerEvents='none'
          testID={testID + '-empty-' + section.key}
          style={spacerStyle(width, band.height - used)}
        />
      );
    }
  }

  return (
    <GestureDetector
      gesture={gesture}
      touchAction={props.clip ? 'pan-y' : 'none'}
      userSelect='none'>
      <Animated.View
        ref={board.node}
        testID={testID}
        collapsable={false}
        style={style}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
