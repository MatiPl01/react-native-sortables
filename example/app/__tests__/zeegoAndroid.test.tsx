import { act, fireEvent, render } from '@testing-library/react-native';
import type * as ReactNative from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { ZeegoGridExample } from '@/examples/ZeegoExample';

jest.mock('@/constants/platform', () => ({ IS_ANDROID: true, IS_IOS: false }));

jest.mock('@/components', () => {
  const { Text, View } = jest.requireActual<typeof ReactNative>('react-native');
  return { GridCard: Text, ScrollScreen: View, Section: View };
});

jest.mock('zeego/context-menu', () => {
  const { View } = jest.requireActual<typeof ReactNative>('react-native');
  return {
    Content: View,
    Item: View,
    ItemTitle: View,
    Root: View,
    Trigger: View
  };
});

it('cancels the touched Android menu even if the drag wins before onOpenChange', async () => {
  const { getByText } = render(
    <GestureHandlerRootView>
      <ZeegoGridExample />
    </GestureHandlerRootView>
  );
  const apple = getByText('☆ Apple');
  const mango = getByText('☆ Mango');

  fireEvent(apple, 'touchStart');
  expect(getByText('☆ Apple')).toBe(apple);

  // The pending native long press belongs to the original menu instance.
  fireEvent(apple, 'dragStart');
  await act(() => jest.runAllTimersAsync());
  expect(getByText('onDragStart 1 · onDragEnd 0')).toBeTruthy();
  expect(getByText('☆ Apple')).not.toBe(apple);
  expect(getByText('☆ Mango')).toBe(mango);
});
