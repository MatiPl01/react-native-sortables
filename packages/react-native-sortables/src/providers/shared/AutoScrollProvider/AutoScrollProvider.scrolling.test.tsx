import { act, render } from '@testing-library/react-native';
import { type ComponentProps, useEffect } from 'react';
import type * as Reanimated from 'react-native-reanimated';
import { makeMutable } from 'react-native-reanimated';

import type { Vector } from '../../../types';
import { AutoScrollProvider, useAutoScrollContext } from './AutoScrollProvider';

let mockIsAndroid = false;
let frameDuration = 16;
const mockScrollOffset = makeMutable(0);
const mockScroll = jest.fn((y: number, _animated: boolean) => {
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
    scrollTo: (_: unknown, __: number, y: number, animated: boolean) =>
      mockScroll(y, animated),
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

// Control the time between frames independently of the Jest preset.
global.requestAnimationFrame = callback => {
  setTimeout(() => callback(jest.now()), frameDuration);
  return 0;
};

const props = {
  autoScrollActivationOffset: 75,
  autoScrollDirection: 'vertical',
  autoScrollEnabled: true,
  autoScrollExtrapolation: 'extend',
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

async function startDrag(
  scrollOffset: number,
  settings?: Partial<ComponentProps<typeof AutoScrollProvider>>
) {
  mockScrollOffset.value = scrollOffset;
  mockCommonValues.activeItemKey.value = null;

  render(
    <AutoScrollProvider {...props} {...settings}>
      <Content />
    </AutoScrollProvider>
  );

  await dragTo(mockScrollOffset.value + 300);
  mockCommonValues.activeItemKey.value = 'a';
  await advance(32);
}

describe('AutoScrollProvider', () => {
  beforeEach(() => {
    mockIsAndroid = false;
    frameDuration = 16;
  });

  it('starts auto scroll from the current position when mounted after a scroll', async () => {
    const scrollTop = 1125;
    const scrollableRef = {
      current: { scrollTop }
    } as typeof props.scrollableRef;

    await startDrag(0, { scrollableRef });
    await dragTo(scrollTop + 600);

    expect(mockScroll).toHaveBeenNthCalledWith(
      1,
      scrollTop + frameDuration,
      false
    );
  });

  it.each([8, 16, 32])(
    'scrolls at the same speed with %i ms frames on Android',
    async ms => {
      mockIsAndroid = true;
      frameDuration = ms;
      await startDrag(0);
      await dragTo(600);
      const start = mockScrollOffset.value;
      mockScroll.mockClear();

      // At 1000 px/s the scroll offset should increase by 64 px in 64 ms.
      await advance(64);
      expect(mockScroll).toHaveBeenCalledTimes(64 / ms);
      expect(mockScroll).toHaveBeenLastCalledWith(start + 64, false);
    }
  );

  it('uses the velocity of each edge when reversing before Android reports the scroll', async () => {
    mockIsAndroid = true;
    await startDrag(700, { autoScrollMaxVelocity: [250, 1000] });
    mockScroll.mockClear().mockImplementationOnce(() => undefined);

    // Halfway into the bottom zone, then half a zone past the top.
    await dragTo(700 + 562.5);
    expect(mockScroll).toHaveBeenCalledTimes(1);
    expect(mockScroll).toHaveBeenCalledWith(708, false);

    await dragTo(700 - 37.5);
    expect(mockScroll).toHaveBeenNthCalledWith(2, 694, false);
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
