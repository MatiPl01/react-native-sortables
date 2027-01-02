import React, { type ReactNode, useCallback, useMemo, useState } from 'react';
import { type StyleProp, View, type ViewStyle } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';

import { useDragSurface } from '../../shared';
import { Viewport } from '../../virtualization';
import {
  createWindow,
  type LiveWindow,
  SlotView
} from '../../virtualization/window';
import { type Layout, layout } from './geometry';
import { LiveRows, type RowSource } from './LiveRows';
import type { Drag } from './motion';
import type { ListController, ListOptions, ListProps } from './types';
import { useDriver } from './useDriver';

type FrameProps<T> = ListOptions &
  RowSource<T> & {
    geometry: Layout;
    identity: readonly unknown[];
    commit: (drag: Drag) => void;
    registry: LiveWindow;
    controller?: ListController;
    children: ReactNode;
  };

export function ListFrame<T>(props: FrameProps<T>) {
  const { identity, geometry, width, height, testID, style, commit, children } =
    props;
  const { registry } = props;

  const { gesture, onLayout, motion, scrollRef, node } = useDriver(
    props,
    geometry,
    identity,
    registry,
    commit,
    props.controller
  );

  useDragSurface(node, motion.drag);
  const {
    motionMode,
    protectFocus,
    itemAt,
    keyExtractor,
    header,
    renderItem,
    renderItemWithIndex
  } = props;

  const container = useMemo<StyleProp<ViewStyle>>(
    () => [
      {
        width,
        height,
        flex: height == null ? 1 : undefined,
        overflow: 'hidden'
      },
      style
    ],
    [width, height, style]
  );

  const layer = useMemo(
    () => (
      <LiveRows
        registry={registry}
        geometry={geometry}
        motion={motion}
        motionMode={motionMode}
        protectFocus={protectFocus}
        itemAt={itemAt}
        keyExtractor={keyExtractor}
        header={header}
        testID={testID}
        {...(renderItem ? { renderItem } : { renderItemWithIndex })}
      />
    ),
    [
      registry,
      geometry,
      motion,
      motionMode,
      protectFocus,
      itemAt,
      keyExtractor,
      header,
      testID,
      renderItem,
      renderItemWithIndex
    ]
  );

  return (
    <GestureDetector gesture={gesture} touchAction='pan-y' userSelect='none'>
      <View
        ref={node}
        testID={testID}
        onLayout={onLayout}
        collapsable={false}
        style={container}>
        <Viewport layer={layer} scrollRef={scrollRef}>
          {children}
        </Viewport>
      </View>
    </GestureDetector>
  );
}

export function PlainList<
  T,
  Info extends { index: number } = { index: number }
>(
  props: ListProps<T> & {
    controller?: ListController;
    /** A sizing pass reserves space but must not claim a visible row. */
    isMeasurement?: (info: Info) => boolean;
    children: (render: (info: Info) => React.JSX.Element) => ReactNode;
  }
) {
  const { data, itemHeight, onDragEnd, keyExtractor, isMeasurement } = props;
  const [registry] = useState(createWindow);

  const geometry = useMemo(
    () => layout([data.length], itemHeight),
    [data.length, itemHeight]
  );

  const render = useCallback(
    (info: Info) => (
      <SlotView
        registry={isMeasurement?.(info) ? undefined : registry}
        height={itemHeight}
        index={info.index}
      />
    ),
    [itemHeight, registry, isMeasurement]
  );

  const itemAt = useCallback((index: number) => data[index], [data]);

  const commit = useCallback(
    ({ from, to }: Drag) => {
      const key = keyExtractor(data[from.index]);
      const next = from.index === to.index ? (data as T[]) : data.slice();
      if (next !== data)
        next.splice(to.index, 0, ...next.splice(from.index, 1));
      onDragEnd({ data: next, key, fromIndex: from.index, toIndex: to.index });
    },
    [keyExtractor, data, onDragEnd]
  );

  return (
    <ListFrame
      {...props}
      registry={registry}
      geometry={geometry}
      identity={data}
      commit={commit}
      itemAt={itemAt}>
      {props.children(render)}
    </ListFrame>
  );
}
