import { act, render } from '@testing-library/react-native';
import { Profiler } from 'react';
import { View, type ViewStyle } from 'react-native';
import type { GestureTouchEvent } from 'react-native-gesture-handler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { makeMutable } from 'react-native-reanimated';

import Sortable from '../../index';
import * as animatedTimeout from '../../integrations/reanimated/utils/animatedTimeout';
import type {
  CommonValuesContextType,
  DragContextType,
  MeasurementsContextType,
  SortableGridProps,
  SortStrategyFactory
} from '../../types';
import { FLEX_STRATEGIES } from '../flex/FlexLayoutProvider';
import { GRID_STRATEGIES } from '../grid/GridLayoutProvider';
import * as gridLayout from '../grid/GridLayoutProvider/utils/layout';
import * as collapseMeasurements from '../grid/hooks/useCollapseMeasurements';
import { useCommonValuesContext } from './CommonValuesProvider';
import { useDragContext } from './DragProvider';
import { useMeasurementsContext } from './MeasurementsProvider';

const KEYS = ['a', 'b', 'c'];
const noop = jest.fn();

let common: CommonValuesContextType;
let drag: DragContextType;
let measurements: MeasurementsContextType;

let mockIsWeb = false;
let mockIsFabric = true;

jest.mock('../../constants/platform', () => ({
  ...jest.requireActual<object>('../../constants/platform'),
  get IS_WEB() {
    return mockIsWeb;
  },
  isFabric: () => mockIsFabric
}));

afterEach(() => {
  jest.restoreAllMocks();
  mockIsWeb = false;
  mockIsFabric = true;
});

// The strategy factory runs as a hook inside the provider tree, so it can
// hand the internal shared values and drag handlers over to the test
const useCapturingStrategy: SortStrategyFactory = () => {
  common = useCommonValuesContext();
  drag = useDragContext();
  measurements = useMeasurementsContext();
  return GRID_STRATEGIES.insert();
};

const touchEvent = {
  allTouches: [{ absoluteX: 10, absoluteY: 10, id: 0, x: 10, y: 10 }]
} as unknown as GestureTouchEvent;

const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

type GridProps = Pick<
  SortableGridProps<string>,
  | 'collapseAnimationDuration'
  | 'collapseOnPickup'
  | 'collapseSize'
  | 'dragActivationDistance'
  | 'dropAnimationDuration'
  | 'enableActiveItemSnap'
  | 'onActiveItemDropped'
  | 'onDragEnd'
  | 'onDragMove'
  | 'onDragStart'
  | 'onOrderChange'
  | 'overDrag'
> & { horizontal?: boolean };

function Grid({ horizontal, ...props }: GridProps) {
  return (
    <GestureHandlerRootView>
      <Sortable.Grid
        {...(horizontal ? { rowHeight: 100, rows: 1 } : { columns: 3 })}
        data={KEYS}
        renderItem={({ item }) => <View testID={item} />}
        strategy={useCapturingStrategy}
        {...props}
      />
    </GestureHandlerRootView>
  );
}

function measureGrid() {
  act(() => {
    measurements.handleContainerMeasurement(300, 100);
    KEYS.forEach(key =>
      measurements.handleItemMeasurement(key, { height: 100, width: 100 })
    );
  });
}

function renderGrid(props: GridProps = {}, onRender?: () => void) {
  const grid = <Grid {...props} />;
  const view = render(
    onRender ? (
      <Profiler id='grid' onRender={onRender}>
        {grid}
      </Profiler>
    ) : (
      grid
    )
  );
  measureGrid();
  advance(200); // absolute layout is enabled after a timeout
  return view;
}

function itemCell(grid: ReturnType<typeof renderGrid>, key: string) {
  let view = grid.getByTestId(key).parent;
  while (view) {
    const style = view.props.jestAnimatedStyle as
      | undefined
      | { value: ViewStyle };
    if (style?.value.position) return { style: style.value, view };
    view = view.parent;
  }
  throw new Error(`Missing item cell for ${key}`);
}

function itemStyle(grid: ReturnType<typeof renderGrid>, key: string) {
  const { style } = itemCell(grid, key);
  return common.controlledItemDimensions.width
    ? { height: style.height }
    : { width: style.width };
}

function moveTo(x: number, sortable = { common, drag }) {
  const event = {
    allTouches: [{ ...touchEvent.allTouches[0], absoluteX: x, x }]
  } as unknown as GestureTouchEvent;
  act(() => {
    sortable.drag.handleTouchesMove(event, noop);
  });
}

function activate(key: string, sortable = { common, drag }) {
  const progress = makeMutable(0);
  act(() => {
    sortable.drag.handleTouchStart(touchEvent, key, progress, noop, noop);
  });
  for (let i = 0; i < 500 && sortable.common.activeItemKey.value !== key; i++) {
    advance(1);
  }
  return progress;
}

describe('DragProvider', () => {
  it('lets a web press start while the list is still measuring', () => {
    mockIsWeb = true;
    render(<Grid />);
    const progress = makeMutable(0);
    act(() => drag.handleTouchStart(touchEvent, 'a', progress, noop, noop));
    measureGrid();
    advance(300);
    expect(common.activeItemKey.value).toBe('a');
  });

  it('cancels a web press released before measurement finishes', () => {
    mockIsWeb = true;
    render(<Grid />);
    const progress = makeMutable(0);
    act(() => drag.handleTouchStart(touchEvent, 'a', progress, noop, noop));
    act(() => drag.handleDragEnd('a', progress));
    measureGrid();
    advance(300);
    expect(common.activeItemKey.value).toBeNull();
  });

  it.each([
    { ratio: 0.4, snap: true },
    { ratio: 0.1, snap: false }
  ])(
    'collapses only after movement and keeps the sort target stable (snap: $snap)',
    ({ ratio, snap }) => {
      const grid = renderGrid({
        collapseSize: 40,
        enableActiveItemSnap: snap
      });
      act(() => {
        common.snapOffsetY.value = '40%';
      });
      activate('a');
      advance(400);
      expect(itemStyle(grid, 'a')).toEqual({ height: 'auto' });
      moveTo(20);
      advance(120);
      const target = 10 - 40 * ratio + 20;
      const height = Number(itemStyle(grid, 'a')?.height);
      expect(height).toBeGreaterThan(40);
      expect(height).toBeLessThan(100);
      expect(common.activeItemPosition.value?.y).toBeCloseTo(
        10 - height * ratio
      );
      expect(common.itemCurrentPositions.value.a?.value).toEqual(
        common.activeItemPosition.value
      );
      const origin = drag.triggerOriginPosition.value;
      expect(origin?.y).toBeCloseTo(target);
      expect(common.activeItemDimensions.value?.height).toBe(40);
      expect(common.itemLayoutPositions.value.a?.y).toBeCloseTo(60 * ratio);
      advance(400);
      expect(common.activeItemPosition.value?.y).toBeCloseTo(10 - 40 * ratio);
      expect(drag.triggerOriginPosition.value).toBe(origin);
    }
  );

  it('applies the cap immediately at zero duration and restores automatic sizing', () => {
    const grid = renderGrid({ collapseAnimationDuration: 0, collapseSize: 60 });
    const activation = activate('a');
    advance(400);
    expect(itemStyle(grid, 'a')).toEqual({ height: 'auto' });
    moveTo(20);
    advance(1);
    expect(itemStyle(grid, 'a')).toEqual({ height: 60 });
    act(() => drag.handleDragEnd('a', activation));
    advance(320);
    expect(itemStyle(grid, 'a')).toEqual({ height: 'auto' });
  });

  it.each([0, 300, 700])(
    'updates item positions without recalculating the grid each frame at %i ms',
    duration => {
      const layout = jest.spyOn(gridLayout, 'calculateLayout');
      const metrics = jest.spyOn(gridLayout, 'calculateGridMetrics');
      const commits = jest.fn();
      const sort = jest.fn();
      const useInsert = GRID_STRATEGIES.insert;
      jest
        .spyOn(GRID_STRATEGIES, 'insert')
        .mockImplementation(function useTrackedInsert() {
          return sort.mockImplementation(useInsert());
        });
      const grid = renderGrid(
        {
          collapseAnimationDuration: duration,
          collapseSize: 60,
          horizontal: true
        },
        commits
      );
      const activation = activate('a');
      advance(400);
      const position = common.itemCurrentPositions.value.b!;
      let updates = 0;
      position.addListener(1, () => updates++);
      layout.mockClear();
      metrics.mockClear();
      commits.mockClear();

      moveTo(20);
      expect(sort).toHaveBeenCalled();
      sort.mockClear();
      advance(duration + 100);
      expect(itemStyle(grid, 'b')).toEqual({ width: 60 });
      expect(layout).toHaveBeenCalledTimes(1);
      expect(commits).not.toHaveBeenCalled();

      act(() => drag.handleDragEnd('a', activation));
      advance(duration + 500);
      position.removeListener(1);
      expect(itemStyle(grid, 'b')).toEqual({ width: 'auto' });
      if (duration === 0) {
        expect(updates).toBe(2);
      } else {
        expect(updates).toBeGreaterThan(2);
      }
      expect(layout).toHaveBeenCalledTimes(2);
      expect(sort).not.toHaveBeenCalled();
      // The insert strategy also measures the grid without the active item.
      expect(metrics).toHaveBeenCalled();
      expect(metrics.mock.calls.length).toBeLessThanOrEqual(5);
      expect(commits.mock.calls.length).toBeLessThanOrEqual(2);
    }
  );

  it('only schedules position cleanup near the end of expansion', () => {
    const schedule = jest.spyOn(animatedTimeout, 'setAnimatedTimeout');
    const grid = renderGrid({
      collapseAnimationDuration: 700,
      collapseSize: 60,
      horizontal: true
    });
    const activation = activate('a');
    moveTo(20);
    advance(800);
    act(() => drag.handleDragEnd('a', activation));
    advance(470);
    schedule.mockClear();
    advance(300);
    expect(schedule).not.toHaveBeenCalledWith(expect.any(Function), 50);
    advance(500);
    expect(schedule).toHaveBeenCalledWith(expect.any(Function), 50);
    expect(itemStyle(grid, 'b')).toEqual({ width: 'auto' });
  });

  it('keeps the sort target fixed while pickup and resize overlap', () => {
    const grid = renderGrid({ collapseSize: 40 });
    activate('a');
    moveTo(20);
    advance(120);

    const height = Number(itemStyle(grid, 'a')?.height);
    const progress = common.activeAnimationProgress.value;
    expect(progress).toBeGreaterThan(0);
    expect(progress).toBeLessThan(1);
    // The press is 10% down the card and snaps to its center.
    const ratio = 0.1 + 0.4 * progress;
    expect(common.activeItemPosition.value?.y).toBeCloseTo(10 - height * ratio);
    expect(drag.triggerOriginPosition.value?.y).toBeCloseTo(10);
  });

  it('resizes the width of horizontal cards without changing their height', () => {
    const grid = renderGrid({ collapseSize: 60, horizontal: true });
    const activation = activate('a');
    moveTo(20);
    advance(120);
    const width = itemStyle(grid, 'a')?.width;
    expect(width).toBeGreaterThan(60);
    expect(width).toBeLessThan(100);
    advance(400);
    expect(itemStyle(grid, 'a')).toEqual({ width: 60 });
    act(() => drag.handleDragEnd('a', activation));
    advance(1000);
    expect(itemStyle(grid, 'a')).toEqual({ width: 'auto' });
  });

  it('returns to automatic sizing and uses the new measurement on the next drag', () => {
    const grid = renderGrid({ collapseSize: 60 });
    const setHeights = (heights: Record<string, number>) => {
      act(() => {
        for (const [key, height] of Object.entries(heights)) {
          measurements.handleItemMeasurement(key, { height, width: 100 });
        }
      });
      advance(100);
    };
    setHeights({ a: 120, b: 36, c: 85 });
    const card = () => itemStyle(grid, 'a');
    const activation = activate('a');
    moveTo(20);
    expect(card()).toEqual({ height: 'auto' });
    advance(400);
    expect(itemStyle(grid, 'b')).toEqual({ height: 36 });
    expect(common.itemHeights.value).toEqual({ a: 60, b: 36, c: 60 });

    expect(card()).toEqual({ height: 60 });
    setHeights({ c: 50 });
    expect(common.itemHeights.value).toEqual({ a: 60, b: 36, c: 50 });
    expect(common.activeItemDimensions.value?.height).toBe(60);
    act(() => drag.handleDragEnd('a', activation));
    advance(200);
    expect(common.itemHeights.value).toEqual({ a: 60, b: 36, c: 50 });
    advance(240);
    expect(card()?.height).toBeGreaterThan(60);
    expect(card()?.height).toBeLessThan(120);
    advance(400);
    expect(card()).toEqual({ height: 'auto' });
    expect(itemStyle(grid, 'b')).toEqual({ height: 'auto' });

    setHeights({ a: 150 });
    expect(common.itemHeights.value).toEqual({ a: 150, b: 36, c: 50 });
    activate('a');
    expect(common.activeItemKey.value).toBe('a');
    advance(400);
    moveTo(20);
    advance(120);
    const height = Number(card()?.height);
    expect(height).toBeGreaterThan(60);
    expect(height).toBeLessThan(150);
    expect(common.activeItemPosition.value?.y).toBeCloseTo(10 - height / 2);
    advance(400);
    expect(card()).toEqual({ height: 60 });
  });

  it.each([
    { duration: 300, platformName: 'paper', reads: 0 },
    { duration: 0, platformName: 'fabric', reads: 0 },
    { duration: 300, platformName: 'fabric', reads: KEYS.length },
    { duration: 0, platformName: 'web', reads: 0 },
    { duration: 300, platformName: 'web', reads: KEYS.length }
  ])(
    'batches measurements at drop on $platformName (duration: $duration)',
    async ({ duration, platformName, reads }) => {
      const fabric = platformName === 'fabric';
      mockIsFabric = fabric;
      mockIsWeb = platformName === 'web';
      if (mockIsWeb) {
        const webMeasurements = jest.requireActual<typeof collapseMeasurements>(
          '../grid/hooks/useCollapseMeasurements.ts'
        );
        jest
          .spyOn(collapseMeasurements, 'default')
          .mockImplementation(webMeasurements.default);
        jest
          .spyOn(collapseMeasurements, 'useItemMeasurement')
          .mockImplementation(webMeasurements.useItemMeasurement);
      }
      const commits = jest.fn();
      const readHeight = jest.fn((shrink: string) =>
        fabric || shrink === '0' ? 135 : 60
      );
      const grid = renderGrid(
        { collapseSize: 60, dropAnimationDuration: duration },
        commits
      );
      const styles = [];
      for (const view of grid.UNSAFE_root.findAllByType(View)) {
        const style = { flexShrink: '1' };
        styles.push(style);
        Object.defineProperties(view.instance, {
          offsetHeight: { get: () => readHeight(style.flexShrink) },
          offsetWidth: { value: 100 },
          style: { value: style }
        });
      }
      const activation = activate('a');
      moveTo(20);
      advance(400);
      expect(readHeight).not.toHaveBeenCalled();
      commits.mockClear();
      act(() => drag.handleDragEnd('a', activation));
      await act(() => jest.advanceTimersByTimeAsync(100));
      advance(900);
      expect(commits.mock.calls.length).toBeLessThanOrEqual(
        fabric && reads ? 2 : 0
      );
      expect(readHeight).toHaveBeenCalledTimes(reads);
      expect(styles.every(style => style.flexShrink === '1')).toBe(true);
      expect(common.itemHeights.value).toMatchObject({
        a: reads ? 135 : 100
      });
      expect(common.activeItemDropped.value).toBe(true);
    }
  );

  it.each([
    { initial: 40, slot: 40, target: 248 },
    { initial: 100, slot: 60, target: 75 }
  ])(
    'expands from $slot to $target when a card changes during drop',
    ({ initial, slot, target }) => {
      const grid = renderGrid({ collapseSize: 60 });
      const measureCard = (height: number) =>
        act(() =>
          measurements.handleItemMeasurement('a', { height, width: 100 })
        );
      measureCard(initial);
      advance(200);
      const activation = activate('a');
      moveTo(20);
      advance(400);
      act(() => drag.handleDragEnd('a', activation));
      advance(50);
      measureCard(target);
      advance(120);

      expect(common.activeItemDropped.value).toBe(false);
      expect(itemStyle(grid, 'a')).toEqual({ height: slot });
      expect(common.itemHeights.value).toMatchObject({ a: slot });

      advance(240);
      const height = Number(itemStyle(grid, 'a')?.height);
      expect(height).toBeGreaterThan(slot);
      expect(height).toBeLessThan(target);
      advance(500);
      expect(itemStyle(grid, 'a')).toEqual({ height: 'auto' });
      expect(common.itemHeights.value).toMatchObject({ a: target });
      activate('b');
      expect(common.activeItemKey.value).toBe('b');
    }
  );

  it('unlocks on drop when every item shrank below the cap', () => {
    renderGrid({ collapseSize: 60 });
    const activation = activate('a');
    moveTo(20);
    advance(400);
    act(() => drag.handleDragEnd('a', activation));
    advance(50);
    act(() => {
      KEYS.forEach(key =>
        measurements.handleItemMeasurement(key, { height: 45, width: 100 })
      );
    });
    advance(100);
    expect(common.activeItemDropped.value).toBe(false);
    advance(300);
    expect(common.itemHeights.value).toEqual({ a: 45, b: 45, c: 45 });
    activate('b');
    expect(common.activeItemKey.value).toBe('b');
  });

  it('leaves the layout unchanged when all items fit the cap', () => {
    const grid = renderGrid({ collapseSize: 120 });
    const heights = common.itemHeights.value;
    const activation = activate('b');
    moveTo(20);
    advance(400);
    expect(common.itemHeights.value).toBe(heights);
    expect(itemStyle(grid, 'b')).toEqual({ height: 'auto' });
    act(() => drag.handleDragEnd('b', activation));
    advance(400);
    activate('a');
    expect(common.activeItemKey.value).toBe('a');
  });

  it.each([35, 60])(
    'reserves the measured height of a %i point card until expansion ends',
    height => {
      const grid = renderGrid({ collapseSize: 60 });
      act(() =>
        measurements.handleItemMeasurement('a', { height, width: 100 })
      );
      advance(200);
      const activation = activate('a');
      moveTo(20);
      advance(400);
      expect(itemStyle(grid, 'a')).toEqual({ height });
      expect(itemStyle(grid, 'b')).toEqual({ height: 60 });
      expect(common.activeItemDimensions.value?.height).toBe(height);
      act(() => drag.handleDragEnd('a', activation));
      advance(900);
      expect(itemStyle(grid, 'a')).toEqual({ height: 'auto' });
      expect(common.itemHeights.value).toEqual({ a: height, b: 100, c: 100 });
    }
  );

  it('can remove and re-enable the cap between drags', () => {
    const { rerender } = renderGrid({ collapseSize: 60 });
    const checkDrag = (height: number) => {
      const activation = activate('a');
      moveTo(20);
      advance(400);
      expect(common.activeItemDimensions.value?.height).toBe(height);
      act(() => drag.handleDragEnd('a', activation));
      advance(1000);
    };

    checkDrag(60);
    rerender(<Grid />);
    expect(common.renderItemContent).toBeUndefined();
    checkDrag(100);
    rerender(<Grid collapseSize={45} />);
    checkDrag(45);
  });

  it('keeps the pickup point fixed in Flex without grid adjustments', () => {
    const useFlexStrategy = () => {
      common = useCommonValuesContext();
      drag = useDragContext();
      measurements = useMeasurementsContext();
      return FLEX_STRATEGIES.insert();
    };
    render(
      <GestureHandlerRootView>
        <Sortable.Flex enableActiveItemSnap={false} strategy={useFlexStrategy}>
          <View key='item' />
        </Sortable.Flex>
      </GestureHandlerRootView>
    );
    expect(common.renderItemContent).toBeUndefined();
    const [key] = common.indexToKey.value;
    act(() => {
      common.containerWidth.value = 300;
      measurements.handleItemMeasurement(key!, { height: 100, width: 100 });
    });
    advance(200);
    activate(key!);
    moveTo(20);
    act(() =>
      measurements.handleItemMeasurement(key!, { height: 40, width: 60 })
    );
    advance(400);
    expect(common.activeItemPosition.value).toEqual({ x: 10, y: 0 });
  });

  it('updates both offsets when snapping changes during a stationary resize', () => {
    const grid = renderGrid({ collapseSize: 40 });
    activate('a');
    advance(400);
    moveTo(20);
    advance(120);

    act(() => {
      common.snapOffsetY.value = '25%';
    });
    const height = Number(itemStyle(grid, 'a')?.height);
    expect(common.activeItemPosition.value?.y).toBeCloseTo(10 - height / 4);
    expect(drag.triggerOriginPosition.value?.y).toBeCloseTo(20);

    act(() => {
      common.enableActiveItemSnap.value = false;
    });
    expect(common.activeItemPosition.value?.y).toBeCloseTo(10 - height / 10);
    expect(drag.triggerOriginPosition.value?.y).toBeCloseTo(26);
  });

  it('keeps the natural measurement separate from the animated content', () => {
    const grid = renderGrid({ collapseSize: 40 });
    const { view: cell } = itemCell(grid, 'a');
    const measurement = cell.find(
      view => typeof view.type === 'string' && !!view.props.onLayout
    );
    const measuredHeight = () =>
      (measurement.props.jestAnimatedStyle as { value: ViewStyle }).value
        .height;
    expect(measurement.children).toHaveLength(0);
    expect(measuredHeight()).toBe('auto');

    const activation = activate('a');
    moveTo(20);
    advance(400);
    expect(itemStyle(grid, 'a')?.height).toBe(40);
    expect(measuredHeight()).toBe(100);

    act(() => drag.handleDragEnd('a', activation));
    advance(900);
    expect(measuredHeight()).toBe('auto');
  });

  it('keeps the original grab offset when automatic adjustment is disabled', () => {
    renderGrid({ enableActiveItemSnap: false });
    expect(common.renderItemContent).toBeUndefined();
    activate('a');
    advance(400);
    moveTo(20);
    act(() => {
      measurements.handleItemMeasurement('a', { height: 40, width: 100 });
    });
    advance(400);
    expect(common.activeItemPosition.value).toEqual({ x: 10, y: 0 });
  });

  it('keeps the sort target aligned with the clamped position when snap settings change', () => {
    renderGrid({ overDrag: 'none' });
    activate('a');
    advance(400);
    moveTo(45);
    expect(common.activeItemPosition.value?.x).toBe(0);
    expect(drag.triggerOriginPosition.value?.x).toBe(50);

    act(() => {
      common.snapOffsetX.value = '40%';
    });
    expect(common.activeItemPosition.value?.x).toBe(5);
    expect(drag.triggerOriginPosition.value?.x).toBe(55);
  });

  it('collapses on pickup without starting a drag or reordering on release', () => {
    const callback = jest.fn();
    const grid = renderGrid({
      collapseOnPickup: true,
      collapseSize: 40,
      onActiveItemDropped: callback,
      onDragEnd: callback,
      onDragMove: callback,
      onDragStart: callback,
      onOrderChange: callback
    });
    const activation = makeMutable(0);
    act(() => drag.handleTouchStart(touchEvent, 'b', activation, noop, noop));
    advance(100);
    expect(itemStyle(grid, 'b')).toEqual({ height: 'auto' });
    advance(500);
    expect(itemStyle(grid, 'a')).toEqual({ height: 40 });
    expect(itemStyle(grid, 'b')).toEqual({ height: 40 });
    moveTo(14);
    expect(drag.triggerOriginPosition.value).toBeNull();
    act(() => drag.handleDragEnd('b', activation));
    advance(900);
    expect(callback).not.toHaveBeenCalled();
    expect(common.indexToKey.value).toEqual(KEYS);
    expect(itemStyle(grid, 'b')).toEqual({ height: 'auto' });
    activate('a');
    expect(common.activeItemKey.value).toBe('a');
  });

  it.each([0, 300])(
    'keeps the collapsed layout when movement starts after pickup at %i ms',
    duration => {
      const onDragStart = jest.fn();
      const grid = renderGrid({
        collapseAnimationDuration: duration,
        collapseOnPickup: true,
        collapseSize: 40,
        horizontal: true,
        onDragStart
      });
      const activation = activate('a');
      advance(400);
      const widths = common.itemWidths.value;
      expect(itemStyle(grid, 'a')).toEqual({ width: 40 });
      expect(onDragStart).not.toHaveBeenCalled();
      moveTo(16);
      advance(50);
      expect(onDragStart).toHaveBeenCalledTimes(1);
      expect(common.itemWidths.value).toBe(widths);
      act(() => drag.handleDragEnd('a', activation));
      advance(900);
      expect(itemStyle(grid, 'a')).toEqual({ width: 'auto' });
    }
  );

  it('ignores a stationary hold and finger jitter', () => {
    const callback = jest.fn();
    renderGrid({
      onActiveItemDropped: callback,
      onDragEnd: callback,
      onDragMove: callback,
      onDragStart: callback,
      onOrderChange: callback
    });

    const progress = activate('b');
    advance(1000);
    moveTo(10);
    moveTo(14);
    expect(drag.triggerOriginPosition.value).toBeNull();
    act(() => drag.handleDragEnd('b', progress));
    advance(1000);

    expect(callback).not.toHaveBeenCalled();
    expect(common.activeItemDropped.value).toBe(true);
    expect(common.indexToKey.value).toEqual(KEYS);
  });

  it('reports the initial touch and the first move in order, even after returning to the start', () => {
    const calls: Array<[string, number]> = [];
    renderGrid({
      dragActivationDistance: 8,
      onActiveItemDropped: ({ toIndex }) => calls.push(['drop', toIndex]),
      onDragEnd: ({ toIndex }) => calls.push(['end', toIndex]),
      onDragMove: ({ touchData }) => calls.push(['move', touchData.absoluteX]),
      onDragStart: ({ touchData }) => calls.push(['start', touchData.absoluteX])
    });

    const progress = activate('b');
    moveTo(17);
    expect(calls).toEqual([]);
    moveTo(18);
    moveTo(10);
    act(() => drag.handleDragEnd('b', progress));
    advance(1000);

    expect(calls).toEqual([
      ['start', 10],
      ['move', 18],
      ['move', 10],
      ['end', 1],
      ['drop', 1]
    ]);
  });

  it.each(['native', 'web'])(
    'reports the final %s order even if the reverse lookup is one frame behind',
    platformName => {
      mockIsWeb = platformName === 'web';
      const onDragEnd = jest.fn();
      renderGrid({ dragActivationDistance: 1, onDragEnd });
      const progress = activate('b');
      moveTo(20);
      act(() => {
        drag.handleOrderChange('b', 1, 0, ['b', 'a', 'c']);
        common.keyToIndex.value = { a: 0, b: 1, c: 2 };
        drag.handleDragEnd('b', progress);
      });
      advance(900);
      expect(onDragEnd).toHaveBeenCalledWith(
        expect.objectContaining({
          data: ['b', 'a', 'c'],
          indexToKey: ['b', 'a', 'c'],
          keyToIndex: { a: 1, b: 0, c: 2 },
          toIndex: 0
        })
      );
    }
  );

  it('preserves start before end on an immediate release at zero distance', () => {
    const calls: Array<[string, number]> = [];
    renderGrid({
      dragActivationDistance: 0,
      onDragEnd: ({ fromIndex }) => calls.push(['end', fromIndex]),
      onDragStart: ({ fromIndex }) => calls.push(['start', fromIndex])
    });

    const progress = activate('b');
    expect(common.activeItemKey.value).toBe('b');
    act(() => {
      drag.handleDragEnd('b', progress);
    });
    advance(1000);

    expect(calls).toEqual([
      ['start', 1],
      ['end', 1]
    ]);
  });

  it('allows a stationary hold to start a drag at zero distance', () => {
    const calls: Array<string> = [];
    renderGrid({
      dragActivationDistance: 0,
      onDragEnd: () => calls.push('end'),
      onDragStart: () => calls.push('start')
    });

    const progress = activate('b');
    advance(100); // the delayed start callback is called
    act(() => {
      drag.handleDragEnd('b', progress);
    });
    advance(1000);

    expect(calls).toEqual(['start', 'end']);
  });

  it('does not finish the previous drop while the next item is dragged', () => {
    renderGrid();

    const progress = activate('a');
    moveTo(16);
    advance(300); // activation animation
    act(() => {
      drag.handleDragEnd('a', progress);
    });
    activate('b');
    moveTo(16);
    advance(300); // the drop animation of the first item ends

    expect(common.activeItemKey.value).toBe('b');
    expect(common.activeItemDropped.value).toBe(false);
  });

  it('reports the order from the drag start when the drag ends right away', () => {
    const orders: Array<Array<string>> = [];
    renderGrid({
      onDragStart: ({ indexToKey }) => orders.push(indexToKey)
    });

    const progress = activate('a');
    moveTo(150);
    act(() => drag.handleDragEnd('a', progress));
    advance(1000);

    expect(orders).toEqual([KEYS]);
  });

  it('finishes the drop only when the last dropped item is dropped', () => {
    const drops: Array<[string, boolean]> = [];
    renderGrid({
      onActiveItemDropped: ({ key }) =>
        drops.push([key, common.activeItemDropped.value])
    });

    const progressA = activate('a');
    moveTo(16);
    advance(300); // activation animation
    act(() => {
      drag.handleDragEnd('a', progressA); // dropped after 300ms
    });
    const progressB = activate('b');
    moveTo(16);
    advance(80);
    act(() => {
      drag.handleDragEnd('b', progressB); // dropped later than the first item
    });
    advance(1000);

    expect(drops).toEqual([
      ['a', false],
      ['b', true]
    ]);
  });

  it('does not share the drag state between sortables', () => {
    renderGrid();
    const first = { common, drag };
    renderGrid();
    const second = { common, drag };

    const progress = activate('a', first);
    moveTo(16, first);
    advance(300); // activation animation
    act(() => {
      first.drag.handleDragEnd('a', progress); // dropped after 300ms
    });
    // A quick press and release in the other sortable in the meantime
    const otherProgress = activate('b', second);
    act(() => {
      second.drag.handleDragEnd('b', otherProgress);
    });
    advance(1000);

    expect(first.common.activeItemDropped.value).toBe(true);
  });
});
