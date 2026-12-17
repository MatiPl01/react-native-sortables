import { createContext, useContext } from 'react';

import type { AutoOffsetAdjustmentContextType } from '../../types';

export const AutoOffsetAdjustmentContext =
  createContext<AutoOffsetAdjustmentContextType | null>(null);

export function useAutoOffsetAdjustmentContext(containerId: number) {
  const adjustment = useContext(AutoOffsetAdjustmentContext);
  return adjustment?.containerId === containerId ? adjustment : null;
}
