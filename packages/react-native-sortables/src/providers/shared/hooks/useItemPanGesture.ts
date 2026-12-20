import type { SharedValue } from 'react-native-reanimated';

import { useDragGesture } from '../../../integrations/gesture-handler';
import { scheduleDragEnd } from '../../../utils';
import { useCommonValuesContext } from '../CommonValuesProvider';
import { useDragContext } from '../DragProvider';

export default function useItemPanGesture(
  key: string,
  activationAnimationProgress: SharedValue<number>
) {
  const { activeItemBroughtToFront: hasDragged, activeItemKey } =
    useCommonValuesContext();
  const {
    currentTouch,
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
      onTouchesUp: (event, control) => {
        'worklet';
        // Recognizing an ordinary tap would cancel the button press on iOS.
        // https://github.com/MatiPl01/react-native-sortables/issues/617
        if (activeItemKey.value !== key) {
          handleDragEnd(key, activationAnimationProgress);
          control.fail();
          return;
        }

        const finishDrag = () => {
          if (activeItemKey.value !== key) return;
          handleDragEnd(key, activationAnimationProgress);
          control.end();
        };

        scheduleDragEnd(
          finishDrag,
          hasDragged,
          triggerOriginPosition,
          currentTouch,
          event
        );
      }
    },
    [
      currentTouch,
      handleDragEnd,
      handleTouchStart,
      handleTouchesMove,
      key,
      activationAnimationProgress,
      hasDragged,
      activeItemKey,
      triggerOriginPosition
    ]
  );
}
