import { render } from '@testing-library/react-native';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import Sortable from '../index';
import ItemCell, { type ItemCellProps } from './shared/DraggableView/ItemCell';

const mockItemCellRender = jest.fn();

jest.mock('./shared/DraggableView/ItemCell', () => {
  const { default: ActualItemCell } = jest.requireActual<{
    default: typeof ItemCell;
  }>('./shared/DraggableView/ItemCell');

  return {
    __esModule: true,
    default: function CountingItemCell(props: ItemCellProps) {
      mockItemCellRender();
      return <ActualItemCell {...props} />;
    }
  };
});

function TestFlex({ itemStyle }: { itemStyle: ViewStyle }) {
  return (
    <GestureHandlerRootView>
      <Sortable.Flex flexDirection='column' itemStyle={itemStyle} width='fill'>
        <View key='first' />
        <View key='second' />
      </Sortable.Flex>
    </GestureHandlerRootView>
  );
}

it('measures each styled wrapper once, including its padding and border', () => {
  const itemStyle = { borderWidth: 2, padding: 5, width: '100%' as const };
  const view = render(<TestFlex itemStyle={itemStyle} />);
  const cells = view.UNSAFE_root.findAllByType(ItemCell);
  expect(cells).toHaveLength(2);
  for (const cell of cells) {
    const measured = cell.findAll(
      node => typeof node.type === 'string' && !!node.props.onLayout
    );
    expect(measured).toHaveLength(1);
    expect(StyleSheet.flatten(measured[0]!.props.style)).toMatchObject(
      itemStyle
    );
  }
});

it('does not re-render items when an equal inline itemStyle is passed', () => {
  const view = render(<TestFlex itemStyle={{ width: '100%' }} />);
  mockItemCellRender.mockClear();

  view.rerender(<TestFlex itemStyle={{ width: '100%' }} />);

  expect(mockItemCellRender).not.toHaveBeenCalled();
});

it('re-renders items when itemStyle changes', () => {
  const view = render(<TestFlex itemStyle={{ width: '100%' }} />);
  view.rerender(<TestFlex itemStyle={{ width: '50%' }} />);

  const cells = view.UNSAFE_root.findAllByType(ItemCell);
  expect(cells.map(cell => (cell.props as ItemCellProps).baseStyle)).toEqual([
    { width: '50%' },
    { width: '50%' }
  ]);
});
