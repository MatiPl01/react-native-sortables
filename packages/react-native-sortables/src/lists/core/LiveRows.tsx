import React, {
  memo,
  type ReactNode,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore
} from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import {
  type SharedValue,
  useDerivedValue,
  useSharedValue,
  withTiming
} from 'react-native-reanimated';

import { ItemContent, type RenderProps } from '../../shared';
import { focusEvents } from '../../shared/interactionUtils';
import { shift } from '../../virtualization/scrollUtils';
import type { LiveWindow } from '../../virtualization/window';
import { headerShift, type Layout, rowPlacements } from './geometry';
import type { Motion } from './motion';
import { RowView, useRowMotion } from './rowMotion';

type Placement = {
  index: number;
  top: number;
  height: number;
  stride: number;
  motion: Motion;
  motionMode?: 'top' | 'transform';
  focused?: SharedValue<boolean>;
  events?: ReturnType<typeof focusEvents>;
  testID?: string;
};

function LiveHost({
  index,
  top,
  height,
  stride,
  motion,
  motionMode,
  focused,
  events,
  testID,
  children
}: Placement & {
  children: ReactNode;
}) {
  const { drag } = motion;

  const projected = useDerivedValue(() => {
    const current = drag.value;
    if (!current) return top;
    const { from, to } = current;
    const amount =
      index < 0
        ? headerShift(-1 - index, from.section, to.section)
        : shift(index, from.index, to.index);
    const target = top + amount * stride;
    return current.phase === 'dragging'
      ? withTiming(target, { duration: 100 })
      : target;
  });

  const { node, style } = useRowMotion(
    index,
    top,
    motion,
    projected,
    motionMode,
    focused
  );

  const placement = useMemo(
    () => [
      styles.host,
      { height },
      motionMode === 'transform' && { top },
      style
    ],
    [height, motionMode, top, style]
  );

  return (
    <RowView
      ref={node}
      {...events}
      testID={testID}
      collapsable={false}
      style={placement}>
      {children}
    </RowView>
  );
}

type CardProps<T> = Placement & RenderProps<T> & { item: T };

function Card<T>({
  item,
  renderItem,
  renderItemWithIndex,
  ...host
}: CardProps<T>) {
  return (
    <LiveHost {...host}>
      <ItemContent
        item={item}
        renderItem={renderItem}
        renderItemWithIndex={renderItemWithIndex}
        index={renderItemWithIndex ? host.index : undefined}
      />
    </LiveHost>
  );
}
const MemoCard = memo(Card) as typeof Card;

// Only lists opting into input protection allocate per-row focus state.
function FocusedCard<T>({
  registry,
  rowKey,
  ...props
}: CardProps<T> & { registry: LiveWindow; rowKey: string }) {
  const focused = useSharedValue(false);
  const { index } = props;

  const events = useMemo(
    () =>
      focusEvents(focused, Platform.OS === 'web', active => {
        if (active) registry.focus(rowKey, index);
        else registry.blur(rowKey);
      }),
    [focused, registry, rowKey, index]
  );

  return <Card {...props} focused={focused} events={events} />;
}
const MemoFocusedCard = memo(FocusedCard) as typeof FocusedCard;

export type RowSource<T> = RenderProps<T> & {
  keyExtractor: (item: T) => string;
  itemAt: (index: number) => T;
  header?: (section: number) => { key: string; node: ReactNode };
  testID?: string;
};

export function LiveRows<T>(
  props: RowSource<T> & {
    geometry: Layout;
    registry: LiveWindow;
    motion: Motion;
    motionMode?: 'top' | 'transform';
    protectFocus?: boolean;
  }
) {
  const {
    geometry: g,
    registry,
    motion,
    itemAt,
    header,
    testID,
    keyExtractor
  } = props;
  const Cell = props.protectFocus ? MemoFocusedCard : MemoCard;

  useSyncExternalStore(
    registry.subscribe,
    registry.revision,
    registry.revision
  );

  const remap = registry.remapFocus(
    props.protectFocus ? g.count : 0,
    itemAt,
    keyExtractor
  );

  useLayoutEffect(() => remap?.commit(), [remap]);
  const indices = remap?.rows ?? registry.snapshot();

  const canvas = useMemo(
    () => [styles.host, { top: 0, height: g.size, zIndex: 1 }],
    [g.size]
  );

  const placements = rowPlacements(g, indices);

  return (
    <View collapsable={false} pointerEvents='box-none' style={canvas}>
      {placements.map(({ index, top }) => {
        if (index < 0) {
          const info = header?.(-1 - index);
          if (!info) return null;

          return (
            <LiveHost
              key={'header:' + info.key}
              index={index}
              top={top}
              height={g.headerHeight}
              stride={g.itemHeight}
              motionMode={props.motionMode}
              motion={motion}
              testID={testID && testID + '-header-' + info.key}>
              {info.node}
            </LiveHost>
          );
        }
        const item = itemAt(index);
        const key = keyExtractor(item);

        return (
          <Cell
            key={'item:' + key}
            rowKey={key}
            registry={registry}
            index={index}
            top={top}
            height={g.itemHeight}
            stride={g.itemHeight}
            motionMode={props.motionMode}
            motion={motion}
            testID={testID && testID + '-row-' + key}
            item={item}
            {...(props.renderItem
              ? { renderItem: props.renderItem }
              : { renderItemWithIndex: props.renderItemWithIndex })}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { position: 'absolute', left: 0, right: 0 }
});
