import { act, render } from '@testing-library/react-native';
import { View } from 'react-native';
import type { GestureTouchEvent } from 'react-native-gesture-handler';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { makeMutable } from 'react-native-reanimated';

import Sortable from '../../index';
import type {
  CommonValuesContextType,
  DragContextType,
  SortableGridProps,
  SortStrategyFactory
} from '../../types';
import { GRID_STRATEGIES } from '../grid/GridLayoutProvider';
import { useCommonValuesContext } from './CommonValuesProvider';
import { useDragContext } from './DragProvider';

const KEYS = ['a', 'b', 'c'];
const noop = jest.fn();

let common: CommonValuesContextType;
let drag: DragContextType;

// The strategy factory runs as a hook inside the provider tree, so it can
// hand the internal shared values and drag handlers over to the test
const useCapturingStrategy: SortStrategyFactory = () => {
  common = useCommonValuesContext();
  drag = useDragContext();
  return GRID_STRATEGIES.insert();
};

const touchEvent = {
  allTouches: [{ absoluteX: 10, absoluteY: 10, id: 0, x: 10, y: 10 }]
} as unknown as GestureTouchEvent;

const advance = (ms: number) =>
  act(() => {
    jest.advanceTimersByTime(ms);
  });

function renderGrid(
  callbacks: Pick<
    SortableGridProps<string>,
    | 'autoAdjustOffsetDuringDrag'
    | 'dragActivationDistance'
    | 'enableActiveItemSnap'
    | 'onActiveItemDropped'
    | 'onDragEnd'
    | 'onDragMove'
    | 'onDragStart'
    | 'onOrderChange'
  > = {}
) {
  render(
    <GestureHandlerRootView>
      <Sortable.Grid
        columns={3}
        data={KEYS}
        renderItem={() => <View />}
        strategy={useCapturingStrategy}
        {...callbacks}
      />
    </GestureHandlerRootView>
  );
  act(() => {
    common.containerWidth.value = 300;
    common.itemHeights.value = 100;
  });
  advance(200); // absolute layout is enabled after a timeout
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
    { end: -10, snap: true, start: -40 },
    { end: 6, snap: false, start: 0 }
  ])(
    'moves the grab point with the resizing item (snap: $snap)',
    ({ end, snap, start }) => {
      renderGrid({
        autoAdjustOffsetDuringDrag: true,
        enableActiveItemSnap: snap
      });
      activate('a');
      advance(400);
      moveTo(20);
      expect(common.activeItemPosition.value?.y).toBeCloseTo(start);
      act(() => {
        common.activeItemDimensions.value = { height: 40, width: 100 };
      });
      advance(120);
      const y = common.activeItemPosition.value!.y;
      expect(y).toBeGreaterThan(start);
      expect(y).toBeLessThan(end);
      expect(drag.triggerOriginPosition.value?.y).toBeCloseTo(end + 20);
      moveTo(30);
      expect(common.activeItemPosition.value?.x).toBeCloseTo(snap ? -20 : 20);
      advance(300);
      expect(common.activeItemPosition.value?.y).toBeCloseTo(end);
    }
  );

  it('keeps the original grab offset when automatic adjustment is disabled', () => {
    renderGrid({ enableActiveItemSnap: false });
    activate('a');
    advance(400);
    moveTo(20);
    act(() => {
      common.activeItemDimensions.value = { height: 40, width: 100 };
    });
    advance(400);
    expect(common.activeItemPosition.value).toEqual({ x: 10, y: 0 });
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
