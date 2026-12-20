import type { SharedValue } from 'react-native-reanimated';

import { useDragGesture } from '../../../integrations/gesture-handler';
import { useCommonValuesContext } from '../CommonValuesProvider';
import { useDragContext } from '../DragProvider';
import afterReorder from './afterReorder';

export default function useItemPanGesture(
  key: string,
  activationAnimationProgress: SharedValue<number>
) {
  const { activeItemBroughtToFront, activeItemKey } = useCommonValuesContext();
  const {
    handleDragEnd,
    handleTouchesMove,
    handleTouchStart,
    triggerOriginPosition
  } = useDragContext();

  return useDragGesture(
    {
      onTouchesCancelled: (_event, control) => {
        'worklet';
        handleDragEnd(key, activationAnimationProgress);
        control.fail();
      },
      onTouchesDown: (event, control) => {
        'worklet';
        handleTouchStart(
          event,
          key,
          activationAnimationProgress,
          control.activate,
          control.fail
        );
      },
      onTouchesMove: (event, control) => {
        'worklet';
        handleTouchesMove(event, control.fail);
      },
      onTouchesUp: (_event, control) => {
        'worklet';
        // Recognizing an ordinary tap would cancel the button press on iOS (#617).
        if (activeItemKey.value !== key) {
          handleDragEnd(key, activationAnimationProgress);
          control.fail();
          return;
        }

        afterReorder(
          () => {
            if (activeItemKey.value !== key) return;
            handleDragEnd(key, activationAnimationProgress);
            control.end();
          },
          activeItemBroughtToFront,
          triggerOriginPosition
        );
      }
    },
    [
      handleDragEnd,
      handleTouchStart,
      handleTouchesMove,
      key,
      activationAnimationProgress,
      activeItemBroughtToFront,
      activeItemKey,
      triggerOriginPosition
    ]
  );
}
