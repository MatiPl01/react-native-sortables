import { createContext } from 'react';

import type { AutoOffsetAdjustmentContextType } from '../../types';

export const AutoOffsetAdjustmentContext =
  createContext<AutoOffsetAdjustmentContextType | null>(null);
