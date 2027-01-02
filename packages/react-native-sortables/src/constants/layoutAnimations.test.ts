import type * as Reanimated from 'react-native-reanimated';

import {
  createSortableItemEntering,
  createSortableItemExiting
} from './layoutAnimations';

const mockWithTiming = jest.fn(
  (toValue: unknown, config?: unknown, _callback?: unknown) => ({
    config,
    toValue
  })
);

jest.mock('react-native-reanimated', () => {
  const actual = jest.requireActual<typeof Reanimated>(
    'react-native-reanimated'
  );
  return {
    ...actual,
    withTiming: (...args: Parameters<typeof actual.withTiming>) =>
      mockWithTiming(...args)
  };
});

function makeDuration(value: number) {
  return { value } as Reanimated.SharedValue<number>;
}

describe('default layout animations', () => {
  beforeEach(() => {
    mockWithTiming.mockClear();
  });

  it('uses layoutAnimationDuration for the default entering animation', () => {
    const entering = createSortableItemEntering(makeDuration(180));

    entering();

    expect(mockWithTiming).toHaveBeenCalledTimes(2);
    expect(mockWithTiming).toHaveBeenNthCalledWith(1, 1, { duration: 180 });
    expect(mockWithTiming).toHaveBeenNthCalledWith(2, 1, { duration: 180 });
  });

  it('uses layoutAnimationDuration for the default exiting animation and reacts to updates', () => {
    const duration = makeDuration(120);
    const exiting = createSortableItemExiting(duration);

    exiting();

    expect(mockWithTiming).toHaveBeenCalledTimes(2);
    expect(mockWithTiming).toHaveBeenNthCalledWith(1, 0, { duration: 120 });
    expect(mockWithTiming).toHaveBeenNthCalledWith(2, 0.5, { duration: 120 });

    duration.value = 60;
    exiting();

    expect(mockWithTiming).toHaveBeenNthCalledWith(3, 0, { duration: 60 });
    expect(mockWithTiming).toHaveBeenNthCalledWith(4, 0.5, { duration: 60 });
  });
});
