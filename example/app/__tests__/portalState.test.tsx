import { act, fireEvent, render } from '@testing-library/react-native';
import type * as ReactNative from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';
import Sortable from 'react-native-sortables';

import InputFocusExample from '@/examples/SortableGrid/tests/InputFocusExample';
import { ZeegoFlexExample, ZeegoGridExample } from '@/examples/ZeegoExample';

import ActiveItemPortal from '../../../packages/react-native-sortables/src/components/shared/DraggableView/ActiveItemPortal';

jest.mock('@/components', () => {
  const { Text, View } = jest.requireActual<typeof ReactNative>('react-native');
  return {
    FlexCell: Text,
    GridCard: Text,
    Screen: View,
    ScrollScreen: View,
    Section: View
  };
});

jest.mock('zeego/context-menu', () => {
  const { Text, View } = jest.requireActual<typeof ReactNative>('react-native');
  return {
    Content: View,
    Item: View,
    ItemTitle: Text,
    Root: View,
    Trigger: View
  };
});

jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated'),
  __esModule: true,
  measure: jest.fn()
}));

function renderWithPortal(Example: React.ComponentType) {
  const view = render(
    <GestureHandlerRootView>
      <Sortable.PortalProvider>
        <Example />
      </Sortable.PortalProvider>
    </GestureHandlerRootView>
  );

  const setProgress = async (...values: Array<number>) => {
    const progress = view.UNSAFE_root.findAllByType(ActiveItemPortal)[0]!.props
      .activationAnimationProgress as SharedValue<number>;
    for (const value of values) {
      act(() => {
        progress.value = value;
        jest.runAllTimers();
      });
    }
    await act(() => jest.runAllTimersAsync());
  };

  return {
    ...view,
    drop: () => setProgress(0),
    lift: () => setProgress(0.01, 1)
  };
}

it.each([ZeegoGridExample, ZeegoFlexExample])(
  'keeps the star through pickup and drop in %p',
  async Example => {
    const { drop, getAllByText, getByText, lift } = renderWithPortal(Example);
    fireEvent(getByText('Star Apple'), 'select');
    await lift();
    expect(
      getAllByText('★ Apple', { includeHiddenElements: true })
    ).toHaveLength(2);
    await drop();
    expect(getByText('★ Apple')).toBeTruthy();
  }
);

it('shows portal edits in the original input on drop and on the next pickup', async () => {
  const {
    drop,
    getAllByDisplayValue,
    getByDisplayValue,
    getByPlaceholderText,
    lift
  } = renderWithPortal(InputFocusExample);
  const input = getByPlaceholderText('Enter value for Exercise 1');
  fireEvent.changeText(input, '2748');
  await lift();
  const copies = getAllByDisplayValue('2748', { includeHiddenElements: true });
  expect(copies).toHaveLength(2);
  const portal = copies.find(copy => copy !== input)!;
  fireEvent.changeText(portal, '42');
  expect(portal.props.value).toBe('42');
  expect(input.props.value).toBe('2748');
  await drop();
  expect(getByDisplayValue('42')).toBe(input);
  await lift();
  expect(
    getAllByDisplayValue('42', { includeHiddenElements: true })
  ).toHaveLength(2);
});
