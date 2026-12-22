import { act, render } from '@testing-library/react-native';
import { TextInput } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import Sortable, { useCommonValuesContext } from '../../../index';
import ItemCell, { type ItemCellProps } from './ItemCell';

jest.mock('../../../constants/platform', () => ({
  ...jest.requireActual<object>('../../../constants/platform'),
  IS_ANDROID: true,
  isFabric: () => true
}));

let common: ReturnType<typeof useCommonValuesContext>;

function EditableRow() {
  common = useCommonValuesContext();
  return <TextInput />;
}

function Grid({ data }: { data: Array<string> }) {
  return (
    <GestureHandlerRootView>
      <Sortable.Grid
        columns={1}
        data={data}
        renderItem={() => <EditableRow />}
      />
    </GestureHandlerRootView>
  );
}

function renderGrid(data: Array<string>) {
  const view = render(<Grid data={data} />);
  act(() => {
    common.containerWidth.value = 300;
    common.itemHeights.value = Object.fromEntries(data.map(key => [key, 50]));
    jest.advanceTimersByTime(500);
  });

  const layouts = () =>
    view.UNSAFE_root.findAllByType(ItemCell).map(cell => {
      const { layoutStyleValue } = cell.props as ItemCellProps;
      return layoutStyleValue;
    });

  return { layouts, rerender: view.rerender };
}

it('keeps an appended Android cell above existing inputs until measured', () => {
  const { layouts, rerender } = renderGrid(['a', 'b']);
  const stackingOrder = () => layouts().map(layout => layout.value.zIndex);

  rerender(<Grid data={['a', 'b', 'c']} />);
  expect(stackingOrder().slice(0, 2)).toEqual([0, 1]);
  expect(stackingOrder()[2]).toBeGreaterThan(1);

  act(() => {
    common.itemHeights.value = { a: 50, b: 50, c: 50 };
    jest.advanceTimersByTime(300);
  });
  expect(stackingOrder()).toEqual([0, 1, 2]);
});

it('preserves the layout style of an unchanged cell during reorder', () => {
  const { layouts } = renderGrid(['a', 'b', 'c']);
  const [first, , last] = layouts();
  const before = last!.value;
  expect(before.zIndex).toBe(2);

  act(() => {
    common.indexToKey.value = ['b', 'a', 'c'];
    jest.advanceTimersByTime(500);
  });

  expect(first!.value.zIndex).toBe(1);
  expect(last!.value).toBe(before);
});
