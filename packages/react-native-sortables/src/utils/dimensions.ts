import type { Dimensions, ItemCollapse, ItemSizes } from '../types';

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

const getCollapseAmount = (collapse: ItemCollapse, expanded: number) => {
  'worklet';
  return expanded > collapse.size
    ? (expanded - collapse.size) * collapse.progress.value
    : 0;
};

export const getCollapseStyle = (collapse: ItemCollapse, key: string) => {
  'worklet';
  const expanded = resolveDimension(collapse.expandedSizes.value, key) ?? 0;
  const delta = getCollapseAmount(collapse, expanded);
  const size: 'auto' | number = delta > 0 ? expanded : 'auto';

  // Padding resizes the content without changing the measured bounds.
  // The negative margin removes that space from the cell.
  return collapse.dimension === 'height'
    ? { height: size, marginBottom: -delta, paddingBottom: delta }
    : { marginEnd: -delta, paddingEnd: delta, width: size };
};

export const getCollapsingSize = (collapse: ItemCollapse, key: string) => {
  'worklet';
  const expanded = resolveDimension(collapse.expandedSizes.value, key);
  if (expanded === null) return;
  return expanded - getCollapseAmount(collapse, expanded);
};

export const getGrabDimensions = (
  animation: ItemCollapse,
  key: string,
  target: Dimensions
) => {
  'worklet';
  const length = getCollapsingSize(animation, key);
  return length === undefined || length === target[animation.dimension]
    ? target
    : { ...target, [animation.dimension]: length };
};
