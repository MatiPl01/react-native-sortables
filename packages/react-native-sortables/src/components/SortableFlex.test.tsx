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

function measuredView(cell: ReturnType<typeof render>['UNSAFE_root']) {
  return cell.find(
    node => typeof node.type === 'string' && !!node.props.onLayout
  );
}

it('measures each styled wrapper once, including its padding and border', () => {
  const itemStyle = { borderWidth: 2, padding: 5, width: '100%' as const };
  const view = render(<TestFlex itemStyle={itemStyle} />);
  const cells = view.UNSAFE_root.findAllByType(ItemCell.default);
  expect(cells).toHaveLength(2);
  for (const cell of cells) {
    expect(StyleSheet.flatten(measuredView(cell).props.style)).toMatchObject(
      itemStyle
    );
  }
});

it.each([
  { target: 'inner view', web: false },
  { target: 'wrapper', web: true }
])('measures the $target without an item style', ({ web }) => {
  jest.replaceProperty(platform, 'IS_WEB', web);
  const view = render(<TestFlex />);
  const cell = view.UNSAFE_root.findAllByType(ItemCell.default)[0]!;
  const initial = measuredView(cell);

  view.rerender(<TestFlex itemStyle={{ width: '100%' }} />);
  const styled = measuredView(cell);
  expect(StyleSheet.flatten(styled.props.style)).toMatchObject({
    width: '100%'
  });
  expect(styled === initial).toBe(web);

  view.rerender(<TestFlex />);
  expect(measuredView(cell)).toBe(styled);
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

it('updates the cells when the style changes or is removed', () => {
  const view = render(<TestFlex itemStyle={{ height: undefined }} />);
  for (const itemStyle of [
    { width: '100%' },
    { width: '50%' },
    undefined
  ] as const) {
    view.rerender(<TestFlex itemStyle={itemStyle} />);
    const cells = view.UNSAFE_root.findAllByType(ItemCell.default);
    expect(cells).toHaveLength(2);
    for (const cell of cells) {
      expect(cell.props.baseStyle).toEqual(itemStyle ?? {});
    }
  }
});
