import { useContext } from 'react';

import { AutoOffsetAdjustmentContext } from '../AutoOffsetAdjustmentContext';

export default function useAutoOffsetAdjustmentContext(containerId: number) {
  const adjustment = useContext(AutoOffsetAdjustmentContext);
  return adjustment?.containerId === containerId ? adjustment : null;
}
