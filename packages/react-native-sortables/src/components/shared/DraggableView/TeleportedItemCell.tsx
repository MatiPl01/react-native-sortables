import { LayoutAnimationConfig } from 'react-native-reanimated';

import {
  ItemOutlet,
  useCommonValuesContext,
  useTeleportedItemLayout
} from '../../../providers';
import ItemCell, { type ItemCellProps } from './ItemCell';

export type TeleportedItemCellProps = Pick<
  ItemCellProps,
  'activationAnimationProgress' | 'baseStyle' | 'isActive' | 'itemKey'
>;

export default function TeleportedItemCell({
  baseStyle,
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
    matchSourceSize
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
