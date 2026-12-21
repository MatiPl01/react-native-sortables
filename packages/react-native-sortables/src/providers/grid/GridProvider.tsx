import type { PropsWithChildren } from 'react';

import type {
  GridCollapseSettings,
  ReorderTriggerOrigin,
  SortableGridStrategy
} from '../../types';
import type { SharedProviderProps } from '../shared';
import { SharedProvider } from '../shared';
import { CollapsibleItemsProvider } from './CollapsibleItemsProvider';
import type { GridLayoutSettings } from './GridLayoutProvider';
import { GridLayoutProvider } from './GridLayoutProvider';

export type GridProviderProps = PropsWithChildren<
  GridCollapseSettings &
    GridLayoutSettings &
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
  const layout = { columnGap, isVertical, numGroups, rowGap, rowHeight };
  const layoutProviders = [
    collapseSize === undefined ? (
      <GridLayoutProvider {...layout} />
    ) : (
      <CollapsibleItemsProvider
        autoAdjustOffsetScrollPadding={autoAdjustOffsetScrollPadding}
        collapseAnimationDuration={collapseAnimationDuration}
        collapseOnPickup={collapseOnPickup}
        collapseSize={collapseSize}
        layout={layout}
      />
    )
  ];

  return (
    <SharedProvider {...sharedProps} layoutProviders={layoutProviders}>
      {children}
    </SharedProvider>
  );
}
