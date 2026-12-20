import { renderHook } from '@testing-library/react-hooks';
import { makeMutable } from 'react-native-reanimated';

import type {
  GestureTouchEvent,
  ManualGestureControl,
  TouchData
} from '../../../integrations/gesture-handler';
import { useDragGesture } from '../../../integrations/gesture-handler';
import type { ManualGestureCallbacks } from '../../../integrations/gesture-handler/types';
import * as dragEnd from '../../../utils/dragEnd';
import { useCommonValuesContext } from '../CommonValuesProvider';
import { useDragContext } from '../DragProvider';
import useItemPanGesture from './useItemPanGesture';

const android = jest.requireActual<typeof dragEnd>(
  '../../../utils/dragEnd.android.ts'
);
const web = jest.requireActual<typeof dragEnd>('../../../utils/dragEnd.ts');

afterEach(() => {
  jest.restoreAllMocks();
});

jest.mock('../../../integrations/gesture-handler', () => ({
  useDragGesture: jest.fn(() => ({ kind: 'manual' }))
}));
jest.mock('../CommonValuesProvider', () => ({
  useCommonValuesContext: jest.fn()
}));
jest.mock('../DragProvider', () => ({ useDragContext: jest.fn() }));

const mockedUseDragGesture = useDragGesture as unknown as jest.Mock;
const mockedUseCommonValuesContext =
  useCommonValuesContext as unknown as jest.Mock;
const mockedUseDragContext = useDragContext as unknown as jest.Mock;

const KEY = 'item-1';
const EVENT = { allTouches: [] } as unknown as GestureTouchEvent;

// Stands in for the DragProvider: `handleTouchStart` optionally picks the item
// up the way the activation timeout does, and `handleDragEnd` clears the active
// key the way the real one does.
const setup = (pickUpKey?: string, dragged = false) => {
  const activeItemKey = makeMutable<null | string>(null);
  const control: ManualGestureControl = {
    activate: jest.fn(),
    end: jest.fn(),
    fail: jest.fn()
  };

  const handleTouchStart = jest.fn(
    (_e: unknown, _k: unknown, _p: unknown, activate: () => void) => {
      if (pickUpKey !== undefined) {
        activeItemKey.value = pickUpKey;
        activate();
      }
    }
  );

  const currentTouch = makeMutable<TouchData>({
    absoluteX: 10,
    absoluteY: 114,
    id: 0,
    x: 10,
    y: 114
  });
  const triggerOriginPosition = makeMutable({ x: 0, y: 0 });
  mockedUseCommonValuesContext.mockReturnValue({
    activeItemBroughtToFront: makeMutable(dragged),
    activeItemKey
  });
  mockedUseDragContext.mockReturnValue({
    currentTouch,
    handleDragEnd: jest.fn(() => {
      activeItemKey.value = null;
    }),
    handleTouchesMove: jest.fn(),
    handleTouchStart,
    triggerOriginPosition
  });

  renderHook(() => useItemPanGesture(KEY, makeMutable(0)));

  const [callbacks] = mockedUseDragGesture.mock.calls[0] as [
    ManualGestureCallbacks
  ];

  return {
    activeItemKey,
    callbacks,
    control,
    currentTouch,
    handleTouchStart,
    triggerOriginPosition
  };
};

function setupAndroidDrag(dragged: boolean) {
  jest
    .spyOn(dragEnd, 'scheduleDragEnd')
    .mockImplementation(android.scheduleDragEnd);
  return setup(KEY, dragged);
}

function releaseWebItem(dragged = true) {
  jest
    .spyOn(dragEnd, 'scheduleDragEnd')
    .mockImplementation(web.scheduleDragEnd);
  const gesture = setup(KEY, dragged);
  const { callbacks, control } = gesture;
  callbacks.onTouchesDown(EVENT, control);
  callbacks.onTouchesUp(EVENT, control);
  return gesture;
}

it('ends a web drag on the next frame when the position has settled', () => {
  const { control } = releaseWebItem();
  expect(control.end).not.toHaveBeenCalled();
  jest.runOnlyPendingTimers();
  expect(control.end).toHaveBeenCalledTimes(1);
});

it('lets sorting catch up when the last move lands in the release frame', () => {
  const { control, triggerOriginPosition } = releaseWebItem();
  triggerOriginPosition.value = { x: 10, y: 20 };
  jest.runOnlyPendingTimers();
  expect(control.end).not.toHaveBeenCalled();
  jest.runOnlyPendingTimers();
  expect(control.end).toHaveBeenCalledTimes(1);
});

it('ignores a queued web release after cancellation', () => {
  const { callbacks, control } = releaseWebItem();
  callbacks.onTouchesCancelled(EVENT, control);
  jest.runAllTimers();
  expect(control.fail).toHaveBeenCalledTimes(1);
  expect(control.end).not.toHaveBeenCalled();
});

it('fails the drag gesture on touch up when the item was never picked up', () => {
  // Regression: ending a Manual gesture marks it recognized, and on iOS that
  // cancels the touches already delivered to the views below, swallowing a
  // press on any button inside the item.
  // https://github.com/MatiPl01/react-native-sortables/issues/617
  const { callbacks, control } = setup();

  callbacks.onTouchesDown(EVENT, control);
  callbacks.onTouchesUp(EVENT, control);

  expect(control.fail).toHaveBeenCalledTimes(1);
  expect(control.end).not.toHaveBeenCalled();
});

it('ends a stationary web pickup immediately', () => {
  const { control } = releaseWebItem(false);
  expect(control.end).toHaveBeenCalledTimes(1);
});

it('ends immediately on other native platforms even when touch-up moved', () => {
  const { callbacks, control, currentTouch } = setup(KEY, true);
  callbacks.onTouchesDown(EVENT, control);
  const last = currentTouch.value;
  callbacks.onTouchesUp(
    { ...EVENT, changedTouches: [{ ...last, absoluteY: 116 }] },
    control
  );

  expect(currentTouch.value).toBe(last);
  expect(control.end).toHaveBeenCalledTimes(1);
});

it('sorts the last movement reported only on Android touch-up before ending', () => {
  const { callbacks, control, currentTouch } = setupAndroidDrag(true);
  callbacks.onTouchesDown(EVENT, control);
  const release = { ...currentTouch.value, absoluteY: 116 };
  callbacks.onTouchesUp({ ...EVENT, changedTouches: [release] }, control);

  expect(currentTouch.value).toEqual(release);
  expect(control.end).not.toHaveBeenCalled();
  jest.runOnlyPendingTimers();
  expect(control.end).toHaveBeenCalledTimes(1);
});

it.each([
  { dragged: true, id: 0, y: 114 },
  { dragged: false, id: 0, y: 116 },
  { dragged: true, id: 1, y: 116 }
])(
  'ends immediately without a final move from the dragging finger ($dragged, $id, $y)',
  ({ dragged, id, y }) => {
    const { callbacks, control, currentTouch } = setupAndroidDrag(dragged);
    const last = currentTouch.value;
    callbacks.onTouchesDown(EVENT, control);
    callbacks.onTouchesUp(
      { ...EVENT, changedTouches: [{ ...last, absoluteY: y, id }] },
      control
    );

    expect(currentTouch.value).toBe(last);
    expect(control.end).toHaveBeenCalledTimes(1);
    expect(control.fail).not.toHaveBeenCalled();
  }
);

it('ignores a queued Android release after cancellation', () => {
  const { callbacks, control, currentTouch } = setupAndroidDrag(true);
  callbacks.onTouchesDown(EVENT, control);
  const release = { ...currentTouch.value, absoluteX: 16 };
  callbacks.onTouchesUp({ ...EVENT, changedTouches: [release] }, control);
  expect(currentTouch.value).toEqual(release);
  callbacks.onTouchesCancelled(EVENT, control);
  jest.runAllTimers();
  expect(control.fail).toHaveBeenCalledTimes(1);
  expect(control.end).not.toHaveBeenCalled();
});

it('fails the drag gesture on touch up when another item is the active one', () => {
  const { callbacks, control } = setup('other-item');

  callbacks.onTouchesDown(EVENT, control);
  callbacks.onTouchesUp(EVENT, control);

  expect(control.fail).toHaveBeenCalledTimes(1);
  expect(control.end).not.toHaveBeenCalled();
});

it('fails a later touch that does not pick the item up again', () => {
  // The drop clears the active key, so the next tap on the same item must not
  // end (and swallow) its gesture.
  const { activeItemKey, callbacks, control, handleTouchStart } = setup(KEY);

  callbacks.onTouchesDown(EVENT, control);
  callbacks.onTouchesUp(EVENT, control);
  expect(control.end).toHaveBeenCalledTimes(1);
  expect(activeItemKey.value).toBeNull();

  // The next touch ends before the activation delay passes.
  handleTouchStart.mockImplementation(() => undefined);
  callbacks.onTouchesDown(EVENT, control);
  callbacks.onTouchesUp(EVENT, control);

  expect(control.end).toHaveBeenCalledTimes(1);
  expect(control.fail).toHaveBeenCalledTimes(1);
});
