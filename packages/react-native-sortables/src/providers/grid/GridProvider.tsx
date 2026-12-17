/* eslint-disable react/jsx-key */
import type { PropsWithChildren } from 'react';

import type {
  AutoAdjustOffsetSettings,
  ReorderTriggerOrigin,
  SortableGridStrategy
} from '../../types';
import type { SharedProviderProps } from '../shared';
import { SharedProvider } from '../shared';
import { ContextProviderComposer } from '../utils';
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
  const additionalProviders =
    autoAdjustOffsetDuringDrag || collapsible
      ? [
          collapsible && <CollapsibleItemsProvider size={collapseSize} />,
          <AutoOffsetAdjustmentProvider
            autoAdjustOffsetResetTimeout={autoAdjustOffsetResetTimeout}
            autoAdjustOffsetScrollPadding={autoAdjustOffsetScrollPadding}
          />
        ]
      : undefined;

  const providers = [
    <SharedProvider
      {...sharedProps}
      additionalProviders={additionalProviders}
    />,
    <GridLayoutProvider
      columnGap={columnGap}
      isVertical={isVertical}
      numGroups={numGroups}
      rowGap={rowGap}
      rowHeight={rowHeight}
    />
  ];

  return (
    <ContextProviderComposer providers={providers}>
      {children}
    </ContextProviderComposer>
  );
}
