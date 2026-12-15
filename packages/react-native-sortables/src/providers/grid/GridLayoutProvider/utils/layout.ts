import type {
  AutoOffsetAdjustmentProps,
  GridLayout,
  GridLayoutProps,
  Vector
} from '../../../../types';
import { resolveDimension } from '../../../../utils';
import { getCrossIndex, getMainIndex } from './helpers';

export const calculateGridMetrics = ({
  gaps,
  indexToKey,
  isVertical,
  itemHeights,
  itemWidths,
  numGroups,
  startCrossOffset
}: GridLayoutProps) => {
  'worklet';
  const mainGroupSize = (isVertical ? itemWidths : itemHeights) as
    | null
    | number;

  if (!mainGroupSize) {
    return null;
  }

  const crossItemSizes = isVertical ? itemHeights : itemWidths;
  const crossAxisOffsets = [startCrossOffset ?? 0];

  for (let i = 0; i < indexToKey.length; i++) {
    const size = resolveDimension(crossItemSizes, indexToKey[i]!);
    if (size === null) {
      return null;
    }

    const group = getCrossIndex(i, numGroups);
    crossAxisOffsets[group + 1] = Math.max(
      crossAxisOffsets[group + 1] ?? 0,
      (crossAxisOffsets[group] ?? 0) + size + gaps.cross
    );
  }

  return { crossAxisOffsets, mainGroupSize };
};

export const calculateLayout = (props: GridLayoutProps): GridLayout | null => {
  'worklet';
  const metrics = calculateGridMetrics(props);
  if (!metrics) {
    return null;
  }

  const { gaps, indexToKey, isVertical, numGroups } = props;
  const { crossAxisOffsets, mainGroupSize } = metrics;
  const mainStep = mainGroupSize + gaps.main;
  const itemPositions: Record<string, Vector> = {};

  for (let i = 0; i < indexToKey.length; i++) {
    const main = getMainIndex(i, numGroups) * mainStep;
    const cross = crossAxisOffsets[getCrossIndex(i, numGroups)] ?? 0;
    itemPositions[indexToKey[i]!] = isVertical
      ? { x: main, y: cross }
      : { x: cross, y: main };
  }

  const start = crossAxisOffsets[0]!;
  const end = crossAxisOffsets[crossAxisOffsets.length - 1]!;
  const containerCrossSize = end ? Math.max(end - gaps.cross, 0) : 0;
  const mainSize = mainStep * numGroups - gaps.main;

  return {
    containerCrossSize,
    contentBounds: isVertical
      ? [
          { x: 0, y: start },
          { x: mainSize, y: containerCrossSize }
        ]
      : [
          { x: start, y: 0 },
          { x: containerCrossSize, y: mainSize }
        ],
    crossAxisOffsets,
    itemPositions
  };
};

export const calculateItemCrossOffset = ({
  crossGap,
  crossItemSizes,
  indexToKey,
  itemKey,
  numGroups
}: AutoOffsetAdjustmentProps): number => {
  'worklet';
  let activeItemCrossOffset = 0;
  let currentGroupCrossSize = 0;
  let currentGroupCrossIndex = 0;

  // Find new active item position
  for (let i = 0; i < indexToKey.length; i++) {
    const crossIndex = getCrossIndex(i, numGroups);

    if (crossIndex !== currentGroupCrossIndex) {
      activeItemCrossOffset += currentGroupCrossSize + crossGap;
      currentGroupCrossIndex = crossIndex;
      currentGroupCrossSize = 0;
    }

    const key = indexToKey[i]!;
    currentGroupCrossSize = Math.max(
      currentGroupCrossSize,
      resolveDimension(crossItemSizes, key) ?? 0
    );

    if (key === itemKey) {
      break;
    }
  }

  return activeItemCrossOffset;
};
