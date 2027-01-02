import React, {
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useState
} from 'react';
import { FlatList, type ScrollView } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useScrollOffset
} from 'react-native-reanimated';

import { useDragSurface } from '../../shared';
import { tapPolicy } from '../../shared/interactionUtils';
import {
  renderScrollComponent,
  stepScroll,
  useEdgeScroll,
  Viewport
} from '../../virtualization';
import { SlotView } from '../../virtualization/window';
import { moveAt, useTransferPan } from '../core';
import { flow, prepare } from '../layout';
import { insertionSpace } from '../rowUtils';
import { createLiveController } from './controller';
import { LiveLayer, type LiveProps } from './LiveLayer';

// Experimental mixed mode. One real FlatList controls scroll and windowing.
// All visible cards remain siblings inside its scroll surface, including those
// pinned above the list. There is no overlay copy or transfer across parents.
export function LiveTransferBoardWithList<T>(props: LiveProps<T>) {
  const {
    sections,
    width,
    height: boardHeight,
    headerHeight,
    sectionGap,
    keyExtractor,
    renderItem,
    renderHeader,
    pinnedBackground,
    activationDelay = 140,
    dropDuration = 160,
    testID = 'transfer',
    ref
  } = props;
  const n = sections.length - 1;
  const target = sections[n];
  if (!target?.virtual)
    throw new Error(
      'LiveTransferBoardWithList requires one final virtual section'
    );
  const { itemHeight, data } = target;

  const model = useMemo(
    () =>
      prepare({
        sections,
        width,
        boardHeight,
        headerHeight,
        sectionGap,
        keyExtractor
      }),
    [sections, width, headerHeight, sectionGap, keyExtractor, boardHeight]
  );

  const home = useMemo(() => flow(model.layout), [model]);
  const top = home.bands[n].top;
  const [board] = useState(() => createLiveController<T>(top));
  const { runtime, window } = board;
  const { offset, edge, requestOffset, sourceIndex, insertAt } = runtime.list!;
  const { viewport, origin } = board.virtual;
  const duration = useReducedMotion() ? 0 : Math.max(0, dropDuration);
  const gesture = useTransferPan(runtime, activationDelay, board.editing);

  useDragSurface(board.node, runtime.drag);

  useLayoutEffect(() => board.dispose, [board]);

  useLayoutEffect(() => {
    board.observeViewport(model, home);
    board.observe({ props, model, home, duration });
  });

  useImperativeHandle(ref, () => board.handle, [board]);

  const scrollRef = useAnimatedRef<ScrollView>();
  const extent = runtime.extent;
  const height = home.height;

  const viewportHeight = useDerivedValue(
    () => (extent.value || height) - origin.value - viewport.value.ty
  );

  useScrollOffset(scrollRef, offset);
  // Only an incoming item can extend a full viewport beyond its last row.
  const rowsHeight = data.length * itemHeight;

  const extra = useDerivedValue(() =>
    insertionSpace(sourceIndex.value, insertAt.value, itemHeight)
  );

  const content = useDerivedValue(() => rowsHeight + extra.value);

  useEdgeScroll(scrollRef, offset, edge, viewportHeight, content);

  useAnimatedReaction(
    () => requestOffset.value,
    y => {
      if (y >= 0) {
        requestOffset.value = -1;
        stepScroll(scrollRef, offset, y);
      }
    }
  );

  useAnimatedReaction(
    () => offset.value,
    (y, prev) => {
      if (
        prev != null &&
        y !== prev &&
        runtime.drag.value?.phase === 'dragging'
      ) {
        moveAt(runtime, runtime.point.value);
      }
    }
  );

  const spacer = useAnimatedStyle(() => ({
    height: origin.value + viewport.value.ty
  }));

  const footer = useAnimatedStyle(() => ({ height: extra.value }));
  const reserve = useAnimatedStyle(() => ({ height: extent.value || height }));

  const style = useMemo(
    () => [{ width, overflow: 'hidden' as const }, reserve],
    [width, reserve]
  );

  const listStyle = useMemo(() => ({ width }), [width]);

  const header = useMemo(
    () => <Animated.View pointerEvents='none' style={spacer} />,
    [spacer]
  );

  const tail = useMemo(
    () => <Animated.View pointerEvents='none' style={footer} />,
    [footer]
  );

  const layer = useMemo(
    () => (
      <LiveLayer
        board={board}
        model={model}
        home={home}
        viewportHeight={viewportHeight}
        sections={sections}
        renderItem={renderItem}
        renderHeader={renderHeader}
        pinnedBackground={pinnedBackground}
        protectFocus={props.protectFocus}
        testID={testID}
      />
    ),
    [
      board,
      home,
      viewportHeight,
      model,
      sections,
      renderItem,
      renderHeader,
      pinnedBackground,
      props.protectFocus,
      testID
    ]
  );

  const render = useCallback(
    ({ index }: { index: number }) => (
      <SlotView registry={window} index={index} height={itemHeight} />
    ),
    [window, itemHeight]
  );

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: itemHeight,
      offset: top + index * itemHeight,
      index
    }),
    [itemHeight, top]
  );

  return (
    <GestureDetector gesture={gesture} touchAction='none' userSelect='none'>
      <Animated.View
        ref={board.node}
        testID={testID}
        collapsable={false}
        style={style}>
        <Viewport scrollRef={scrollRef} layer={layer}>
          <FlatList
            testID={testID + '-viewport'}
            data={data}
            renderItem={render}
            keyExtractor={keyExtractor}
            style={listStyle}
            keyboardShouldPersistTaps={tapPolicy(props)}
            removeClippedSubviews={false}
            windowSize={5}
            renderScrollComponent={renderScrollComponent}
            ListHeaderComponent={header}
            ListFooterComponent={tail}
            getItemLayout={getItemLayout}
          />
        </Viewport>
      </Animated.View>
    </GestureDetector>
  );
}
