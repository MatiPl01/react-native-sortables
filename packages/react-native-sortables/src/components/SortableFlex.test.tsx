import { render } from '@testing-library/react-native';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import Sortable from '../index';
import * as ItemCell from './shared/DraggableView/ItemCell';

afterEach(() => {
  jest.restoreAllMocks();
});

function TestFlex({ itemStyle }: { itemStyle?: StyleProp<ViewStyle> }) {
  return (
    <GestureHandlerRootView>
      <Sortable.Flex flexDirection='column' itemStyle={itemStyle} width='fill'>
        <View key='first' />
        <View key='second' />
      </Sortable.Flex>
    </GestureHandlerRootView>
  );
}

type Node = ReturnType<typeof render>['UNSAFE_root'];

function measuredView(cell: Node) {
  return cell.find(
    node => typeof node.type === 'string' && !!node.props.onLayout
  );
}

function measuredStyle(cell: Node) {
  return StyleSheet.flatten(
    measuredView(cell).props.style as StyleProp<ViewStyle>
  );
}

it('keeps measuring the same view as the item style changes', () => {
  const view = render(<TestFlex />);
  const cells = view.UNSAFE_root.findAllByType(ItemCell.default);
  expect(cells).toHaveLength(2);
  const measured = cells.map(measuredView);
  const content = { borderWidth: 2, opacity: 0.6, padding: 5 };
  view.rerender(<TestFlex itemStyle={[content, { width: '100%' }]} />);

  cells.forEach((cell, index) => {
    expect(measuredView(cell)).toBe(measured[index]);
    const style = measuredStyle(cell);
    expect(style).toMatchObject(content);
    expect(style.width).toBeUndefined();
    expect(cell.props.baseStyle).toMatchObject({ cell: { width: '100%' } });
  });

  view.rerender(<TestFlex />);
  cells.forEach((cell, index) => {
    expect(measuredView(cell)).toBe(measured[index]);
    expect(measuredStyle(cell)?.padding).toBeUndefined();
  });
});

it('skips re-rendering cells for equivalent inline styles and arrays', () => {
  const renderCell = jest.spyOn(ItemCell, 'default');
  const view = render(<TestFlex itemStyle={{ width: '100%' }} />);
  expect(renderCell).toHaveBeenCalled();
  renderCell.mockClear();

  view.rerender(<TestFlex itemStyle={{ width: '100%' }} />);
  view.rerender(<TestFlex itemStyle={[false, { width: '100%' }]} />);
  expect(renderCell).not.toHaveBeenCalled();
});

it('updates the width when replacing an unset style property', () => {
  const view = render(<TestFlex itemStyle={{ height: undefined }} />);
  view.rerender(<TestFlex itemStyle={{ width: '100%' }} />);
  const cells = view.UNSAFE_root.findAllByType(ItemCell.default);
  expect(cells).toHaveLength(2);
  for (const cell of cells) {
    expect(cell.props.baseStyle).toMatchObject({ cell: { width: '100%' } });
  }
});
