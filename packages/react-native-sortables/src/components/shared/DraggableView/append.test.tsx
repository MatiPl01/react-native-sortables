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

it('keeps an appended Android cell above existing inputs until measured', () => {
  const view = render(<Grid data={['a', 'b']} />);
  act(() => {
    common.containerWidth.value = 300;
    common.itemHeights.value = { a: 50, b: 50 };
    jest.advanceTimersByTime(300);
  });

  view.rerender(<Grid data={['a', 'b', 'c']} />);
  const stackingOrder = () =>
    view.UNSAFE_root.findAllByType(ItemCell).map(cell => {
      const { layoutStyleValue } = cell.props as ItemCellProps;
      return layoutStyleValue.value.zIndex;
    });
  expect(stackingOrder().slice(0, 2)).toEqual([0, 1]);
  expect(stackingOrder()[2]).toBeGreaterThan(1);

  act(() => {
    common.itemHeights.value = { a: 50, b: 50, c: 50 };
    jest.advanceTimersByTime(300);
  });
  expect(stackingOrder()).toEqual([0, 1, 2]);
});
