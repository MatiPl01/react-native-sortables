import React, { useCallback, useLayoutEffect, useMemo } from 'react';
import { FlatList, type ScrollView } from 'react-native';
import Animated, {
  type DerivedValue,
  scrollTo,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useScrollOffset,
  useSharedValue
} from 'react-native-reanimated';

import { ItemContent, type ItemRenderer } from '../../shared';
import {
  renderScrollComponent,
  useEdgeScroll,
  Viewport
} from '../../virtualization';
import { insertionSpace, removalInset, rowOffset } from '../rowUtils';

type Projection = {
  insertAt: SharedValue<number>;
  sourceIndex: SharedValue<number>;
  itemHeight: number;
};
type Props<T> = Projection & {
  data: readonly T[];
  keyExtractor: (item: T) => string;
  renderItem: ItemRenderer<T>;
  width: number;
  height: number;
  offset: SharedValue<number>;
  edge: SharedValue<number>;
  requestOffset?: SharedValue<number>;
};

function Row<T>({
  index,
  item,
  renderItem,
  sourceIndex,
  insertAt,
  inset,
  itemHeight
}: Projection & {
  item: T;
  index: number;
  inset: DerivedValue<number>;
  renderItem: ItemRenderer<T>;
}) {
  const motion = useAnimatedStyle(() => {
    const from = sourceIndex.value;
    const y = rowOffset(index, from, insertAt.value, itemHeight, inset.value);
    return {
      opacity: from === index ? 0 : 1,
      transform: [{ translateY: y }]
    };
  });

  const placement = useMemo(
    () => [{ height: itemHeight }, motion],
    [itemHeight, motion]
  );

  return (
    <Animated.View style={placement}>
      <ItemContent item={item} renderItem={renderItem} />
    </Animated.View>
  );
}

// The transfer board supplies the gesture, active presentation and final order.
export function PassiveList<T>({
  data,
  keyExtractor,
  width,
  height,
  itemHeight,
  renderItem,
  sourceIndex,
  insertAt,
  edge,
  offset,
  requestOffset
}: Props<T>) {
  const ref = useAnimatedRef<ScrollView>();
  const viewport = useSharedValue(height);

  useLayoutEffect(() => {
    viewport.value = height;
  }, [height, viewport]);

  useScrollOffset(ref, offset);
  const count = data.length;
  const rowsHeight = itemHeight * count;

  const inset = useDerivedValue(() =>
    sourceIndex.value >= 0 && insertAt.value < 0
      ? removalInset(offset.value, count, itemHeight, height)
      : 0
  );

  const footerHeight = useDerivedValue(() =>
    insertionSpace(sourceIndex.value, insertAt.value, itemHeight)
  );

  const footer = useAnimatedStyle(() => ({ height: footerHeight.value }));
  const contentHeight = useDerivedValue(() => rowsHeight + footerHeight.value);

  useEdgeScroll(ref, offset, edge, viewport, contentHeight);

  useAnimatedReaction(
    () => requestOffset?.value ?? -1,
    y => {
      if (requestOffset && y >= 0) {
        requestOffset.value = -1;
        scrollTo(ref, 0, y, false);
      }
    }
  );

  const render = useCallback(
    ({ item, index }: { item: T; index: number }) => (
      <Row
        item={item}
        index={index}
        itemHeight={itemHeight}
        renderItem={renderItem}
        sourceIndex={sourceIndex}
        insertAt={insertAt}
        inset={inset}
      />
    ),
    [itemHeight, renderItem, sourceIndex, insertAt, inset]
  );

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      index,
      length: itemHeight,
      offset: itemHeight * index
    }),
    [itemHeight]
  );

  const style = useMemo(() => ({ width, height }), [width, height]);

  const end = useMemo(
    () => <Animated.View pointerEvents='none' style={footer} />,
    [footer]
  );

  return (
    <Viewport scrollRef={ref}>
      <FlatList
        style={style}
        renderScrollComponent={renderScrollComponent}
        getItemLayout={getItemLayout}
        data={data}
        keyExtractor={keyExtractor}
        renderItem={render}
        ListFooterComponent={end}
        windowSize={5}
      />
    </Viewport>
  );
}
