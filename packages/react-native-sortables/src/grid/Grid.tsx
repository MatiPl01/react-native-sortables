import React, {
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react';
import type { ViewStyle } from 'react-native';
import { I18nManager, View } from 'react-native';
import { GestureDetector } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';

import { useDragSurface } from '../shared';
import { handoff } from '../shared/platform';
import { GridCell, Snapshot } from './components';
import { createController } from './controller';
import { keysFor, validateLayout } from './engine';
import type { GridProps } from './types';
import { useGridPan } from './useGridPan';

export function Grid<T>({
  data,
  keyExtractor,
  onDragEnd,
  renderItem,
  renderItemWithIndex,
  protectFocus,
  columns,
  itemWidth,
  itemHeight,
  gap = 0,
  rtl = I18nManager.isRTL,
  mode = 'handoff',
  previewClock,
  activationDelay = 140,
  dropDuration = 160,
  decisionTimeout = 2500,
  testID,
  ref
}: GridProps<T>) {
  const [board] = useState(() => createController<T>(previewClock));
  const keys = useMemo(() => keysFor(data, keyExtractor), [data, keyExtractor]);

  const layout = useMemo(() => {
    const next = { columns, itemWidth, itemHeight, gap, rtl };
    validateLayout(next);
    return next;
  }, [columns, itemWidth, itemHeight, gap, rtl]);

  const style = useMemo<ViewStyle>(
    () => ({
      position: 'relative',
      width: itemWidth,
      height: itemHeight,
      alignSelf: 'flex-start',
      flexShrink: 0
    }),
    [itemWidth, itemHeight]
  );

  const container = useMemo<ViewStyle>(
    () => ({
      width: columns * itemWidth + (columns - 1) * gap,
      gap,
      flexWrap: 'wrap',
      flexDirection: 'row',
      direction: rtl ? 'rtl' : 'ltr'
    }),
    [columns, itemWidth, gap, rtl]
  );

  const driver = mode === 'control' ? 'control' : handoff;
  const duration = useReducedMotion() ? 0 : dropDuration;
  const gesture = useGridPan(board.runtime, activationDelay, board.editing);
  const node = useRef<View>(null);

  useDragSurface(node, board.runtime.drag);
  useLayoutEffect(() => board.dispose, [board]);

  useLayoutEffect(() => {
    board.observe({
      keys,
      data,
      onDragEnd,
      layout,
      driver,
      duration,
      timeout: decisionTimeout
    });
  });

  useImperativeHandle(ref, () => board.handle, [board]);

  if (
    [duration, activationDelay, decisionTimeout].some(
      n => !Number.isFinite(n) || n < 0
    )
  ) {
    throw new Error('Expected finite nonnegative grid timings');
  }

  return (
    <GestureDetector gesture={gesture} touchAction='none' userSelect='none'>
      <View ref={node} testID={testID} collapsable={false} style={container}>
        <Snapshot
          data={data}
          isProposal={board.isProposal}
          active={board.runtime.drag}
          keys={keys}
          layout={layout}
          driver={driver}
          registry={board.registry}>
          {keys.map((key, slot) => (
            <GridCell
              key={key}
              itemKey={key}
              registry={board.registry}
              relative={driver === 'relative'}
              protectFocus={protectFocus}
              rtl={rtl}
              style={style}
              slot={slot}
              item={data[slot]}
              renderItem={renderItem}
              renderItemWithIndex={renderItemWithIndex}
              testID={testID ? `${testID}-${key}` : undefined}
            />
          ))}
        </Snapshot>
      </View>
    </GestureDetector>
  );
}
