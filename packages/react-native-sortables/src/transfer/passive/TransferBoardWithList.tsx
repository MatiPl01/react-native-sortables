import React, { type Ref, useImperativeHandle, useState } from 'react';
import Animated, {
  useAnimatedReaction,
  useAnimatedStyle
} from 'react-native-reanimated';

import { ItemContent, type ItemRenderer } from '../../shared';
import { moveAt, type PreviewPort, type Runtime } from '../core';
import { type AdapterProps, Board } from '../TransferBoard';
import type { TransferBoardProps } from '../types';
import { PassiveList } from './PassiveList';

function List<T>({ runtime, ...props }: AdapterProps<T>) {
  const list = runtime.list!;

  useAnimatedReaction(
    () => list.offset.value,
    (offset, old) => {
      if (
        old != null &&
        offset !== old &&
        runtime.drag.value?.phase === 'dragging'
      ) {
        moveAt(runtime, runtime.point.value);
      }
    }
  );

  return <PassiveList {...props} {...list} />;
}

function Preview<T>({
  runtime,
  port,
  renderItem
}: {
  runtime: Runtime;
  port: Ref<PreviewPort<T>>;
  renderItem: ItemRenderer<T>;
}) {
  const source = runtime.list!.sourceIndex;

  const visible = useAnimatedStyle(() => ({
    flex: 1,
    opacity: source.value >= 0 ? 1 : 0
  }));

  const [card, setCard] = useState<{ item: T; id: number } | null>(null);

  useImperativeHandle(
    port,
    () => ({
      show(id, item) {
        setCard({ id, item });
      },

      hide(id) {
        setCard(current => (current?.id === id ? null : current));
      }
    }),
    []
  );

  return card ? (
    <Animated.View pointerEvents='none' aria-hidden style={visible}>
      <ItemContent item={card.item} renderItem={renderItem} />
    </Animated.View>
  ) : null;
}

const adapter = { List, Preview };

export type TransferBoardWithListProps<T> = TransferBoardProps<T> & {
  renderItem: ItemRenderer<T>;
};

// Import separately. Ordinary boards never initialize the list or preview.
export function TransferBoardWithList<T>(props: TransferBoardWithListProps<T>) {
  return <Board<T> {...props} adapter={adapter} />;
}
