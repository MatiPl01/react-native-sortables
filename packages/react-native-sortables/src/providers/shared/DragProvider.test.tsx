import { act, render } from '@testing-library/react-native';
import { View } from 'react-native';
import type { GestureTouchEvent } from 'react-native-gesture-handler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { makeMutable } from 'react-native-reanimated';

import * as platform from '../../constants/platform';
import Sortable from '../../index';
import type {
  CommonValuesContextType,
  DragContextType,
  MeasurementsContextType,
  SortableGridProps,
  SortStrategyFactory
} from '../../types';
import { getCollapseStyle, getCollapsingSize } from '../../utils';
import { FLEX_STRATEGIES } from '../flex/FlexLayoutProvider';
import { GRID_STRATEGIES } from '../grid/GridLayoutProvider';
import { useCommonValuesContext } from './CommonValuesProvider';
import { useDragContext } from './DragProvider';
import { useMeasurementsContext } from './MeasurementsProvider';

const KEYS = ['a', 'b', 'c'];
const noop = jest.fn();

let common: CommonValuesContextType;
let drag: DragContextType;
let measurements: MeasurementsContextType;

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
  | 'autoAdjustOffsetDuringDrag'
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
>;

function Grid(props: GridProps) {
  return (
    <GestureHandlerRootView>
      <Sortable.Grid
        columns={3}
        data={KEYS}
        renderItem={() => <View />}
        strategy={useCapturingStrategy}
        {...props}
      />
    </GestureHandlerRootView>
  );
}

function renderGrid(props: GridProps = {}) {
  const view = render(<Grid {...props} />);
  act(() => {
    common.containerWidth.value = 300;
    KEYS.forEach(key =>
      measurements.handleItemMeasurement(key, { height: 100, width: 100 })
    );
  });
  advance(200); // absolute layout is enabled after a timeout
  return view;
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
  it.each([
    { offset: 0.5, snap: true },
    { offset: 0.1, snap: false }
  ])(
    'tracks each measured size without assuming a duration (snap: $snap)',
    ({ offset, snap }) => {
      renderGrid({
        autoAdjustOffsetDuringDrag: true,
        enableActiveItemSnap: snap
      });
      activate('a');
      if (snap) advance(400);
      moveTo(20);
      const { handleItemMeasurement } = measurements;
      for (const height of [72, 68, 40, 100]) {
        act(() => {
          handleItemMeasurement('a', { height, width: 100 });
        });
        advance(0);
        const y = 10 - offset * height;
        expect(common.activeItemPosition.value?.y).toBeCloseTo(y);
        expect(drag.triggerOriginPosition.value?.y).toBeCloseTo(y + height / 2);
        advance(35);
      }
    }
  );

  it.each([
    { ratio: 0.4, snap: true },
    { ratio: 0.1, snap: false }
  ])(
    'collapses only after movement and keeps the sort target stable (snap: $snap)',
    ({ ratio, snap }) => {
      renderGrid({
        collapseSize: 40,
        enableActiveItemSnap: snap
      });
      act(() => {
        common.snapOffsetY.value = '40%';
      });
      activate('a');
      advance(400);
      expect(common.collapse?.progress.value).toBe(0);
      moveTo(20);
      advance(120);
      const target = 10 - 40 * ratio + 20;
      const progress = common.collapse!.progress.value;
      expect(progress).toBeGreaterThan(0);
      expect(progress).toBeLessThan(1);
      expect(common.activeItemPosition.value?.y).toBeCloseTo(
        10 - (100 - 60 * progress) * ratio
      );
      expect(common.itemCurrentPositions.value.a?.value).toEqual(
        common.activeItemPosition.value
      );
      expect(drag.triggerOriginPosition.value?.y).toBeCloseTo(target);
      expect(common.activeItemDimensions.value?.height).toBe(40);
      expect(common.itemLayoutPositions.value.a?.y).toBeCloseTo(60 * ratio);
      advance(400);
      expect(common.activeItemPosition.value?.y).toBeCloseTo(10 - 40 * ratio);
      expect(drag.triggerOriginPosition.value?.y).toBeCloseTo(target);
    }
  );

  it('returns to automatic sizing and uses the new measurement on the next drag', () => {
    renderGrid({ collapseSize: 60 });
    const setHeights = (heights: Record<string, number>) => {
      act(() => {
        for (const [key, height] of Object.entries(heights)) {
          measurements.handleItemMeasurement(key, { height, width: 100 });
        }
      });
      advance(100);
    };
    setHeights({ a: 120, b: 36, c: 85 });
    const collapse = common.collapse!;
    const cardStyle = () => getCollapseStyle(collapse, 'a');
    const sizes = () => KEYS.map(key => getCollapsingSize(collapse, key));
    const activation = activate('a');
    moveTo(20);
    expect(sizes()).toEqual([120, 36, 85]);
    advance(400);
    expect(sizes()).toEqual([60, 36, 60]);
    expect(common.itemHeights.value).toEqual({ a: 60, b: 36, c: 60 });

    expect(cardStyle()).toMatchObject({
      height: 120,
      marginBottom: -60,
      paddingBottom: 60
    });
    setHeights({ c: 50 });
    expect(sizes()).toEqual([60, 36, 50]);
    expect(common.activeItemDimensions.value?.height).toBe(60);
    act(() => drag.handleDragEnd('a', activation));
    advance(200);
    expect(sizes()).toEqual([60, 36, 50]);
    advance(240);
    expect(sizes()[0]).toBeGreaterThan(60);
    expect(sizes()[0]).toBeLessThan(120);
    advance(400);
    expect(cardStyle()).toMatchObject({
      height: 'auto',
      paddingBottom: 0
    });

    setHeights({ a: 150 });
    expect(sizes()).toEqual([150, 36, 50]);
    expect(common.itemHeights.value).toEqual({ a: 150, b: 36, c: 50 });
    expect(common.sortLocked.value).toBe(false);

    activate('a');
    moveTo(20);
    advance(400);
    expect(cardStyle()).toMatchObject({ height: 150, paddingBottom: 90 });
  });

  it.each([
    { duration: 0, height: 100, reads: 0 },
    { duration: 300, height: 135, reads: KEYS.length }
  ])(
    'measures natural sizes only during an animated drop ($duration ms)',
    async ({ duration, height, reads }) => {
      const paper = jest.spyOn(platform, 'isPaper').mockReturnValue(false);
      const readHeight = jest.fn(() => 135);
      try {
        const grid = renderGrid({
          collapseSize: 60,
          dropAnimationDuration: duration
        });
        for (const view of grid.UNSAFE_root.findAllByType(View)) {
          Object.defineProperties(view.instance, {
            offsetHeight: { get: readHeight },
            offsetWidth: { value: 100 }
          });
        }
        const activation = activate('a');
        moveTo(20);
        advance(400);
        expect(readHeight).not.toHaveBeenCalled();
        act(() => drag.handleDragEnd('a', activation));
        await act(() => jest.advanceTimersByTimeAsync(100));
        advance(900);
        expect(readHeight).toHaveBeenCalledTimes(reads);
        expect(common.itemHeights.value).toMatchObject({ a: height });
        expect(common.sortLocked.value).toBe(false);
      } finally {
        paper.mockRestore();
      }
    }
  );

  it('uses the size measured during drop without starting expansion early', () => {
    renderGrid({ collapseSize: 60 });
    const activation = activate('a');
    moveTo(20);
    advance(400);
    act(() => drag.handleDragEnd('a', activation));
    advance(50);
    act(() => {
      measurements.handleItemMeasurement('a', { height: 75, width: 100 });
    });
    advance(120);

    const collapse = common.collapse!;
    expect(common.activeItemDropped.value).toBe(false);
    expect(common.sortLocked.value).toBe(true);
    expect(getCollapsingSize(collapse, 'a')).toBe(60);
    expect(getCollapseStyle(collapse, 'a')).toMatchObject({
      height: 75,
      paddingBottom: 15
    });

    advance(700);
    expect(common.itemHeights.value).toMatchObject({ a: 75 });
    expect(common.sortLocked.value).toBe(false);
  });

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
    expect(common.sortLocked.value).toBe(true);
    advance(300);
    expect(common.itemHeights.value).toEqual({ a: 45, b: 45, c: 45 });
    expect(common.sortLocked.value).toBe(false);
  });

  it('leaves the layout unchanged when all items fit the cap', () => {
    renderGrid({ collapseSize: 120 });
    const heights = common.itemHeights.value;
    const activation = activate('b');
    moveTo(20);
    advance(400);
    expect(common.itemHeights.value).toBe(heights);
    expect(common.collapse?.progress.value).toBe(0);
    act(() => drag.handleDragEnd('b', activation));
    advance(400);
    expect(common.sortLocked.value).toBe(false);
  });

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
    expect(common.collapse).toBeUndefined();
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
    expect(common.collapse).toBeUndefined();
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

  it('keeps the original grab offset when automatic adjustment is disabled', () => {
    renderGrid({ enableActiveItemSnap: false });
    expect(common.collapse).toBeUndefined();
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
