import {
  LayoutAnimationConfig,
  type SharedValue
} from 'react-native-reanimated';

import {
  ItemOutlet,
  useCommonValuesContext,
  useTeleportedItemLayout
} from '../../../providers';
import type { Vector } from '../../../types';
import ItemCell, { type ItemCellProps } from './ItemCell';

export type TeleportedItemCellProps = Pick<
  ItemCellProps,
  'activationAnimationProgress' | 'baseStyle' | 'isActive' | 'itemKey'
> & { position: SharedValue<null | Vector> };

export default function TeleportedItemCell({
  baseStyle,
  position,
  ...item
}: TeleportedItemCellProps) {
  const {
    controlledItemDimensions: { height, width }
  } = useCommonValuesContext();

  // Apply percentage constraints only in the original list.
  const matchSourceSize = !width && !height;
  const portalStyle =
    matchSourceSize && baseStyle ? { content: baseStyle.content } : baseStyle;
  const layoutStyleValue = useTeleportedItemLayout(
    item.itemKey,
    item.isActive,
    item.activationAnimationProgress,
    matchSourceSize,
    position
  );

  return (
    <ItemCell
      {...item}
      baseStyle={portalStyle}
      layoutStyleValue={layoutStyleValue}>
      <LayoutAnimationConfig skipEntering>
        <ItemOutlet itemKey={item.itemKey} />
      </LayoutAnimationConfig>
    </ItemCell>
  );
}
