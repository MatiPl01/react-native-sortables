import { render, renderHook } from '@testing-library/react-native';
import type { AnimatedRef, SharedValue } from 'react-native-reanimated';

import useSortableScrollOffset from './useSortableScrollOffset';

jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated'),
  useScrollViewOffset: () => ({ value: 0 })
}));

let offset: SharedValue<number>;

function createRef(current: object) {
  return { current } as AnimatedRef;
}

function List({ scrollableRef }: { scrollableRef: AnimatedRef }) {
  offset = useSortableScrollOffset(scrollableRef, true);
  return null;
}

it('reads the horizontal position from the underlying scroll view', () => {
  const view = { scrollLeft: 345.5, scrollTop: 0 };
  const ref = createRef({ getNativeScrollRef: () => view });

  const { result } = renderHook(() => useSortableScrollOffset(ref, false));
  expect(result.current.value).toBe(345.5);
});

it('reads the new position when the parent scrolls while the list is absent', () => {
  const view = { scrollTop: 1100 };
  const ref = createRef(view);
  const { unmount } = render(<List scrollableRef={ref} />);
  expect(offset.value).toBe(1100);
  unmount();
  jest.runAllTicks();

  view.scrollTop = 850;
  render(<List scrollableRef={ref} />);
  expect(offset.value).toBe(850);
});

it('keeps the scroll offset when switching handles remounts the list', () => {
  const ref = createRef({});
  const { rerender } = render(<List key='card' scrollableRef={ref} />);
  offset.value = 1400;

  rerender(<List key='handle' scrollableRef={ref} />);
  expect(offset.value).toBe(1400);

  rerender(<List key='card' scrollableRef={createRef({})} />);
  expect(offset.value).toBe(0);
});

it('forgets the offset if the list is removed and mounted later', () => {
  const ref = createRef({});
  const { unmount } = render(<List scrollableRef={ref} />);
  offset.value = 1400;
  unmount();
  jest.runAllTicks();

  render(<List scrollableRef={ref} />);
  expect(offset.value).toBe(0);
});
