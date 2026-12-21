import { type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { useDerivedValue } from 'react-native-reanimated';

import type { AnimatedStyleProp } from '../../../integrations/reanimated';
import { getItemDimensions, shouldMeasureWrapper } from '../../../utils';
import { useCommonValuesContext } from '../CommonValuesProvider';
import { usePortalContext } from '../PortalProvider';
import useItemZIndex from './useItemZIndex';
import useTeleportedItemPosition from './useTeleportedItemPosition';

export default function useTeleportedItemLayout(
  key: string,
  isActive: SharedValue<boolean>,
  activationAnimationProgress: SharedValue<number>,
  baseStyle: AnimatedStyleProp
): SharedValue<ViewStyle> {
  const { portalOutletMeasurements } = usePortalContext() ?? {};

  const { controlledItemDimensions, itemHeights, itemWidths } =
    useCommonValuesContext();
  const matchSourceSize = shouldMeasureWrapper(
    baseStyle,
    controlledItemDimensions
  );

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

    const size = matchSourceSize
      ? getItemDimensions(key, itemWidths.value, itemHeights.value)
      : null;

    return {
      // Percentage constraints would otherwise resolve against the portal.
      ...(size && {
        maxHeight: size.height,
        maxWidth: size.width,
        minHeight: size.height,
        minWidth: size.width
      }),
      display: 'flex',
      position: 'absolute',
      transform: [
        { translateX: itemX - outletX },
        { translateY: itemY - outletY }
      ],
      zIndex: zIndex.value
    };
  });
}
