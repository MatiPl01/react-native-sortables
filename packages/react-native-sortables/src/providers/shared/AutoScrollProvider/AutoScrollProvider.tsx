import { type PropsWithChildren, useCallback } from 'react';
import {
  type FrameInfo,
  interpolate,
  measure,
  runOnJS,
  scrollTo,
  type SharedValue,
  useAnimatedReaction,
  useDerivedValue,
  useFrameCallback
} from 'react-native-reanimated';

import { EMPTY_OBJECT, IS_ANDROID, IS_WEB, isFabric } from '../../../constants';
import {
  useMutableValue,
  useSortableScrollOffset
} from '../../../integrations/reanimated';
import type {
  AutoScrollContextType,
  AutoScrollSettings,
  Vector
} from '../../../types';
import { toPair } from '../../../utils';
import { createProvider } from '../../utils';
import { useCommonValuesContext } from '../CommonValuesProvider';
import useDebugHelpers from './useDebugHelpers';
import { calculateRawProgress } from './utils';

// Maximum elapsed time multiplier to prevent excessive scrolling distances when app lags
const MAX_ELAPSED_TIME_MULTIPLIER = 2;
const MIN_ELAPSED_TIME_CAP = 100;

type StateContextType = {
  progress: number;
  sortableOffset: number;
  startScrollOffset: number;
  targetScrollOffset: number;
  lastUpdateTimestamp?: number;
  pendingFrom?: number;
  viewportSize: number;
};

type AutoScrollProviderProps = PropsWithChildren<Required<AutoScrollSettings>>;

const { AutoScrollProvider, useAutoScrollContext } = createProvider(
  'AutoScroll',
  { guarded: false }
)<AutoScrollProviderProps, AutoScrollContextType>(({
  autoScrollDirection,
  autoScrollEnabled: enabled,
  children,
  scrollableRef,
  ...rest
}) => {
  const { containerRef } = useCommonValuesContext();
  const scrollOffset = useSortableScrollOffset(scrollableRef);

  const context = useMutableValue<null | StateContextType>(null);
  const contentBounds = useMutableValue<[Vector, Vector] | null>(null);

  const scrollOffsetDiff = useDerivedValue(() => {
    const startOffset = context.value?.startScrollOffset;
    if (startOffset === undefined) {
      return 0;
    }
    return scrollOffset.value - startOffset;
  });

  const isVertical = autoScrollDirection === 'vertical';

  const scrollToOffset = useCallback(
    (offset: number, animated: boolean) => {
      'worklet';
      if (Math.abs(offset - scrollOffset.value) < 1) return false;
      scrollTo(
        scrollableRef,
        isVertical ? 0 : offset,
        isVertical ? offset : 0,
        animated
      );
      return true;
    },
    [isVertical, scrollOffset, scrollableRef]
  );

  const scrollBy = useCallback(
    (distance: number, animated: boolean) => {
      'worklet';
      if (Math.abs(distance) < 1) {
        return;
      }
      scrollToOffset(scrollOffset.value + distance, animated);
    },
    [scrollToOffset, scrollOffset]
  );

  const getSortableOffset = useCallback(() => {
    'worklet';
    const containerMeasurements = measure(containerRef);
    const scrollableMeasurements = measure(scrollableRef);

    if (!containerMeasurements || !scrollableMeasurements) {
      return null;
    }

    const prop = isVertical ? 'pageY' : 'pageX';
    const scrollContainerPosition =
      scrollableMeasurements[prop] - scrollOffset.value;
    const sortableContainerPosition = containerMeasurements[prop];

    return sortableContainerPosition - scrollContainerPosition;
  }, [containerRef, scrollableRef, scrollOffset, isVertical]);

  return {
    children: (
      <>
        {children}
        {enabled && (
          <AutoScrollUpdater
            {...rest}
            contentBounds={contentBounds}
            context={context}
            getSortableOffset={getSortableOffset}
            isVertical={isVertical}
            scrollableRef={scrollableRef}
            scrollOffset={scrollOffset}
            scrollToOffset={scrollToOffset}
          />
        )}
      </>
    ),
    enabled,
    value: {
      contentBounds,
      isVerticalScroll: isVertical,
      scrollableRef,
      scrollBy,
      scrollOffset,
      scrollOffsetDiff
    }
  };
});

type AutoScrollUpdaterProps = Omit<
  AutoScrollSettings,
  'autoScrollDirection' | 'autoScrollEnabled'
> & {
  context: SharedValue<null | StateContextType>;
  scrollOffset: SharedValue<number>;
  contentBounds: SharedValue<[Vector, Vector] | null>;
  isVertical: boolean;
  getSortableOffset: () => void;
  scrollToOffset: (offset: number, animated: boolean) => boolean;
};

function AutoScrollUpdater({
  animateScrollTo,
  autoScrollActivationOffset,
  autoScrollExtrapolation,
  autoScrollInterval,
  autoScrollMaxOverscroll,
  autoScrollMaxVelocity,
  contentBounds,
  context,
  getSortableOffset,
  isVertical,
  scrollableRef,
  scrollOffset,
  scrollToOffset
}: AutoScrollUpdaterProps) {
  const { activeItemBroughtToFront, activeItemKey, touchPosition } =
    useCommonValuesContext();

  const scrollAxis = isVertical ? 'y' : 'x';
  const activationOffset = toPair(autoScrollActivationOffset);
  const [maxStartVelocity, maxEndVelocity] = toPair(autoScrollMaxVelocity);
  const maxOverscroll = toPair(autoScrollMaxOverscroll);

  const waitForScroll = IS_ANDROID && isFabric() && !animateScrollTo;
  const isActive = useDerivedValue(
    () => activeItemBroughtToFront.value && activeItemKey.value !== null
  );

  const contentAxisBounds = useDerivedValue<[number, number] | null>(() => {
    if (!contentBounds.value) {
      return null;
    }
    const [start, end] = contentBounds.value;
    return [start[scrollAxis], end[scrollAxis]];
  });

  let debug: ReturnType<typeof useDebugHelpers> = EMPTY_OBJECT;
  if (__DEV__) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    debug = useDebugHelpers(
      isVertical,
      activationOffset,
      contentAxisBounds,
      maxOverscroll
    );
  }

  const scrollBy = useCallback(
    (distance: number, animated: boolean) => {
      'worklet';
      const ctx = context.value;
      const bounds = contentAxisBounds.value;
      if (!ctx || !bounds || !distance) return;

      // Avoid queuing scroll commands while Android Fabric is still committing
      // the previous offset. A change of direction can always interrupt it.
      const offset = scrollOffset.value;
      const lead = (ctx.targetScrollOffset - offset) * Math.sign(distance);
      if (ctx.pendingFrom === offset && lead > 0) return;

      const baseOffset = lead <= -1 ? offset : ctx.targetScrollOffset;

      let newScrollOffset = 0;

      if (distance > 0) {
        // scroll down
        newScrollOffset = Math.min(
          baseOffset + distance,
          ctx.sortableOffset - ctx.viewportSize + bounds[1] + maxOverscroll[1]
        );
      } else {
        // scroll up
        newScrollOffset = Math.max(
          baseOffset + distance,
          ctx.sortableOffset + bounds[0] - maxOverscroll[0]
        );
      }

      // Sub-pixel steps must add up, otherwise slow speeds would never scroll
      if (newScrollOffset === ctx.targetScrollOffset) {
        return;
      }

      ctx.targetScrollOffset = newScrollOffset;
      const sent = scrollToOffset(newScrollOffset, animated);
      ctx.pendingFrom = waitForScroll && sent ? offset : undefined;
    },
    [
      context,
      scrollOffset,
      scrollToOffset,
      waitForScroll,
      contentAxisBounds,
      maxOverscroll
    ]
  );

  const frameCallbackFunction = useCallback(
    ({ timestamp }: FrameInfo) => {
      'worklet';
      const ctx = context.value;
      if (!ctx?.progress) {
        // The time outside the activation zone must not count as elapsed time
        if (ctx?.lastUpdateTimestamp !== undefined) {
          ctx.lastUpdateTimestamp = undefined;
          ctx.pendingFrom = undefined;
          ctx.targetScrollOffset = scrollOffset.value;
        }
        return;
      }

      ctx.lastUpdateTimestamp ??= timestamp;
      const elapsedTime = timestamp - ctx.lastUpdateTimestamp;
      if (elapsedTime < autoScrollInterval) {
        return;
      }

      // Cap the elapsed time to prevent excessive scrolling distances when app lags
      const maxElapsedTime = Math.max(
        autoScrollInterval * MAX_ELAPSED_TIME_MULTIPLIER,
        MIN_ELAPSED_TIME_CAP
      );
      const cappedElapsedTime = Math.min(elapsedTime, maxElapsedTime);
      ctx.lastUpdateTimestamp = timestamp;

      const velocity = interpolate(
        ctx.progress,
        [-1, 0, 1],
        [-maxStartVelocity, 0, maxEndVelocity]
      );

      const distance = velocity * (cappedElapsedTime / 1000);

      scrollBy(distance, animateScrollTo);
    },
    [
      context,
      scrollBy,
      scrollOffset,
      maxStartVelocity,
      maxEndVelocity,
      autoScrollInterval,
      animateScrollTo
    ]
  );

  // Started when an item is activated, must not run on every frame before that
  const frameCallback = useFrameCallback(frameCallbackFunction, false);

  const toggleFrameCallback = useCallback(
    (enabled: boolean) => {
      frameCallback.setActive(enabled);
    },
    [frameCallback]
  );

  const enableAutoScroll = useCallback(() => {
    'worklet';
    // The context is kept if auto scroll was disabled and enabled again during
    // a drag, but the frame callback of the new updater still has to be started
    context.value ??= {
      progress: 0,
      sortableOffset: getSortableOffset() ?? 0,
      startScrollOffset: scrollOffset.value,
      targetScrollOffset: scrollOffset.value,
      viewportSize: 0
    };

    runOnJS(toggleFrameCallback)(true);
  }, [context, scrollOffset, toggleFrameCallback, getSortableOffset]);

  const disableAutoScroll = useCallback(() => {
    'worklet';
    if (!context.value) {
      return;
    }
    context.value = null;
    debug?.hideDebugViews?.();
    runOnJS(toggleFrameCallback)(false);
  }, [toggleFrameCallback, context, debug]);

  useAnimatedReaction(
    () => isActive.value,
    active => (active ? enableAutoScroll() : disableAutoScroll()),
    IS_WEB ? [enableAutoScroll, disableAutoScroll] : undefined
  );

  useAnimatedReaction(
    () => ({
      bounds: contentAxisBounds.value,
      ctx: context.value,
      position: touchPosition.value?.[scrollAxis]
    }),
    ({ bounds, ctx, position }) => {
      if (position === undefined || !bounds || !ctx) {
        disableAutoScroll();
        return;
      }

      const scrollableMeasurements = measure(scrollableRef);
      if (!scrollableMeasurements) {
        disableAutoScroll();
        return;
      }

      const scrollableSize =
        scrollableMeasurements[isVertical ? 'height' : 'width'];
      ctx.viewportSize = scrollableSize;
      const containerPos = ctx.sortableOffset - scrollOffset.value;

      ctx.progress = calculateRawProgress(
        position,
        containerPos,
        scrollableSize,
        activationOffset,
        bounds,
        maxOverscroll,
        autoScrollExtrapolation
      );

      if (debug) {
        debug?.updateDebugRects?.(containerPos, scrollableSize);
      }
    },
    IS_WEB
      ? [
          debug,
          isVertical,
          autoScrollExtrapolation,
          ...activationOffset,
          ...maxOverscroll
        ]
      : undefined
  );

  return null;
}

export { AutoScrollProvider, useAutoScrollContext };
