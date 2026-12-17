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
import type { GridLayoutProviderProps } from './GridLayoutProvider';
import { GridLayoutProvider } from './GridLayoutProvider';

export type GridProviderProps = PropsWithChildren<
  AutoAdjustOffsetSettings &
    GridLayoutProviderProps &
    SharedProviderProps & {
      strategy: SortableGridStrategy;
      reorderTriggerOrigin: ReorderTriggerOrigin;
    }
>;

export default function GridProvider({
  autoAdjustOffsetDuringDrag,
  autoAdjustOffsetResetTimeout,
  autoAdjustOffsetScrollPadding,
  children,
  columnGap,
  isVertical,
  numGroups,
  rowGap,
  rowHeight,
  strategy,
  ...sharedProps
}: GridProviderProps) {
  const additionalProviders = autoAdjustOffsetDuringDrag
    ? [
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
