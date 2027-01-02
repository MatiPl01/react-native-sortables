import React, { useMemo } from 'react';
import type { ScrollView } from 'react-native';
import Animated, {
  useAnimatedRef,
  useScrollOffset
} from 'react-native-reanimated';

import type { TransferBoardProps } from 'react-native-sortables/transfer';
import { Board } from '../../../packages/react-native-sortables/src/transfer/TransferBoard';
import { scrollStyle } from '../../../packages/react-native-sortables/src/virtualization/scroll';

// The board can grow by a row during hover, or by several rows as cards
// accumulate in the single-column section. Keep the footer outside the board.
export function BoardWindow<T>({
  height,
  ...props
}: TransferBoardProps<T> & { height: number }) {
  const ref = useAnimatedRef<ScrollView>();
  const offset = useScrollOffset(ref);
  const clip = useMemo(() => ({ height, offset }), [height, offset]);

  return (
    <Animated.ScrollView
      ref={ref}
      testID='board-window'
      style={[scrollStyle, { height, width: props.width }]}
      bounces={false}
      keyboardShouldPersistTaps='handled'>
      <Board {...props} clip={clip} />
    </Animated.ScrollView>
  );
}
