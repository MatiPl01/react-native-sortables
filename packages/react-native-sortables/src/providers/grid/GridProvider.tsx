/* eslint-disable react/jsx-key */
import type { PropsWithChildren } from 'react';

import type {
  AutoAdjustOffsetSettings,
  ReorderTriggerOrigin,
  SortableGridStrategy
} from '../../types';
import type { SharedProviderProps } from '../shared';
import { SharedProvider } from '../shared';
import { AutoOffsetAdjustmentProvider } from './AutoOffsetAdjustmentProvider';
import CollapsibleItemsProvider from './CollapsibleItemsProvider';
import type { GridLayoutProviderProps } from './GridLayoutProvider';
import { GridLayoutProvider } from './GridLayoutProvider';

export type GridProviderProps = PropsWithChildren<
  AutoAdjustOffsetSettings &
    GridLayoutProviderProps &
    SharedProviderProps & {
      collapseSize?: number;
      strategy: SortableGridStrategy;
      reorderTriggerOrigin: ReorderTriggerOrigin;
    }
>;

export default function GridProvider({
  autoAdjustOffsetDuringDrag,
  autoAdjustOffsetResetTimeout,
  autoAdjustOffsetScrollPadding,
  children,
  collapseSize,
  columnGap,
  isVertical,
  numGroups,
  rowGap,
  rowHeight,
  strategy,
  ...sharedProps
}: GridProviderProps) {
  const collapsible = collapseSize !== undefined;
  const layoutProviders = [
    collapsible && <CollapsibleItemsProvider size={collapseSize} />,
    (autoAdjustOffsetDuringDrag || collapsible) && (
      <AutoOffsetAdjustmentProvider
        autoAdjustOffsetResetTimeout={autoAdjustOffsetResetTimeout}
        autoAdjustOffsetScrollPadding={autoAdjustOffsetScrollPadding}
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
