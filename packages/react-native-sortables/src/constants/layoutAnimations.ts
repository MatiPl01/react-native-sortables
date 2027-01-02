import {
  type LayoutAnimation,
  type SharedValue,
  withTiming
} from 'react-native-reanimated';

const ITEM_LAYOUT_ANIMATION_DURATION = 300;

export const createSortableItemExiting = (
  duration: SharedValue<number>
): (() => LayoutAnimation) => {
  return () => {
    'worklet';
    const animationDuration = duration.value;
    const animations = {
      opacity: withTiming(0, {
        duration: animationDuration
      }),
      transform: [
        {
          scale: withTiming(0.5, {
            duration: animationDuration
          })
        }
      ]
    };
    const initialValues = {
      opacity: 1,
      transform: [{ scale: 1 }]
    };
    return {
      animations,
      initialValues
    };
  };
};

export const createSortableItemEntering = (
  duration: SharedValue<number>
): (() => LayoutAnimation) => {
  return () => {
    'worklet';
    const animationDuration = duration.value;
    const animations = {
      opacity: withTiming(1, {
        duration: animationDuration
      }),
      transform: [
        {
          scale: withTiming(1, {
            duration: animationDuration
          })
        }
      ]
    };
    const initialValues = {
      opacity: 0,
      transform: [{ scale: 0.5 }]
    };
    return {
      animations,
      initialValues
    };
  };
};

export const SortableItemExiting = (): LayoutAnimation => {
  'worklet';
  const animations = {
    opacity: withTiming(0, {
      duration: ITEM_LAYOUT_ANIMATION_DURATION
    }),
    transform: [
      {
        scale: withTiming(0.5, {
          duration: ITEM_LAYOUT_ANIMATION_DURATION
        })
      }
    ]
  };
  const initialValues = {
    opacity: 1,
    transform: [{ scale: 1 }]
  };
  return {
    animations,
    initialValues
  };
};

export const SortableItemEntering = (): LayoutAnimation => {
  'worklet';
  const animations = {
    opacity: withTiming(1, {
      duration: ITEM_LAYOUT_ANIMATION_DURATION
    }),
    transform: [
      {
        scale: withTiming(1, {
          duration: ITEM_LAYOUT_ANIMATION_DURATION
        })
      }
    ]
  };
  const initialValues = {
    opacity: 0,
    transform: [{ scale: 0.5 }]
  };
  return {
    animations,
    initialValues
  };
};
