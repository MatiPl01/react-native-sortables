import { render } from '@testing-library/react-native';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import * as platform from '../constants/platform';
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

it('keeps sizing and alignment on the cell so its content fills it', () => {
  const sizing = { alignSelf: 'flex-end', aspectRatio: 3, height: 80 } as const;
  const view = render(<TestFlex itemStyle={sizing} />);
  const cell = view.UNSAFE_root.findAllByType(ItemCell.default)[0]!;
  expect(cell.props.baseStyle).toMatchObject({ cell: sizing });
  expect(measuredStyle(cell)?.aspectRatio).toBeUndefined();
  expect(measuredStyle(cell)?.alignSelf).toBeUndefined();
});

it('preserves the web wrapper flex defaults when removing itemStyle', () => {
  jest.replaceProperty(platform, 'IS_WEB', true);
  const sizing = { flexGrow: 1, flexShrink: 1, height: 118 };
  const view = render(<TestFlex itemStyle={{ ...sizing, padding: 5 }} />);
  const cell = view.UNSAFE_root.findAllByType(ItemCell.default)[0]!;
  expect(cell.props.baseStyle).toEqual({
    cell: sizing,
    content: { padding: 5 }
  });

  view.rerender(<TestFlex />);
  expect(cell.props.baseStyle).toBeUndefined();
});

it('only re-renders cells when inline style values change', () => {
  const renderCell = jest.spyOn(ItemCell, 'default');
  const view = render(<TestFlex itemStyle={{ padding: 4, width: '100%' }} />);
  renderCell.mockClear();

  view.rerender(<TestFlex itemStyle={{ padding: 4, width: '100%' }} />);
  view.rerender(
    <TestFlex itemStyle={[{ width: '100%' }, false, { padding: 4 }]} />
  );
  expect(renderCell).not.toHaveBeenCalled();

  view.rerender(<TestFlex itemStyle={{ padding: 8, width: '100%' }} />);
  expect(renderCell).toHaveBeenCalledTimes(2);
  renderCell.mockClear();

  view.rerender(<TestFlex itemStyle={{ padding: 8, width: '100%' }} />);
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
