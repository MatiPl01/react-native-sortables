import type { AnimatedStyleProp } from '../integrations/reanimated';
import type { ControlledDimensions, Dimensions, ItemSizes } from '../types';

// A styled wrapper owns its full size unless the grid controls one axis.
export function shouldMeasureWrapper(
  style: AnimatedStyleProp,
  { height, width }: ControlledDimensions
) {
  return !!style && !height && !width;
}

export const resolveDimension = (dimension: ItemSizes, key: string) => {
  'worklet';
  return (
    dimension &&
    (typeof dimension === 'number' ? dimension : (dimension[key] ?? null))
  );
};

export const getItemDimensions = (
  key: string,
  itemWidths: ItemSizes,
  itemHeights: ItemSizes
): Dimensions | null => {
  'worklet';
  const itemWidth = resolveDimension(itemWidths, key);
  const itemHeight = resolveDimension(itemHeights, key);

  if (itemWidth === null || itemHeight === null) {
    return null;
  }

  return { height: itemHeight, width: itemWidth };
};
