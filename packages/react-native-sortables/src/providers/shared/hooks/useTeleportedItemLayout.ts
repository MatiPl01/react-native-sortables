import { type ViewStyle } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';
import { measure, useDerivedValue } from 'react-native-reanimated';

import type { Vector } from '../../../types';
import { useCommonValuesContext } from '../CommonValuesProvider';
import { usePortalContext } from '../PortalProvider';
import useItemDimensions from './useItemDimensions';
import useItemZIndex from './useItemZIndex';

export default function useTeleportedItemLayout(
  key: string,
  isActive: SharedValue<boolean>,
  activationAnimationProgress: SharedValue<number>,
  matchSourceSize: boolean,
  position: SharedValue<null | Vector>
): SharedValue<ViewStyle> {
  const { containerRef } = useCommonValuesContext();
  const { activeItemAbsolutePosition, portalOutletMeasurements } =
    usePortalContext() ?? {};

  const size = useItemDimensions(matchSourceSize ? key : null);
  const zIndex = useItemZIndex(key, activationAnimationProgress);

  return useDerivedValue<ViewStyle>(() => {
    const outlet = portalOutletMeasurements?.value;
    let absolute = activeItemAbsolutePosition?.value;

    // Follow the source cell's drop animation, including any change of target.
    if (!isActive.value && position.value) {
      const container = measure(containerRef);
      if (container) {
        absolute = {
          x: container.pageX + position.value.x,
          y: container.pageY + position.value.y
        };
      }
    }

    if (!outlet || !absolute) return { display: 'none' };

    return {
      ...size.value,
      display: 'flex',
      position: 'absolute',
      transform: [
        { translateX: absolute.x - outlet.pageX },
        { translateY: absolute.y - outlet.pageY }
      ],
      zIndex: zIndex.value
    };
  });
}
