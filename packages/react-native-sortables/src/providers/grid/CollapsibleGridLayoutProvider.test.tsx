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

import Sortable from '../../index';
import type {
  CommonValuesContextType,
  DragContextType,
  MeasurementsContextType,
  SortableGridProps,
  SortStrategyFactory
} from '../../types';
import * as handleMeasurement from '../../utils/handleMeasurement';
import {
  useCommonValuesContext,
  useCustomHandleContext,
  useDragContext,
  useDragLayoutContext,
  useMeasurementsContext
} from '../shared';
import { GRID_STRATEGIES, useGridLayoutContext } from './GridLayoutProvider';
import * as collapseMeasurements from './hooks/useCollapseMeasurements';
import * as expansionScroll from './hooks/useExpansionScroll';
import useAndroidExpansionScroll from './hooks/useExpansionScroll.android';

const KEYS = ['a', 'b', 'c', 'd'];
const EXPANDED = 100;
const COLLAPSED = 40;

let mockIsAndroid = false;
let mockIsFabric = false;
jest.mock('../../constants/platform', () => ({
  ...jest.requireActual<object>('../../constants/platform'),
  get IS_ANDROID() {
    return mockIsAndroid;
  },
  isFabric: () => mockIsFabric,
  isPaper: () => !mockIsFabric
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
let handles: ReturnType<typeof useCustomHandleContext>;
let drag: DragContextType;
let measurements: MeasurementsContextType;
let grid: ReturnType<typeof useGridLayoutContext>;
let adjustment: ReturnType<typeof useDragLayoutContext>;

// The strategy factory runs as a hook inside the provider tree, so it can
// hand the internal shared values and drag handlers over to the test
const useCapturingStrategy: SortStrategyFactory = () => {
  common = useCommonValuesContext();
  handles = useCustomHandleContext();
  drag = useDragContext();
  measurements = useMeasurementsContext();
  adjustment = useDragLayoutContext(common.containerId);
  grid = useGridLayoutContext();
  return GRID_STRATEGIES.insert();
};

const noop = jest.fn();

function mockAndroidFabric() {
  mockIsAndroid = true;
  mockIsFabric = true;
  return jest
    .spyOn(expansionScroll, 'default')
    .mockImplementation(useAndroidExpansionScroll);
}

function mockViewport(height: number, gridStart: number) {
  jest.mocked(measure).mockImplementation(ref => ({
    height,
    pageX: 0,
    pageY:
      (ref as unknown) === scrollableRef
        ? 0
        : gridStart - mockScrollOffset.value,
    width: 300,
    x: 0,
    y: 0
  }));
}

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

type GridProps = Pick<
  SortableGridProps<string>,
  | 'autoAdjustOffsetScrollPadding'
  | 'autoScrollMaxOverscroll'
  | 'collapseAnimationDuration'
  | 'collapseOnPickup'
  | 'collapseSize'
  | 'itemsLayoutTransitionMode'
  | 'sortEnabled'
> & {
  columns?: number;
  customHandle?: boolean;
  keys?: Array<string>;
  scrollable?: boolean;
};

const Grid = ({
  columns = 1,
  customHandle,
  keys = KEYS,
  scrollable,
  ...props
}: GridProps) => (
  <GestureHandlerRootView>
    <Sortable.Grid
      {...props}
      columns={columns}
      customHandle={customHandle}
      data={keys}
      scrollableRef={scrollable ? scrollableRef : undefined}
      strategy={useCapturingStrategy}
      renderItem={() =>
        customHandle ? (
          <Sortable.Handle>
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
  moveTo(18);
  expect(common.activeItemBroughtToFront.value).toBe(true);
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
    mockIsFabric = false;
    jest.restoreAllMocks();
    mockScrollOffset.value = 0;
    jest.mocked(measure).mockReturnValue(null);
  });

  it.each([false, true])(
    'skips collapse hooks in scrollable Grid and Flex without collapseSize (customHandle: %s)',
    customHandle => {
      const expansion = mockAndroidFabric();
      const gridMeasurements = jest.spyOn(collapseMeasurements, 'default');
      const cellMeasurements = jest.spyOn(
        collapseMeasurements,
        'useItemMeasurement'
      );
      const content = <View testID='plain-item' />;
      const item = customHandle ? (
        <Sortable.Handle>{content}</Sortable.Handle>
      ) : (
        content
      );
      const { getAllByTestId } = render(
        <GestureHandlerRootView>
          <Sortable.Grid
            columns={1}
            customHandle={customHandle}
            data={['a']}
            renderItem={() => item}
            scrollableRef={scrollableRef}
          />
          <Sortable.Flex
            customHandle={customHandle}
            scrollableRef={scrollableRef}>
            {item}
          </Sortable.Flex>
        </GestureHandlerRootView>
      );
      expect(getAllByTestId('plain-item')).toHaveLength(2);
      expect(expansion).not.toHaveBeenCalled();
      expect(gridMeasurements).not.toHaveBeenCalled();
      expect(cellMeasurements).not.toHaveBeenCalled();
    }
  );

  it('mounts the adjustment provider only with a collapse size', () => {
    const { rerender } = renderGrid({ collapseSize: undefined });
    expect(adjustment).toBeNull();
    rerender(<Grid collapseSize={COLLAPSED} />);
    expect(adjustment).not.toBeNull();
    rerender(<Grid />);
    expect(adjustment).toBeNull();
  });

  it('keeps item values stable when only scroll padding changes', () => {
    const { rerender } = renderGrid({ scrollable: true });
    const itemValues = common;

    rerender(
      <Grid
        autoAdjustOffsetScrollPadding={[12, 24]}
        collapseSize={COLLAPSED}
        scrollable
      />
    );

    expect(common).toBe(itemValues);
  });

  it('updates resize timing without replacing the item or drag layout context', () => {
    const { rerender } = renderGrid({ collapseAnimationDuration: 700 });
    const itemValues = common;
    const dragLayout = adjustment;

    rerender(<Grid collapseAnimationDuration={0} collapseSize={COLLAPSED} />);
    expect(common).toBe(itemValues);
    expect(adjustment).toBe(dragLayout);
    startDrag('a', 10);
    moveTo(20);
    expect(common.itemCurrentPositions.value.b!.value).toEqual(
      common.itemLayoutPositions.value.b
    );
  });

  it('reuses the settled offsets as the pointer moves', () => {
    renderGrid();
    startDrag('a', 10);
    moveTo(18);
    advance(400);
    const offsets = adjustment!.dragOffsets.value;
    expect(offsets).not.toBeNull();

    moveTo(25);
    expect(adjustment!.dragOffsets.value).toBe(offsets);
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
      expect(second.value?.y).toBe(70);
      expect(second.value).toEqual(common.itemLayoutPositions.value.b);
      act(() => drag.handleDragEnd('a', activation));
      advance(180);
      expect(second.value?.y).toBe(70);
      advance(180);
      expect(second.value?.y).toBe(EXPANDED);
      expect(grid.additionalCrossOffset!.value).toBeNull();
    }
  );

  it.each([
    { scrollable: false },
    { scrollable: true },
    { itemsLayoutTransitionMode: 'reorder' as const, scrollable: true }
  ])(
    'keeps neighboring cards in sync during collapse and expansion (%o)',
    props => {
      renderGrid({ collapseAnimationDuration: 700, ...props });
      const activation = startDrag('a', 10);
      moveTo(20);
      const second = common.itemCurrentPositions.value.b!;
      const check = () => {
        const top = second.value!.y;
        const height = common.itemCurrentPositions.value.c!.value!.y - top;
        expect(height).toBeGreaterThan(COLLAPSED);
        expect(height).toBeLessThan(EXPANDED);
        expect(top).toBeCloseTo((EXPANDED + height) / 2, 0);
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
    }
  );

  it('skips layout animation on removal after expansion in reorder mode', () => {
    const props = {
      collapseSize: COLLAPSED,
      itemsLayoutTransitionMode: 'reorder'
    } as const;
    const { rerender } = renderGrid(props);
    dragAndDrop('a');
    const second = common.itemCurrentPositions.value.b!;
    expect(second.value?.y).toBe(EXPANDED);
    rerender(<Grid {...props} keys={KEYS.slice(1)} />);
    advance(0);
    expect(second.value?.y).toBe(0);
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

  it('keeps the parent drag layout out of a nested grid', () => {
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
    expect(grid.additionalCrossOffset).toBeUndefined();
    expect(grid.isLayoutPending).toBeUndefined();
  });

  it('leaves normal layout changes alone before the first movement', () => {
    renderGrid();
    const progress = startDrag('a', 10);
    measureHeights(90);
    expect(getItemOffsets()).toEqual([0, 90, 180, 270]);
    expect(grid.additionalCrossOffset!.value).toBeNull();
    act(() => drag.handleDragEnd('a', progress));
    advance(500);
    expect(canStartDrag()).toBe(true);
  });

  it('restores a stationary pickup without scrolling the viewport', () => {
    mockScrollOffset.value = 50;
    renderGrid({ collapseOnPickup: true, scrollable: true });
    const activation = startDrag('a', 10);
    advance(400);
    expect(common.activeItemDimensions.value?.height).toBe(COLLAPSED);
    mockViewport(180, 130);
    jest.mocked(scrollTo).mockClear();
    act(() => drag.handleDragEnd('a', activation));
    advance(900);
    expect(scrollTo).not.toHaveBeenCalled();
    expect(getItemOffsets()).toEqual([0, 100, 200, 300]);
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
    expect(grid.additionalCrossOffset!.value).toBeNull();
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
      mockViewport(180, 80);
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
      expect(grid.additionalCrossOffset!.value).toBeNull();
      expect(getItemOffsets()).toEqual([0, 100, 200, 300]);
    }
  );

  it.each([
    { collapseSize: undefined, fabric: true },
    { collapseSize: COLLAPSED, fabric: false }
  ])(
    'keeps live handle updates for size $collapseSize on Fabric: $fabric',
    ({ collapseSize, fabric }) => {
      mockIsFabric = fabric;
      renderGrid({ collapseSize, customHandle: true });
      startDrag('a', 10);
      jest.mocked(measure).mockClear();
      act(() => handles!.onHandleLayout!('b'));
      advance(20);
      expect(measure).not.toHaveBeenCalled();
      act(() => handles!.onHandleLayout!('a'));
      advance(20);
      expect(measure).toHaveBeenCalled();
    }
  );

  it.each([
    { end: 0, length: 40, origin: 0, pickup: false },
    { end: 0, length: 40, origin: 30, pickup: false },
    { end: 0, length: 40, origin: 60, pickup: false },
    { end: 0, length: 40, origin: 30, pickup: true },
    { end: 7, length: 24, origin: 41, pickup: true }
  ])(
    'tracks a handle from $origin to $end with final size $length (pickup: $pickup)',
    ({ end, length, origin, pickup }) => {
      mockIsFabric = true;
      const read = jest
        .spyOn(handleMeasurement, 'measureHandle')
        .mockReturnValue({ length, offset: end });
      const shift = origin - end + (40 - length) / 2;
      jest.mocked(measure).mockImplementation(ref => ({
        height: 40,
        pageX: 0,
        pageY: (ref as unknown) === common.containerRef ? 0 : origin,
        width: 40,
        x: 0,
        y: 0
      }));
      renderGrid({
        collapseOnPickup: pickup,
        customHandle: true
      });
      expect(handles?.onHandleLayout).toBeUndefined();
      const progress = startDrag('a', origin + 10);
      const top = () => common.activeItemPosition.value!.y;
      advance(400);
      expect(read).toHaveBeenCalledTimes(1);
      if (pickup) {
        expect(top()).toBeCloseTo(10 - 20 + shift);
        expect(common.activeItemBroughtToFront.value).toBe(false);
      }
      moveTo(origin + 18);
      const snapped = 18 - 20;
      expect(common.itemLayoutPositions.value.a!.y).toBeCloseTo(shift);
      if (!pickup) {
        advance(80);
        const positions = common.itemCurrentPositions.value;
        const height = positions.c!.value!.y - positions.b!.value!.y;
        const fraction = (EXPANDED - height) / (EXPANDED - COLLAPSED);
        expect(fraction).toBeGreaterThan(0);
        expect(fraction).toBeLessThan(1);
        expect(top()).toBeCloseTo(snapped + shift * fraction);
      }
      advance(400);
      expect(top()).toBeCloseTo(snapped + shift);
      if (!shift) expect(adjustment!.dragOffsets.value).toBeNull();
      act(() => {
        common.snapOffsetY.value = '25%';
      });
      advance(30);
      expect(top()).toBeCloseTo(18 + origin - end - length / 4);
      act(() => {
        common.enableActiveItemSnap.value = false;
      });
      advance(30);
      expect(top()).toBeCloseTo(18 - 10 + origin - end + (40 - length) / 4);
      expect(read).toHaveBeenCalledTimes(1);
      expect(common.indexToKey.value).toEqual(KEYS);
      act(() => drag.handleDragEnd('a', progress));
      advance(800);
      expect(canStartDrag()).toBe(true);
    }
  );

  it.each([
    { collapseSize: EXPANDED, pickupMeasured: true, reads: 0 },
    { collapseSize: COLLAPSED, pickupMeasured: false, reads: 0 },
    { collapseSize: COLLAPSED, pickupMeasured: true, reads: 1 }
  ])(
    'continues without a collapsed handle offset (limit: $collapseSize, pickup measured: $pickupMeasured)',
    ({ collapseSize, pickupMeasured, reads }) => {
      mockIsFabric = true;
      if (pickupMeasured) mockViewport(40, 0);
      const read = jest
        .spyOn(handleMeasurement, 'measureHandle')
        .mockReturnValue(undefined);

      renderGrid({ collapseSize, customHandle: true });
      startDrag('a', 10);
      moveTo(18);
      advance(400);

      expect(read).toHaveBeenCalledTimes(reads);
      expect(grid.isLayoutPending?.()).toBe(false);
      expect(common.activeItemDimensions.value?.height).toBe(collapseSize);
      expect(adjustment!.dragOffsets.value).toBeNull();
    }
  );

  it('uses the collapsed bounds for asymmetric overscroll and restores the layout on drop', async () => {
    const viewport = 120;
    const gridStart = 70;
    const overscroll: [number, number] = [15, 25];
    mockScrollOffset.value = 100;
    mockViewport(viewport, gridStart);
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
    expect(grid.additionalCrossOffset!.value).toBeNull();
    expect(getItemOffsets()).toEqual([0, 100, 200, 300]);
  });

  it('uses the final pointer position across a collapsed reorder boundary', () => {
    renderGrid();
    const progress = startDrag('a', 10);
    moveTo(18);
    advance(400);

    // The third slot starts at 110 and the swap threshold is 5 points later.
    moveTo(114);
    expect(common.indexToKey.value).toEqual(['b', 'a', 'c', 'd']);
    moveTo(116);
    act(() => drag.handleDragEnd('a', progress));
    advance(900);
    expect(common.indexToKey.value).toEqual(['b', 'c', 'a', 'd']);
  });

  it('reorders after cards shrink below the limit between pickup and movement', () => {
    renderGrid({ collapseSize: 80 });
    startDrag('a', 10);
    measureHeights(60);
    moveTo(210);

    expect(common.indexToKey.value).toEqual(['b', 'c', 'd', 'a']);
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
    renderGrid({ collapseSize: 120 });
    dragAndDrop('a');
    dragAndDrop('a');

    measureHeights(COLLAPSED);

    expect(getItemOffsets()).toEqual([0, 40, 80, 120]);
    expect(canStartDrag()).toBe(true);
  });

  it('blocks another pickup during a drop even when the offset is zero', () => {
    renderGrid();
    act(() => {
      common.snapOffsetY.value = 20;
    });
    const activation = startDrag('a', 10);
    moveTo(18);
    advance(400);
    act(() => drag.handleDragEnd('a', activation));
    expect(grid.additionalCrossOffset!.value).toBe(0);

    const fail = jest.fn();
    act(() => {
      drag.handleTouchStart(touchEvent(110), 'b', makeMutable(0), noop, fail);
    });
    expect(fail).toHaveBeenCalledTimes(1);
    advance(900);
    expect(canStartDrag()).toBe(true);
  });

  it('unlocks sorting when the adjustment is turned off with the offset applied', () => {
    const { rerender } = renderGrid();
    const progress = startDrag('c', 210);
    moveTo(250);
    expect(grid.additionalCrossOffset!.value).not.toBeNull();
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

  it('keeps the active card in place if the reverse index lags during a resize', () => {
    renderGrid();
    startDrag('b', 110);
    moveTo(120);
    const before = common.itemLayoutPositions.value.b?.y;
    act(() => {
      common.keyToIndex.value = { a: 1, b: 0, c: 2, d: 3 };
      measurements.handleItemMeasurement('a', {
        height: COLLAPSED,
        width: 300
      });
    });
    advance(100);
    expect(common.itemLayoutPositions.value.b?.y).toBe(before);
  });

  it('positions the cards before scrolling on iOS', () => {
    renderGrid({ scrollable: true });
    expect(adjustment?.containerStyle).toBeUndefined();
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
    expect(common.itemLayoutPositions.value.a!.y).toBe(before + shift);
    expect(scrollTo).not.toHaveBeenCalled();

    advance(0); // first requestAnimationFrame in the React Native preset
    expect(scrollTo).toHaveBeenCalledWith(scrollableRef, 0, shift, false);
    expect(common.itemLayoutPositions.value.a!.y).toBe(before + shift);
  });

  it.each([0, 130, 300, 700])(
    'scrolls once on Android when expanding over %i ms',
    duration => {
      mockAndroidFabric();
      renderGrid({ collapseAnimationDuration: duration, scrollable: true });
      const activation = startDrag('a', 10);
      moveTo(170);
      advance(duration);
      act(() => drag.handleDragEnd('a', activation));

      // The last card should settle 25 points above the bottom of the viewport.
      mockViewport(180, 0);
      jest.mocked(scrollTo).mockClear();
      advance(400 + duration);

      expect(scrollTo).toHaveBeenCalledTimes(1);
      expect(scrollTo).toHaveBeenCalledWith(
        scrollableRef,
        0,
        KEYS.length * EXPANDED + 25 - 180,
        duration > 0
      );
      expect(common.itemCurrentPositions.value.a!.value?.y).toBe(3 * EXPANDED);
      expect(grid.additionalCrossOffset!.value).toBeNull();
    }
  );

  it('keeps the card still as Android scrolls and releases a clamped offset', () => {
    mockAndroidFabric();
    const view = renderGrid({
      autoAdjustOffsetScrollPadding: null,
      scrollable: true
    });
    type GridStyle = {
      value: { flexDirection: string; transform: [{ translateY: number }] };
    };
    const container = view.root.find(node => {
      const style = node.props.jestAnimatedStyle as GridStyle | undefined;
      return (
        typeof node.type === 'string' && style?.value.flexDirection === 'row'
      );
    });
    const style = container.props.jestAnimatedStyle as GridStyle;
    const translation = () => style.value.transform[0].translateY;
    const activation = startDrag('a', 10);
    moveTo(170);
    advance(400);
    const top = common.itemLayoutPositions.value.a!.y;
    act(() => drag.handleDragEnd('a', activation));
    advance(450);

    // Even when the scroll is ahead of the resize, the screen position is fixed.
    act(() => {
      mockScrollOffset.value = 110;
    });
    const current = common.itemCurrentPositions.value.a!.value!.y;
    expect(current).toBeGreaterThan(top);
    expect(current).toBeLessThan(3 * EXPANDED);
    expect(current + translation() - mockScrollOffset.value).toBeCloseTo(top);

    advance(500);
    expect(translation()).toBe(0);
    act(() => {
      mockScrollOffset.value = 80;
    });
    expect(translation()).toBe(0);
  });

  it.each(['before', 'after'])(
    'resets the offset when all cards fit %s release',
    when => {
      renderGrid();
      const progress = startDrag('c', 210);
      moveTo(250);
      expect(getItemOffsets()[0]).toBeGreaterThan(0);

      if (when === 'before') measureHeights(COLLAPSED);
      act(() => drag.handleDragEnd('c', progress));
      if (when === 'after') measureHeights(COLLAPSED);
      advance(900);

      expect(getItemOffsets()).toEqual([0, 40, 80, 120]);
      expect(canStartDrag()).toBe(true);
    }
  );

  it('shrinks the container when an item is removed after drags', () => {
    const { rerender } = renderGrid();
    dragAndDrop('a');
    dragAndDrop('a');

    rerender(<Grid collapseSize={COLLAPSED} keys={KEYS.slice(0, 3)} />);
    advance(0);

    expect(common.containerHeight.value).toBe(3 * EXPANDED);
  });

  it('shrinks the container when a card is removed after a stationary hold', () => {
    const { rerender } = renderGrid();
    const progress = startDrag('d', 310);
    act(() => {
      drag.handleDragEnd('d', progress);
    });

    rerender(<Grid collapseSize={COLLAPSED} keys={KEYS.slice(0, 3)} />);
    advance(50);

    expect(common.containerHeight.value).toBe(3 * EXPANDED);
  });

  it('restores the grid without scrolling to a card removed on release', () => {
    const { rerender } = renderGrid({ scrollable: true });
    const progress = startDrag('d', 310);
    moveTo(318);
    expect(grid.additionalCrossOffset!.value).not.toBeNull();
    act(() => drag.handleDragEnd('d', progress));
    jest.mocked(scrollTo).mockClear();

    rerender(
      <Grid collapseSize={COLLAPSED} keys={KEYS.slice(0, 3)} scrollable />
    );
    advance(900);

    expect(scrollTo).not.toHaveBeenCalled();
    expect(common.containerHeight.value).toBe(3 * EXPANDED);
    expect(grid.additionalCrossOffset!.value).toBeNull();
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
