import { render } from '@testing-library/react-native';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import Sortable from '../index';
import ItemCell, { type ItemCellProps } from './shared/DraggableView/ItemCell';

it('applies itemStyle to every sortable item wrapper', () => {
  const itemStyle = { width: '100%' as const };
  const view = render(
    <GestureHandlerRootView>
      <Sortable.Flex flexDirection='column' itemStyle={itemStyle} width='fill'>
        <View key='first' />
        <View key='second' />
      </Sortable.Flex>
    </GestureHandlerRootView>
  );

  const cells = view.UNSAFE_root.findAllByType(ItemCell);
  expect(cells).toHaveLength(2);
  expect(cells.map(cell => (cell.props as ItemCellProps).baseStyle)).toEqual([
    itemStyle,
    itemStyle
  ]);
});
