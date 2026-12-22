import { act, render } from '@testing-library/react-native';
import { type ComponentProps, useEffect } from 'react';
import type * as Reanimated from 'react-native-reanimated';
import { makeMutable } from 'react-native-reanimated';

import type { Vector } from '../../../types';
import { AutoScrollProvider, useAutoScrollContext } from './AutoScrollProvider';

let mockIsAndroid = false;
const mockScrollOffset = makeMutable(0);
const mockScroll = jest.fn((y: number) => {
  mockScrollOffset.value = Math.min(Math.max(y, 0), 1400);
});
const mockCommonValues = {
  activeItemBroughtToFront: makeMutable(true),
  activeItemKey: makeMutable<null | string>(null),
  containerRef: { current: null },
  touchPosition: makeMutable<null | Vector>(null)
};

// A 600px tall scrollable at the top of the screen, filled by a 2000px tall
// sortable. Like a real one, it clamps the offset to its content (0-1400).
jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>(
    'react-native-reanimated'
  );
  return {
    ...actual,
    measure: (ref: unknown) => ({
      height: 600,
      pageY: ref === mockCommonValues.containerRef ? -mockScrollOffset.value : 0
    }),
    scrollTo: (_: unknown, __: number, y: number) => mockScroll(y),
    useScrollViewOffset: () => mockScrollOffset
  };
});

jest.mock('../../../constants/platform', () => ({
  ...jest.requireActual<object>('../../../constants/platform'),
  get IS_ANDROID() {
    return mockIsAndroid;
  },
  isFabric: () => true
}));

jest.mock('../CommonValuesProvider', () => ({
  useCommonValuesContext: () => mockCommonValues
}));

// The jest preset runs frames 1ms apart, use 60fps instead
global.requestAnimationFrame = callback => {
  setTimeout(() => callback(jest.now()), 16);
  return 0;
};

const props = {
  animateScrollTo: false,
  autoScrollActivationOffset: 75,
  autoScrollDirection: 'vertical',
  autoScrollEnabled: true,
  autoScrollExtrapolation: 'extend',
  autoScrollInterval: 0,
  autoScrollMaxOverscroll: 50,
  autoScrollMaxVelocity: 1000,
  scrollableRef: { current: null }
} as unknown as ComponentProps<typeof AutoScrollProvider>;

function Content() {
  const contentBounds = useAutoScrollContext()?.contentBounds;

  useEffect(() => {
    if (contentBounds) {
      contentBounds.value = [
        { x: 0, y: 0 },
        { x: 0, y: 2000 }
      ];
    }
  }, [contentBounds]);

  return null;
}

const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

// The touch position is relative to the sortable
const dragTo = (y: number) => {
  mockCommonValues.touchPosition.value = { x: 0, y };
  return advance(32);
};

async function startDrag(scrollOffset: number) {
  mockScrollOffset.value = scrollOffset;
  mockCommonValues.activeItemKey.value = null;

  render(
    <AutoScrollProvider {...props}>
      <Content />
    </AutoScrollProvider>
  );

  await dragTo(scrollOffset + 300);
  mockCommonValues.activeItemKey.value = 'a';
  await advance(32);
}

describe('AutoScrollProvider', () => {
  beforeEach(() => {
    mockIsAndroid = false;
  });

  it('waits for Android scroll feedback and stops sending commands on release', async () => {
    mockIsAndroid = true;
    await startDrag(0);
    mockScroll.mockClear().mockImplementationOnce(() => undefined);
    await dragTo(600);
    await advance(120);
    expect(mockScroll).toHaveBeenCalledTimes(1);

    mockScrollOffset.value = mockScroll.mock.calls[0]![0];
    await advance(48);
    expect(mockScrollOffset.value).toBeGreaterThan(
      mockScroll.mock.calls[0]![0]
    );

    mockCommonValues.activeItemKey.value = null;
    await advance(16);
    mockScroll.mockClear();
    await advance(500);
    expect(mockScroll).not.toHaveBeenCalled();
  });

  it('scrolls when the speed is below one pixel per frame', async () => {
    await startDrag(0);

    // 5% into the end activation zone (525-600) is 50px/s
    await dragTo(528.75);
    await advance(1000);

    expect(mockScrollOffset.value).toBeCloseTo(50, -1);
  });

  it.each([false, true])(
    'reverses immediately at a clamped end (Android %s)',
    async android => {
      mockIsAndroid = android;
      await startDrag(1400);

      // The scrollable stays at 1400, the target offset goes on to 1450
      await dragTo(2000);
      await advance(500);

      // 20% into the start activation zone (1400-1475) is 200px/s
      await dragTo(1460);
      await advance(68);

      expect(mockScrollOffset.value).toBeLessThan(1400);
    }
  );

  it('does not jump when the item returns to the activation zone', async () => {
    await startDrag(0);

    // The end of the scrollable is 1000px/s
    await dragTo(600);
    await advance(500);
    await dragTo(mockScrollOffset.value + 300);
    await advance(1000);

    const scrollOffset = mockScrollOffset.value;
    await dragTo(scrollOffset + 600);

    // dragTo takes 32ms, which is at most 32px at 1000px/s
    expect(mockScrollOffset.value - scrollOffset).toBeLessThanOrEqual(32);
  });
});
