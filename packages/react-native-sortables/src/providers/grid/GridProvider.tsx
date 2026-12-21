/* eslint-disable react/jsx-key */
import type { PropsWithChildren } from 'react';

import type {
  GridCollapseSettings,
  ReorderTriggerOrigin,
  SortableGridStrategy
} from '../../types';
import type { SharedProviderProps } from '../shared';
import { SharedProvider } from '../shared';
import { CollapsibleItemsProvider } from './CollapsibleItemsProvider';
import type { GridLayoutProviderProps } from './GridLayoutProvider';
import { GridLayoutProvider } from './GridLayoutProvider';

export type GridProviderProps = PropsWithChildren<
  GridCollapseSettings &
    GridLayoutProviderProps &
    SharedProviderProps & {
      strategy: SortableGridStrategy;
      reorderTriggerOrigin: ReorderTriggerOrigin;
    }
>;

export default function GridProvider({
  autoAdjustOffsetScrollPadding,
  children,
  collapseAnimationDuration,
  collapseOnPickup,
  collapseSize,
  columnGap,
  isVertical,
  numGroups,
  rowGap,
  rowHeight,
  strategy,
  ...sharedProps
}: GridProviderProps) {
  const layoutProviders = [
    collapseSize !== undefined && (
      <CollapsibleItemsProvider
        autoAdjustOffsetScrollPadding={autoAdjustOffsetScrollPadding}
        collapseAnimationDuration={collapseAnimationDuration}
        collapseOnPickup={collapseOnPickup}
        collapseSize={collapseSize}
        isVertical={isVertical}
      />
    ),
    <GridLayoutProvider
      columnGap={columnGap}
      isVertical={isVertical}
      numGroups={numGroups}
      rowGap={rowGap}
      rowHeight={rowHeight}
    />
  ];

  return (
    <SharedProvider {...sharedProps} layoutProviders={layoutProviders}>
      {children}
    </SharedProvider>
  );
}
