import type { SharedValue } from 'react-native-reanimated';

export { SortableGestureDetectorView as default } from '../../../integrations/gesture-handler';

export function usePreventScrollDuringDrag(
  _activeItemKey: SharedValue<null | string>
) {
  // Gesture Handler manages native scrolling.
}
