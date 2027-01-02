import React, {
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useState
} from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion
} from 'react-native-reanimated';

import { type ItemRenderer, useDragSurface } from '../../shared';
import { send } from '../../shared/platform';
import { createPair, type Pair } from './controller';
import { ready } from './engine';
import { pairLayout, type PairProps, pendingBox } from './model';
import { Pane } from './Pane';
import { usePan } from './usePan';

const styles = StyleSheet.create({
  row: { flexDirection: 'row', direction: 'ltr', alignItems: 'flex-start' },
  overlay: { position: 'absolute', top: 0, left: 0, zIndex: 5 }
});

type Lift<T> = { id: number; key: string; item: T };
type OverlayProps<T> = {
  board: Pair<T>;
  renderPreview: ItemRenderer<T>;
  testID: string;
};

function Overlay<T>({ board, testID, renderPreview }: OverlayProps<T>) {
  const [card, setCard] = useState<Lift<T> | null>(null);

  useImperativeHandle(
    board.port,
    () => ({
      show(id, key, item) {
        setCard({ id, key, item });
      },

      hide(id) {
        setCard(previous => (previous?.id === id ? null : previous));
      }
    }),
    []
  );

  // Keep the mapper ready before pickup. The preview body is mounted only
  // while needed, then released independently from either list.
  const { box, held, frame, drag, panes } = board.rt;
  const left = panes[0].offset;
  const right = panes[1].offset;

  const pending = useDerivedValue(() => {
    const d = drag.value;
    const layout = frame.value;
    if (!layout || d?.phase !== 'pending' || !d.to) return null;
    return pendingBox(layout, d.to, d.to.section ? right.value : left.value);
  });

  const motion = useAnimatedStyle(() => {
    const { x, y, width, height } = pending.value ?? box.value;
    return {
      width,
      height,
      opacity: held.value == null ? 0 : 1,
      overflow: pending.value ? ('hidden' as const) : ('visible' as const),
      transform: [{ translateX: x }, { translateY: y }]
    };
  });

  const content = useAnimatedStyle(() => ({
    height: pending.value?.inner ?? ('100%' as const),
    transform: [{ translateY: pending.value?.shift ?? 0 }]
  }));

  const style = useMemo(() => [styles.overlay, motion], [motion]);

  useLayoutEffect(() => {
    if (card) send(ready, board.rt, card.id, card.key);
  }, [board, card]);

  return (
    <Animated.View
      pointerEvents='none'
      aria-hidden
      style={style}
      testID={card ? testID + '-preview' : undefined}>
      {card ? (
        <Animated.View style={content}>
          {renderPreview({ item: card.item })}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

// Each list owns its real scroll surface. Only a temporary presentation crosses
// the gap. A move between parents creates a new destination content instance.
export function PairTransferBoard<T>(props: PairProps<T>) {
  const {
    ref,
    sections,
    keyExtractor,
    width,
    headerHeight = 32,
    sectionGap = 12,
    activationDelay = 170,
    dropDuration = 150,
    testID = 'transfer',
    renderItem,
    renderPreview,
    renderHeader
  } = props;
  const [board] = useState(createPair<T>);
  const duration = useReducedMotion() ? 0 : dropDuration;

  const layout = useMemo(
    () =>
      pairLayout(
        { width, sections, keyExtractor, headerHeight, sectionGap },
        duration
      ),
    [width, sections, keyExtractor, headerHeight, sectionGap, duration]
  );

  const pan = usePan(board.rt, activationDelay, board.editing);

  useDragSurface(board.root, board.rt.drag);
  useLayoutEffect(() => board.dispose, [board]);
  useLayoutEffect(() => board.observe(props, layout));
  useImperativeHandle(ref, () => board.handle, [board]);

  const style = useMemo(
    () => [styles.row, { width, columnGap: sectionGap }],
    [width, sectionGap]
  );

  const header = useMemo(() => ({ height: headerHeight }), [headerHeight]);
  const laneWidth = layout.lanes[0].width;
  const column = useMemo(() => ({ width: laneWidth }), [laneWidth]);

  return (
    <GestureDetector gesture={pan} touchAction='pan-y' userSelect='none'>
      <View ref={board.root} collapsable={false} testID={testID} style={style}>
        {sections.map((section, i) => (
          <View key={section.key} style={column}>
            <View testID={testID + '-header-' + section.key} style={header}>
              {renderHeader ? (
                renderHeader({ section })
              ) : (
                <Text>{section.label ?? section.key}</Text>
              )}
            </View>
            <Pane
              board={board}
              testID={testID}
              section={i}
              lane={layout.lanes[i]}
              data={section.data}
              renderItem={renderItem}
              keyExtractor={keyExtractor}
            />
          </View>
        ))}
        <Overlay board={board} testID={testID} renderPreview={renderPreview} />
      </View>
    </GestureDetector>
  );
}
