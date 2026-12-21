import { render } from '@testing-library/react-native';
import type { AnimatedRef, SharedValue } from 'react-native-reanimated';

import useSortableScrollOffset from './useSortableScrollOffset';

jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated'),
  useScrollViewOffset: () => ({ value: 0 })
}));

let offset: SharedValue<number>;

function List({ scrollableRef }: { scrollableRef: AnimatedRef }) {
  offset = useSortableScrollOffset(scrollableRef);
  return null;
}

it('keeps the scroll offset when switching handles remounts the list', () => {
  const ref = { current: {} } as AnimatedRef;
  const { rerender } = render(<List key='card' scrollableRef={ref} />);
  offset.value = 1400;

  rerender(<List key='handle' scrollableRef={ref} />);
  expect(offset.value).toBe(1400);

  rerender(<List key='card' scrollableRef={{ current: {} } as AnimatedRef} />);
  expect(offset.value).toBe(0);
});

it('forgets the offset if the list is removed and mounted later', () => {
  const ref = { current: {} } as AnimatedRef;
  const { unmount } = render(<List scrollableRef={ref} />);
  offset.value = 1400;
  unmount();
  jest.runAllTicks();

  render(<List scrollableRef={ref} />);
  expect(offset.value).toBe(0);
});
