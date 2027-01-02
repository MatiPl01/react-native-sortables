import React, { useLayoutEffect, useMemo } from 'react';
import { View } from 'react-native';

import type { LiveWindow } from './registry';

// The real engine controls window membership. Activation never swaps a renderer
// between React parents. Measurement cells reserve space without creating owners.
export function SlotView({
  registry,
  index,
  height
}: {
  registry?: LiveWindow;
  index: number;
  height: number;
}) {
  useLayoutEffect(() => registry?.bind(index), [registry, index]);
  const size = useMemo(() => ({ height }), [height]);
  return <View style={size} pointerEvents='none' accessible={false} />;
}
