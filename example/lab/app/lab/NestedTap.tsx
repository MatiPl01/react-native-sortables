import React from 'react';
import { View } from 'react-native';
import { GestureDetector, useTapGesture } from 'react-native-gesture-handler';

import type { Probe } from '../telemetry';

export function NestedTap({
  id,
  probe,
  children
}: {
  id: number;
  probe: Probe;
  children: React.ReactNode;
}) {
  const tap = useTapGesture({
    runOnJS: true,
    maxDistance: 10,
    onActivate: () => probe.event('tap', id)
  });

  return (
    <GestureDetector gesture={tap}>
      <View collapsable={false} style={{ flex: 1 }}>
        {children}
      </View>
    </GestureDetector>
  );
}
