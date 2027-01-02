import { LegendList } from '@legendapp/list/react-native';
import React, {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore
} from 'react';
import { FlatList, type ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  type DerivedValue,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useScrollOffset,
  useSharedValue,
  withTiming
} from 'react-native-reanimated';

import { ItemContent, type ItemRenderer } from '../../shared';
import {
  renderScrollComponent,
  stepScroll,
  useEdgeScroll,
  Viewport
} from '../../virtualization';
import { SlotView } from '../../virtualization/window';
import { insertionSpace, removalInset, rowOffset } from '../rowUtils';
import type { Pair } from './controller';
import { moveAt } from './engine';
import type { PairLayout } from './model';

type Props<T> = {
  board: Pair<T>;
  lane: PairLayout['lanes'][number];
  section: number;
  data: readonly T[];
  keyExtractor: (item: T) => string;
  renderItem: ItemRenderer<T>;
  testID: string;
};

type Projection = {
  from: DerivedValue<number>;
  to: DerivedValue<number>;
  inset: DerivedValue<number>;
  duration: DerivedValue<number>;
};

type RowProps<T> = Projection &
  Pick<Props<T>, 'board' | 'renderItem' | 'testID'> & {
    item: T;
    itemKey: string;
    index: number;
    height: number;
  };

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0 },
  layer: { position: 'absolute', left: 0, right: 0, top: 0, zIndex: 1 }
});

function Row<T>({
  board,
  from,
  to,
  inset,
  duration,
  index,
  height,
  item,
  itemKey,
  renderItem,
  testID
}: RowProps<T>) {
  const cell = useSharedValue(index);
  const held = board.rt.held;

  useLayoutEffect(() => {
    const update = { cell, index };
    board.updates.add(update);
    return () => {
      board.updates.delete(update);
    };
  }, [board, cell, index]);

  const gap = useDerivedValue(() => {
    const target = rowOffset(
      cell.value,
      from.value,
      to.value,
      height,
      inset.value
    );
    return duration.value
      ? withTiming(target, { duration: duration.value })
      : target;
  });

  const motion = useAnimatedStyle(() => {
    const hidden = held.value === itemKey;
    return {
      top: cell.value * height + gap.value,
      height,
      opacity: hidden ? 0 : 1,
      pointerEvents: hidden ? ('none' as const) : ('auto' as const)
    };
  });

  const style = useMemo(() => [styles.row, motion], [motion]);

  return (
    <Animated.View testID={testID + '-item-' + itemKey} style={style}>
      <ItemContent item={item} renderItem={renderItem} />
    </Animated.View>
  );
}
const MemoRow = memo(Row) as typeof Row;

function Rows<T>(
  props: Props<T> & Projection & { content: DerivedValue<number> }
) {
  const {
    board,
    section,
    data,
    lane,
    keyExtractor,
    testID,
    renderItem,
    from,
    to,
    inset,
    duration,
    content
  } = props;
  const window = board.windows[section];

  useSyncExternalStore(window.subscribe, window.revision, window.revision);
  const bounds = useAnimatedStyle(() => ({ height: content.value }));
  const style = useMemo(() => [styles.layer, bounds], [bounds]);

  return (
    <Animated.View pointerEvents='box-none' style={style}>
      {window
        .snapshot()
        .slice()
        .sort((a, b) => a - b)
        .map(index => {
          if (index >= data.length) return null;
          const item = data[index];
          const key = keyExtractor(item);

          return (
            <MemoRow
              key={key}
              board={board}
              itemKey={key}
              index={index}
              height={lane.itemHeight}
              item={item}
              testID={testID}
              renderItem={renderItem}
              from={from}
              to={to}
              inset={inset}
              duration={duration}
            />
          );
        })}
    </Animated.View>
  );
}

export function Pane<T>(props: Props<T>) {
  const { board, lane, section, data, keyExtractor, testID } = props;
  const { width, height, itemHeight, count } = lane;
  const rt = board.rt;
  const registry = board.windows[section];
  const { offset, edge, jump } = rt.panes[section];
  const { drag, held, frame } = rt;
  const scrollRef = useAnimatedRef<ScrollView>();
  const viewport = useSharedValue(height);

  useLayoutEffect(() => {
    viewport.value = height;
  }, [height, viewport]);

  useScrollOffset(scrollRef, offset);

  const from = useDerivedValue(() => {
    const source = drag.value?.from;
    return held.value !== null && source?.section === section
      ? source.index
      : -1;
  });

  const to = useDerivedValue(() => {
    const d = drag.value;
    if (!d || held.value === null) return -1;
    if (!d.to) return from.value;
    return d.to.section === section ? d.to.index : -1;
  });

  const duration = useDerivedValue(() => {
    const phase = drag.value?.phase;
    if (!phase || phase === 'pending') return 0;
    return Math.min(95, frame.value?.duration ?? 0);
  });

  const inset = useDerivedValue(() =>
    from.value >= 0 && to.value < 0
      ? removalInset(offset.value, count, itemHeight, height)
      : 0
  );

  const extra = useDerivedValue(() =>
    insertionSpace(from.value, to.value, itemHeight)
  );

  const content = useDerivedValue(() => count * itemHeight + extra.value);

  useEdgeScroll(scrollRef, offset, edge, viewport, content);

  useAnimatedReaction(
    () => jump.value,
    y => {
      if (y < 0) return;
      jump.value = -1;
      stepScroll(scrollRef, offset, y);
    }
  );

  useAnimatedReaction(
    () => offset.value,
    (y, before) => {
      const d = drag.value;
      if (
        before != null &&
        y !== before &&
        d?.phase === 'dragging' &&
        !d.scripted &&
        d.to?.section === section
      ) {
        moveAt(rt, rt.point.value, d.id);
      }
    }
  );

  const footer = useAnimatedStyle(() => ({ height: extra.value }));

  const tail = useMemo(
    () => <Animated.View pointerEvents='none' style={footer} />,
    [footer]
  );

  const render = useCallback(
    ({ index }: { index: number }) => (
      <SlotView registry={registry} index={index} height={itemHeight} />
    ),
    [registry, itemHeight]
  );

  const size = useCallback(() => itemHeight, [itemHeight]);

  const measure = useCallback(
    (_: unknown, index: number) => ({
      length: itemHeight,
      offset: itemHeight * index,
      index
    }),
    [itemHeight]
  );

  const style = useMemo(
    () => ({ width, height, overflow: 'hidden' as const }),
    [width, height]
  );

  const { renderItem } = props;

  const layer = useMemo(
    () => (
      <Rows
        board={board}
        lane={lane}
        section={section}
        data={data}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        testID={testID}
        from={from}
        to={to}
        inset={inset}
        duration={duration}
        content={content}
      />
    ),
    [
      board,
      lane,
      section,
      data,
      keyExtractor,
      renderItem,
      testID,
      from,
      to,
      inset,
      duration,
      content
    ]
  );

  const common = {
    data,
    keyExtractor,
    renderItem: render,
    renderScrollComponent,
    keyboardShouldPersistTaps: 'handled' as const,
    ListFooterComponent: tail
  };

  return (
    <View testID={testID + '-pane-' + lane.key} style={style}>
      <Viewport layer={layer} scrollRef={scrollRef}>
        {section === 0 ? (
          <FlatList {...common} getItemLayout={measure} windowSize={5} />
        ) : (
          <LegendList
            {...common}
            maintainVisibleContentPosition={false}
            drawDistance={8 * itemHeight}
            getFixedItemSize={size}
            estimatedItemSize={itemHeight}
            recycleItems
          />
        )}
      </Viewport>
    </View>
  );
}
