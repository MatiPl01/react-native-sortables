import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Sortable from 'react-native-sortables';

import { ScrollScreen } from '@/components';
import { IS_WEB } from '@/constants';
import { useContentWidth } from '@/hooks';
import { colors } from '@/theme';

const PADDING = 20;
const GAP = 15;

export default function ComplexLayoutExample() {
  const [tileOrder, setTileOrder] = useState([0, 1, 2, 3]);
  const width = useContentWidth() - 2 * PADDING;
  const columnWidth = Math.floor((width - GAP) / 2);
  const square = { height: columnWidth, width: columnWidth };
  const wide = { height: Math.round(columnWidth / 2), width };
  const tileSizes = [square, square, wide, wide];

  return (
    <ScrollScreen>
      <Sortable.Flex
        activeItemScale={1.05}
        enableActiveItemSnap={false}
        justifyContent='space-between'
        key={IS_WEB ? width : undefined}
        padding={PADDING}
        rowGap={GAP}
        debug
        onDragEnd={({ order }) => setTileOrder(order(tileOrder))}>
        {tileOrder.map(id => (
          <View key={id} style={[styles.tile, tileSizes[id]]} />
        ))}
      </Sortable.Flex>
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: colors.primary,
    borderRadius: 10
  }
});
