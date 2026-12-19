import { act, render } from '@testing-library/react-native';
import { View } from 'react-native';
import type { GestureTouchEvent } from 'react-native-gesture-handler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  type AnimatedRef,
  makeMutable,
  measure,
  scrollTo
} from 'react-native-reanimated';

import Sortable, { type CustomHandleProps } from '../../index';
import type {
  CommonValuesContextType,
  DragContextType,
  MeasurementsContextType,
  SortStrategyFactory
} from '../../types';
import {
  useAutoOffsetAdjustmentContext,
  useCommonValuesContext,
  useDragContext,
  useMeasurementsContext
} from '../shared';
import { GRID_STRATEGIES } from './GridLayoutProvider';

const KEYS = ['a', 'b', 'c', 'd'];
const EXPANDED = 100;
const COLLAPSED = 40;

let mockIsAndroid = false;
jest.mock('../../constants/platform', () => ({
  ...jest.requireActual<object>('../../constants/platform'),
  get IS_ANDROID() {
    return mockIsAndroid;
  }
}));

const mockScrollOffset = makeMutable(0);
const scrollableRef = { current: null } as unknown as AnimatedRef<View>;

// measure and scrollTo are not available in jest
jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated'),
  __esModule: true,
  measure: jest.fn(() => null),
  scrollTo: jest.fn(),
  useScrollViewOffset: () => mockScrollOffset
}));

let common: CommonValuesContextType;
let drag: DragContextType;
let measurements: MeasurementsContextType;
let adjustment: ReturnType<typeof useAutoOffsetAdjustmentContext>;

// The strategy factory runs as a hook inside the provider tree, so it can
// hand the internal shared values and drag handlers over to the test
const useCapturingStrategy: SortStrategyFactory = () => {
  common = useCommonValuesContext();
  drag = useDragContext();
  measurements = useMeasurementsContext();
  adjustment = useAutoOffsetAdjustmentContext(common.containerId);
  return GRID_STRATEGIES.insert();
};

const noop = jest.fn();

const touchEvent = (absoluteY: number, absoluteX = 10) =>
  ({
    allTouches: [{ absoluteX, absoluteY, id: 0, x: 10, y: 10 }]
  }) as unknown as GestureTouchEvent;

const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

function measureHeights(height: number) {
  act(() => {
    KEYS.forEach(key =>
      measurements.handleItemMeasurement(key, { height, width: 300 })
    );
  });
  advance(0);
}

type GridProps = {
  autoAdjustOffsetScrollPadding?: [number, number] | null | number;
  autoScrollMaxOverscroll?: [number, number] | number;
  collapseAnimationDuration?: number;
  collapseSize?: number;
  columns?: number;
  handle?: CustomHandleProps;
  keys?: Array<string>;
  scrollable?: boolean;
  sortEnabled?: boolean;
};

const Grid = ({
  autoAdjustOffsetScrollPadding,
  autoScrollMaxOverscroll,
  collapseAnimationDuration,
  collapseSize,
  columns = 1,
  handle,
  keys = KEYS,
  scrollable,
  sortEnabled
}: GridProps) => (
  <GestureHandlerRootView>
    <Sortable.Grid
      autoAdjustOffsetScrollPadding={autoAdjustOffsetScrollPadding}
      autoScrollMaxOverscroll={autoScrollMaxOverscroll}
      collapseAnimationDuration={collapseAnimationDuration}
      collapseSize={collapseSize}
      columns={columns}
      customHandle={!!handle}
      data={keys}
      scrollableRef={scrollable ? scrollableRef : undefined}
      sortEnabled={sortEnabled}
      strategy={useCapturingStrategy}
      renderItem={() =>
        handle ? (
          <Sortable.Handle {...handle}>
            <View />
          </Sortable.Handle>
        ) : (
          <View />
        )
      }
    />
  </GestureHandlerRootView>
);

function renderGrid(props?: GridProps) {
  const result = render(<Grid collapseSize={COLLAPSED} {...props} />);
  act(() => {
    common.containerWidth.value = 300;
  });
  measureHeights(EXPANDED);
  advance(200); // absolute layout is enabled after a timeout
  return result;
}

function startDrag(key: string, absoluteY: number) {
  const progress = makeMutable(0);
  act(() => {
    drag.handleTouchStart(touchEvent(absoluteY), key, progress, noop, noop);
  });
  advance(300); // drag activation delay
  return progress;
}

function dragAndDrop(key: string) {
  const progress = startDrag(key, 10);
  act(() => {
    drag.handleDragEnd(key, progress);
  });
  advance(900);
}

function moveTo(absoluteY: number, absoluteX?: number) {
  act(() => {
    drag.handleTouchesMove(touchEvent(absoluteY, absoluteX), noop);
  });
  advance(50); // lets reactions settle
}

const getItemOffsets = () =>
  KEYS.map(key => common.itemLayoutPositions.value[key]?.y);

// Sorting is locked while the offset is applied, so no drag can start then
const canStartDrag = () => {
  startDrag('a', 10);
  return common.activeItemKey.value === 'a';
};

describe('Sortable.Grid collapseSize', () => {
  afterEach(() => {
    mockIsAndroid = false;
    mockScrollOffset.value = 0;
    jest.mocked(measure).mockReturnValue(null);
  });

  it('mounts the adjustment provider only with a collapse size', () => {
    const { rerender } = renderGrid({ collapseSize: undefined });
    expect(adjustment).toBeNull();
    rerender(<Grid collapseSize={COLLAPSED} />);
    expect(adjustment).not.toBeNull();
    rerender(<Grid />);
    expect(adjustment).toBeNull();
  });

  it.each([
    { shift: 0, snap: 18 },
    { shift: 22.5, snap: '37.5%' as const }
  ])(
    'adjusts the layout by the change in snap offset ($snap)',
    ({ shift, snap }) => {
      renderGrid({ collapseSize: COLLAPSED });
      act(() => {
        common.snapOffsetY.value = snap;
      });
      startDrag('a', 10);
      moveTo(20);
      advance(400);
      expect(common.itemLayoutPositions.value.a?.y).toBeCloseTo(shift);
    }
  );

  it('uses the new collapse size between drags without measuring the cards again', () => {
    const { rerender } = renderGrid();
    const checkDrag = (size: number) => {
      rerender(<Grid collapseSize={size} />);
      const progress = startDrag('a', 10);
      moveTo(18);
      advance(400);
      expect(common.activeItemDimensions.value?.height).toBe(size);
      act(() => drag.handleDragEnd('a', progress));
      advance(900);
      expect(getItemOffsets()).toEqual([0, 100, 200, 300]);
    };
    checkDrag(COLLAPSED);
    checkDrag(65);
  });

  it.each([false, true])(
    'skips the resize animation at zero duration (scrollable: %s)',
    scrollable => {
      renderGrid({ collapseAnimationDuration: 0, scrollable });
      const activation = startDrag('a', 10);
      advance(300);
      moveTo(20);
      const second = common.itemCurrentPositions.value.b!;
      expect(adjustment!.grab.progress.value).toBe(1);
      expect(second.value).toEqual(common.itemLayoutPositions.value.b);
      act(() => drag.handleDragEnd('a', activation));
      advance(180);
      expect(adjustment!.grab.progress.value).toBe(1);
      advance(180);
      expect(adjustment!.grab.progress.value).toBe(0);
      expect(second.value?.y).toBe(EXPANDED);
      expect(common.sortLocked.value).toBe(false);
    }
  );

  it('keeps neighboring cards in sync with a longer resize in both directions', () => {
    renderGrid({ collapseAnimationDuration: 700 });
    const activation = startDrag('a', 10);
    moveTo(20);
    const second = common.itemCurrentPositions.value.b!;
    const check = () => {
      const fraction = adjustment!.grab.progress.value;
      expect(fraction).toBeGreaterThan(0);
      expect(fraction).toBeLessThan(1);
      expect(second.value?.y).toBeCloseTo(EXPANDED - 30 * fraction, 0);
    };
    advance(300);
    check();
    advance(400);
    expect(second.value?.y).toBe(70);
    act(() => drag.handleDragEnd('a', activation));
    advance(670);
    check();
    advance(450);
    expect(second.value?.y).toBe(EXPANDED);
  });

  it('still animates reorders after an instant collapse', () => {
    renderGrid({ collapseAnimationDuration: 0 });
    startDrag('a', 10);
    moveTo(20);
    const second = common.itemCurrentPositions.value.b!;
    const start = second.value!.y;
    moveTo(125);
    const end = common.itemLayoutPositions.value.b!.y;
    expect(end).toBeLessThan(start);
    expect(second.value!.y).toBeLessThan(start);
    expect(second.value!.y).toBeGreaterThan(end);
    advance(350);
    expect(second.value?.y).toBe(end);
  });

  it('does not apply the parent offset to a nested grid', () => {
    render(
      <GestureHandlerRootView>
        <Sortable.Grid
          collapseSize={COLLAPSED}
          columns={1}
          data={['parent']}
          renderItem={() => <Grid />}
        />
      </GestureHandlerRootView>
    );
    expect(adjustment).toBeNull();
  });

  it('leaves normal layout changes alone before the first movement', () => {
    renderGrid();
    const progress = startDrag('a', 10);
    measureHeights(90);
    expect(getItemOffsets()).toEqual([0, 90, 180, 270]);
    expect(common.sortLocked.value).toBe(false);
    act(() => drag.handleDragEnd('a', progress));
    advance(500);
    expect(canStartDrag()).toBe(true);
  });

  it('preserves the grab point and order in a plain container', () => {
    renderGrid();
    act(() => {
      common.enableActiveItemSnap.value = false;
    });
    const progress = startDrag('b', 110);
    moveTo(120);
    advance(400);
    // The touch is 10% down the card, so its offset shrinks from 10 to 4.
    expect(common.activeItemPosition.value?.y).toBeCloseTo(120 - 4);
    expect(common.itemLayoutPositions.value.b?.y).toBeCloseTo(110 - 4);
    expect(common.indexToKey.value).toEqual(KEYS);
    act(() => drag.handleDragEnd('b', progress));
    advance(500);
    expect(getItemOffsets()).toEqual([0, 100, 200, 300]);
    expect(common.sortLocked.value).toBe(false);
  });

  it.each([
    { expected: 25, padding: undefined },
    { expected: 32, padding: [12, 32] as [number, number] },
    { expected: 0, padding: null }
  ])(
    'applies scroll padding $padding after expansion',
    ({ expected, padding }) => {
      renderGrid({ autoAdjustOffsetScrollPadding: padding, scrollable: true });
      const progress = startDrag('a', 10);
      moveTo(18);
      advance(400);
      act(() => drag.handleDragEnd('a', progress));

      // The expanded card ends exactly at the viewport edge.
      jest.mocked(measure).mockImplementation(ref => ({
        height: 180,
        pageX: 0,
        pageY: (ref as unknown) === scrollableRef ? 0 : 80,
        width: 300,
        x: 0,
        y: 0
      }));
      jest.mocked(scrollTo).mockClear();
      advance(900);
      if (expected) {
        expect(scrollTo).toHaveBeenCalledWith(scrollableRef, 0, expected, true);
      } else {
        expect(scrollTo).not.toHaveBeenCalled();
      }
    }
  );

  it.each([
    { distance: 0, scroll: -12 },
    { distance: 0, scroll: 0 },
    { distance: 12, scroll: 12 },
    { distance: 30, scroll: 50 }
  ])(
    'resets the layout after scrolling back $distance from $scroll',
    ({ distance, scroll }) => {
      mockScrollOffset.value = scroll;
      renderGrid({ scrollable: true });
      const progress = startDrag('a', 10);
      moveTo(18);
      advance(400);
      expect(common.itemLayoutPositions.value.a?.y).toBeCloseTo(30);
      act(() => drag.handleDragEnd('a', progress));
      jest.mocked(scrollTo).mockClear();
      act(() => {
        common.activeItemDropped.value = true;
      });
      expect(common.itemLayoutPositions.value.a?.y).toBeCloseTo(30 - distance);
      advance(50);
      if (distance === 0) {
        expect(scrollTo).not.toHaveBeenCalled();
      } else {
        expect(scrollTo).toHaveBeenCalledWith(
          scrollableRef,
          0,
          scroll - distance,
          false
        );
      }
      expect(common.sortLocked.value).toBe(false);
      expect(getItemOffsets()).toEqual([0, 100, 200, 300]);
    }
  );

  it.each([
    { alignment: undefined, origin: 5, shift: 0 },
    { alignment: 'start' as const, origin: 5, shift: 0 },
    { alignment: 'center' as const, origin: 30, shift: 30 },
    { alignment: 'end' as const, origin: 60, shift: 60 }
  ])(
    'keeps the handle under the finger during collapse (alignment: $alignment)',
    ({ alignment, origin, shift }) => {
      jest.mocked(measure).mockImplementation(ref => ({
        height: 40,
        pageX: 0,
        pageY: (ref as unknown) === common.containerRef ? 0 : origin,
        width: 40,
        x: 0,
        y: 0
      }));
      renderGrid({
        collapseSize: COLLAPSED,
        handle: { resizeAlignment: alignment }
      });
      const progress = startDrag('a', origin + 10);
      advance(400);
      moveTo(origin + 18);
      const top = () => common.activeItemPosition.value!.y;
      const snapped = 18 - 20;
      expect(common.itemLayoutPositions.value.a!.y).toBeCloseTo(shift);
      advance(80);
      const fraction = adjustment!.grab.progress.value;
      expect(fraction).toBeGreaterThan(0);
      expect(fraction).toBeLessThan(1);
      expect(top()).toBeCloseTo(snapped + shift * fraction);
      advance(400);
      expect(top()).toBeCloseTo(snapped + shift);
      act(() => {
        common.enableActiveItemSnap.value = false;
      });
      advance(30);
      expect(top()).toBeCloseTo(18 - 10 + shift);
      expect(common.indexToKey.value).toEqual(KEYS);
      act(() => drag.handleDragEnd('a', progress));
      advance(800);
      expect(common.sortLocked.value).toBe(false);
    }
  );

  it('uses the collapsed bounds for asymmetric overscroll and restores the layout on drop', async () => {
    const viewport = 120;
    const gridStart = 70;
    const overscroll: [number, number] = [15, 25];
    mockScrollOffset.value = 100;
    jest.mocked(measure).mockImplementation(ref => ({
      height: viewport,
      pageX: 0,
      pageY:
        (ref as unknown) === scrollableRef
          ? 0
          : gridStart - mockScrollOffset.value,
      width: 300,
      x: 0,
      y: 0
    }));
    renderGrid({
      autoScrollMaxOverscroll: overscroll,
      collapseSize: COLLAPSED,
      scrollable: true
    });
    expect(adjustment).not.toBeNull();
    const progress = startDrag('a', 10);
    moveTo(170);
    await act(() => jest.advanceTimersByTimeAsync(800));
    const start = gridStart + (EXPANDED - COLLAPSED) / 2;
    const end = start + KEYS.length * COLLAPSED;
    expect(scrollTo).toHaveBeenLastCalledWith(
      scrollableRef,
      0,
      end - viewport + overscroll[1],
      false
    );
    moveTo(0);
    await act(() => jest.advanceTimersByTimeAsync(800));
    expect(scrollTo).toHaveBeenLastCalledWith(
      scrollableRef,
      0,
      start - overscroll[0],
      false
    );
    act(() => drag.handleDragEnd('a', progress));
    advance(900);
    expect(common.sortLocked.value).toBe(false);
    expect(getItemOffsets()).toEqual([0, 100, 200, 300]);
  });

  it('reorders when no item changes size during the drag', () => {
    renderGrid({ collapseSize: 120 });
    startDrag('a', 10);
    moveTo(260);

    expect(common.indexToKey.value).toEqual(['b', 'c', 'a', 'd']);
  });

  it.each([
    ['without', false],
    ['with', true]
  ])(
    'keeps sorting enabled when items are resized with no drag in progress (%s scrollableRef)',
    (_, scrollable) => {
      renderGrid({ scrollable });
      const progress = startDrag('c', 210);
      moveTo(250);
      act(() => {
        drag.handleDragEnd('c', progress);
      });
      advance(900);

      measureHeights(COLLAPSED);

      expect(getItemOffsets()).toEqual([0, 40, 80, 120]);
      expect(canStartDrag()).toBe(true);
    }
  );

  it('keeps sorting enabled when items are resized after drags with no size change', () => {
    renderGrid();
    dragAndDrop('a');
    dragAndDrop('a');

    measureHeights(COLLAPSED);

    expect(getItemOffsets()).toEqual([0, 40, 80, 120]);
    expect(canStartDrag()).toBe(true);
  });

  it('unlocks sorting when the adjustment is turned off with the offset applied', () => {
    const { rerender } = renderGrid();
    const progress = startDrag('c', 210);
    moveTo(250);
    expect(common.sortLocked.value).toBe(true);
    act(() => {
      drag.handleDragEnd('c', progress);
    });

    rerender(<Grid />);
    advance(200);
    measureHeights(COLLAPSED);

    expect(canStartDrag()).toBe(true);
  });

  describe('when sortEnabled changes', () => {
    it('keeps sorting enabled when it is enabled after mount', () => {
      const { rerender } = renderGrid({ sortEnabled: false });
      rerender(<Grid collapseSize={COLLAPSED} sortEnabled />);
      advance(0);

      dragAndDrop('a');

      expect(canStartDrag()).toBe(true);
    });

    it('keeps sorting enabled when it is disabled only during the drag', () => {
      const { rerender } = renderGrid();
      const progress = startDrag('c', 210);
      rerender(<Grid collapseSize={COLLAPSED} sortEnabled={false} />); // disabled on drag start
      advance(0);
      moveTo(250);
      act(() => {
        drag.handleDragEnd('c', progress);
      });
      rerender(<Grid collapseSize={COLLAPSED} sortEnabled />); // and enabled again on drag end
      advance(0);
      advance(900);

      expect(canStartDrag()).toBe(true);
    });

    it('keeps sorting disabled when it is disabled during the drag', () => {
      const { rerender } = renderGrid();
      const progress = startDrag('c', 210);
      moveTo(250);
      rerender(<Grid collapseSize={COLLAPSED} sortEnabled={false} />);
      advance(0);
      act(() => {
        drag.handleDragEnd('c', progress);
      });
      advance(900);

      expect(canStartDrag()).toBe(false);
    });
  });

  it.each([
    { offset: 30, snap: true, snapOffset: '50%' as const },
    { offset: 24, snap: true, snapOffset: '40%' as const },
    { offset: 0, snap: true, snapOffset: 20 },
    { offset: 6, snap: false, snapOffset: '50%' as const }
  ])(
    'keeps the first item under the grab point across resizes (snap: $snap, offset: $snapOffset)',
    ({ offset, snap, snapOffset }) => {
      renderGrid({ scrollable: true });
      act(() => {
        common.enableActiveItemSnap.value = snap;
        common.snapOffsetY.value = snapOffset;
      });
      const progress = startDrag('a', 10);
      advance(400);
      moveTo(18);
      for (let frame = 0; frame < 3; frame++) {
        advance(100);
        expect(common.indexToKey.value).toEqual(KEYS);
      }
      expect(common.itemLayoutPositions.value.a!.y).toBeCloseTo(offset);

      act(() => {
        drag.handleDragEnd('a', progress);
      });
      jest.mocked(scrollTo).mockClear();
      expect(common.itemLayoutPositions.value.a!.y).toBeCloseTo(offset);
      advance(0);
      expect(scrollTo).not.toHaveBeenCalled();
    }
  );

  it.each(['ios', 'android'])(
    'aligns the scroll with the first shifted frame on %s',
    platform => {
      mockIsAndroid = platform === 'android';
      renderGrid({ scrollable: true });
      const progress = startDrag('a', 10);
      moveTo(170);
      expect(common.indexToKey.value).toEqual(['b', 'c', 'd', 'a']);

      act(() => {
        drag.handleDragEnd('a', progress);
      });
      const before = common.itemLayoutPositions.value.a!.y;
      act(() => {
        common.activeItemDropped.value = true;
      });
      const shift = 3 * EXPANDED - before;
      if (mockIsAndroid) {
        expect(scrollTo).toHaveBeenCalledWith(scrollableRef, 0, shift, false);
        expect(common.itemLayoutPositions.value.a!.y).toBe(before);
      }

      advance(0); // first requestAnimationFrame in the React Native preset
      expect(scrollTo).toHaveBeenCalledWith(scrollableRef, 0, shift, false);
      expect(common.itemLayoutPositions.value.a!.y).toBe(before + shift);
    }
  );

  it('releases the offset after a quick drop even when all cards now fit', () => {
    renderGrid();
    const progress = startDrag('c', 210);
    moveTo(250);
    expect(getItemOffsets()[0]).toBeGreaterThan(0);
    act(() => drag.handleDragEnd('c', progress));
    measureHeights(COLLAPSED);
    advance(900);
    expect(getItemOffsets()).toEqual([0, 40, 80, 120]);
    expect(canStartDrag()).toBe(true);
  });

  it('shrinks the container when an item is removed after drags', () => {
    const { rerender } = renderGrid();
    dragAndDrop('a');
    dragAndDrop('a');

    rerender(<Grid collapseSize={COLLAPSED} keys={KEYS.slice(0, 3)} />);
    advance(0);

    expect(common.containerHeight.value).toBe(3 * EXPANDED);
  });

  it('shrinks the container when an item is removed right after the release', () => {
    const { rerender } = renderGrid();
    const progress = startDrag('d', 310);
    act(() => {
      drag.handleDragEnd('d', progress);
    });

    rerender(<Grid collapseSize={COLLAPSED} keys={KEYS.slice(0, 3)} />);
    advance(50);

    expect(common.containerHeight.value).toBe(3 * EXPANDED);
  });

  it('shrinks the container when a reorder during the drag makes the grid shorter', () => {
    render(<Grid collapseSize={120} columns={2} keys={['a', 'b', 'c']} />);
    act(() => {
      common.containerWidth.value = 300;
      for (const [key, height] of Object.entries({ a: 100, b: 100, c: 20 })) {
        measurements.handleItemMeasurement(key, { height, width: 150 });
      }
    });
    advance(200);

    startDrag('c', 110);
    moveTo(50, 225); // c takes the place of b, which moves to the second row
    expect(common.indexToKey.value).toEqual(['a', 'c', 'b']);
    expect(common.containerHeight.value).toBe(200);

    moveTo(110, 10);
    expect(common.indexToKey.value).toEqual(['a', 'b', 'c']);
    expect(common.containerHeight.value).toBe(120);
  });
});
