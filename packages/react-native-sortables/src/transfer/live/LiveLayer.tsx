import React, {
  memo,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  type DerivedValue,
  makeMutable,
  useAnimatedStyle,
  useDerivedValue,
  withTiming
} from 'react-native-reanimated';

import { ItemContent, type ItemRenderer } from '../../shared';
import { focusedZ } from '../../shared/interactionUtils';
import type { Flow, Model } from '../layout';
import { insertionSpace, removalInset, rowOffset } from '../rowUtils';
import type { TransferBoardProps } from '../types';
import { channels, type LiveController } from './controller';
import { EditorClip, useLiveFocus } from './editor';
import {
  fixedSlots,
  followScroll,
  landingFor,
  type Positioned,
  virtualSlots
} from './slots';
import { usePinnedOffset } from './usePinnedOffset';

type ItemProps<T> = Positioned & {
  board: LiveController<T>;
  inset: DerivedValue<number>;
  protectFocus?: boolean;
  testID: string;
  renderItem: ItemRenderer<T>;
  item?: T;
  header?: React.ReactNode;
};

const styles = StyleSheet.create({
  card: { position: 'absolute' },
  layer: { position: 'absolute', top: 0, left: 0 },
  backdrop: { position: 'absolute', top: 0, zIndex: 1 }
});

function LiveItem<T>(props: ItemProps<T>) {
  const {
    board,
    inset,
    id,
    index,
    section,
    virtual,
    x,
    y,
    width,
    height,
    item,
    renderItem,
    header,
    testID
  } = props;

  const editor = useLiveFocus(
    props.protectFocus,
    board.window,
    id,
    index,
    virtual
  );

  const focused = editor?.focused;
  const { active, viewport } = board.virtual;
  const { offset, insertAt, sourceIndex, landing } = board.runtime.list!;
  const drag = board.runtime.drag;
  const node = useRef<View>(null);
  const [signals] = useState(() => channels({ width, height }));

  const [channel] = useState(() =>
    makeMutable({ section, index, virtual, x, y, width, height })
  );

  useLayoutEffect(
    () =>
      board.register(id, node, signals, {
        channel,
        next: { section, index, virtual, x, y, width, height }
      }),
    [board, channel, signals, id, section, index, virtual, x, y, width, height]
  );

  const gap = useDerivedValue(() => {
    const row = channel.value;
    if (!row.virtual) return 0;
    const target = rowOffset(
      row.index,
      sourceIndex.value,
      insertAt.value,
      row.height,
      inset.value
    );
    return drag.value?.phase === 'dragging'
      ? withTiming(target, { duration: 95 })
      : target;
  });

  const pinnedOffset = usePinnedOffset(
    node,
    offset,
    channel,
    sourceIndex,
    landing
  );

  const follow = useDerivedValue(() =>
    followScroll(channel.value, sourceIndex.value, pinnedOffset.value, active)
  );

  const style = useAnimatedStyle(() => {
    const slot = channel.value;
    const tracking = follow.value;
    // Ordinary virtual rows ride the native scroll surface with no JS tracking.
    if (tracking === null) {
      return {
        top: slot.y,
        left: 0,
        width: slot.width,
        height: slot.height,
        zIndex: focused?.value ? focusedZ : 0,
        transform: [
          { translateX: 0 },
          { translateY: viewport.value.ty + gap.value }
        ]
      };
    }
    const pinned = typeof tracking === 'number';
    const p = pinned ? signals.motion.value : tracking.motion;
    const size = pinned ? signals.size.value : tracking.size;
    const landed = landingFor(slot, landing?.value);
    const scrollY = landed?.offset ?? (pinned ? tracking : tracking.offset);
    return {
      top: slot.virtual ? 0 : slot.y,
      left: slot.virtual ? 0 : slot.x,
      width: size.width,
      height: size.height,
      zIndex: focused?.value ? focusedZ : landed?.settled ? 0 : p.z ? 10 : 2,
      transform: [{ translateX: p.tx }, { translateY: p.ty + scrollY }]
    };
  });

  const cardStyle = useMemo(() => [styles.card, style], [style]);
  const content =
    index < 0 ? (
      header
    ) : (
      <ItemContent item={item as T} renderItem={renderItem} />
    );

  return (
    <Animated.View
      ref={node}
      {...editor?.events}
      pointerEvents={focused ? 'box-none' : undefined}
      testID={testID}
      collapsable={false}
      style={cardStyle}>
      {focused ? (
        <EditorClip
          focused={focused}
          channel={channel}
          offset={offset}
          source={sourceIndex}
          gap={gap}>
          {content}
        </EditorClip>
      ) : (
        content
      )}
    </Animated.View>
  );
}

const MemoItem = memo(LiveItem) as typeof LiveItem;

export type LiveProps<T> = TransferBoardProps<T> & {
  /** Fill the space below the regular sections as they grow or shrink. */
  height?: number;
  renderItem: ItemRenderer<T>;
  pinnedBackground?: string;
};

type LayerProps<T> = Pick<
  LiveProps<T>,
  | 'renderItem'
  | 'renderHeader'
  | 'sections'
  | 'testID'
  | 'pinnedBackground'
  | 'protectFocus'
> & {
  board: LiveController<T>;
  home: Flow;
  model: Model;
  viewportHeight: DerivedValue<number>;
};

export function LiveLayer<T>({
  board,
  home,
  model,
  viewportHeight,
  renderItem,
  renderHeader,
  sections,
  testID = 'transfer',
  protectFocus,
  pinnedBackground = '#F5F7F6'
}: LayerProps<T>) {
  useSyncExternalStore(
    board.window.subscribe,
    board.window.revision,
    board.window.revision
  );

  const rows = model.keys[model.keys.length - 1];
  const remap = board.window.remapFocus(
    protectFocus ? rows.length : 0,
    i => rows[i],
    key => 'item:' + key
  );

  useLayoutEffect(() => remap?.commit(), [remap]);
  const { viewport, origin } = board.virtual;
  const { offset, sourceIndex, insertAt } = board.runtime.list!;
  const background = useRef<View>(null);
  const pinnedOffset = usePinnedOffset(background, offset);

  const backdrop = useAnimatedStyle(() => ({
    height: origin.value + viewport.value.ty,
    transform: [{ translateY: pinnedOffset.value }]
  }));

  const n = sections.length - 1;
  const { itemHeight } = sections[n];
  const count = sections[n].data.length;
  const rowsHeight = count * itemHeight;
  const drag = board.runtime.drag;

  const inset = useDerivedValue(() => {
    if (sourceIndex.value < 0 || insertAt.value >= 0) return 0;
    const height =
      drag.value?.positions.bands[n]?.height ?? viewportHeight.value;
    return removalInset(offset.value, count, itemHeight, height);
  });

  const layer = useAnimatedStyle(() => ({
    height:
      origin.value +
      viewport.value.ty +
      Math.max(
        viewportHeight.value,
        rowsHeight +
          insertionSpace(sourceIndex.value, insertAt.value, itemHeight)
      )
  }));

  const width = model.layout.width;

  const layerStyle = useMemo(
    () => [styles.layer, { width }, layer],
    [width, layer]
  );

  const backdropStyle = useMemo(
    () => [
      styles.backdrop,
      { width, backgroundColor: pinnedBackground },
      backdrop
    ],
    [width, pinnedBackground, backdrop]
  );

  const renderSlot = useCallback(
    (entry: Positioned) => {
      const section = sections[entry.section];
      const isHeader = entry.index < 0;
      let header: React.ReactNode;
      if (isHeader) {
        header = renderHeader ? (
          renderHeader({ section })
        ) : (
          <Text>{section.label ?? section.key}</Text>
        );
      }

      return (
        <MemoItem
          key={entry.id}
          protectFocus={!isHeader && protectFocus}
          board={board}
          inset={inset}
          {...entry}
          item={isHeader ? undefined : section.data[entry.index]}
          header={header}
          testID={testID + '-' + entry.id.replace(':', '-')}
          renderItem={renderItem}
        />
      );
    },
    [sections, renderHeader, renderItem, protectFocus, board, inset, testID]
  );

  const fixed = useMemo(
    () => fixedSlots(model, home).map(renderSlot),
    [model, home, renderSlot]
  );

  const mounted = remap?.rows ?? board.window.snapshot();
  const visible = virtualSlots(model, home, mounted).map(renderSlot);

  // One flat sibling array lets a keyed item cross the boundary without a remount.
  return (
    <Animated.View pointerEvents='box-none' style={layerStyle}>
      <Animated.View ref={background} style={backdropStyle} />
      {fixed.concat(visible)}
    </Animated.View>
  );
}
