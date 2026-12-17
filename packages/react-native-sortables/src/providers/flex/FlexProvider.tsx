/* eslint-disable react/jsx-key */
import type { PropsWithChildren } from 'react';

import type {
  DragEndCallback,
  ReorderTriggerOrigin,
  SortableFlexStrategy
} from '../../types';
import type { SharedProviderProps } from '../shared';
import { SharedProvider } from '../shared';
import type { FlexStyleProps } from './FlexLayoutProvider';
import { FlexLayoutProvider } from './FlexLayoutProvider';

type FlexProviderProps = PropsWithChildren<
  SharedProviderProps & {
    styleProps: Omit<FlexStyleProps, 'itemsCount'>;
    reorderTriggerOrigin: ReorderTriggerOrigin;
    strategy: SortableFlexStrategy;
    onDragEnd: DragEndCallback;
  }
>;

export default function FlexProvider({
  children,
  strategy,
  styleProps,
  ...sharedProps
}: FlexProviderProps) {
  const layoutProviders = [<FlexLayoutProvider {...styleProps} />];

  return (
    <SharedProvider {...sharedProps} layoutProviders={layoutProviders}>
      {children}
    </SharedProvider>
  );
}
