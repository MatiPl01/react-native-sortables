import { StyleSheet, type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useDerivedValue } from 'react-native-reanimated';

import type { AnimatedStyleProp } from '../../../integrations/reanimated';
import { useCommonValuesContext } from '../CommonValuesProvider';
import { usePortalContext } from '../PortalProvider';
import useItemZIndex from './useItemZIndex';
import useTeleportedItemPosition from './useTeleportedItemPosition';

function percentage(value: unknown) {
  return typeof value === 'string' && value.endsWith('%')
    ? parseFloat(value) / 100
    : undefined;
}

export default function useTeleportedItemLayout(
  key: string,
  isActive: SharedValue<boolean>,
  activationAnimationProgress: SharedValue<number>,
  baseStyle: AnimatedStyleProp
): SharedValue<ViewStyle> {
  const { portalOutletMeasurements } = usePortalContext() ?? {};

  // Resolve percentages against the sortable container even inside a larger portal.
  const { containerHeight, containerWidth } = useCommonValuesContext();
  const style = StyleSheet.flatten(baseStyle);
  const height = percentage(style && 'height' in style && style.height);
  const width = percentage(style && 'width' in style && style.width);

  const zIndex = useItemZIndex(key, activationAnimationProgress);
  const position = useTeleportedItemPosition(
    key,
    isActive,
    activationAnimationProgress
  );

  return useDerivedValue<ViewStyle>(() => {
    if (!portalOutletMeasurements?.value || !position.value) {
      // This should never happen
      return { display: 'none' };
    }

    const { pageX: outletX, pageY: outletY } = portalOutletMeasurements.value;
    const { x: itemX, y: itemY } = position.value;

    return {
      display: 'flex',
      ...(width !== undefined &&
        containerWidth.value !== null && {
          width: width * containerWidth.value
        }),
      ...(height !== undefined &&
        containerHeight.value !== null && {
          height: height * containerHeight.value
        }),
      position: 'absolute',
      transform: [
        { translateX: itemX - outletX },
        { translateY: itemY - outletY }
      ],
      zIndex: zIndex.value
    };
  });
}
