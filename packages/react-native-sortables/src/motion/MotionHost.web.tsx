import React, { useLayoutEffect, useRef } from 'react';
import { View } from 'react-native';

import type { HostProps } from './host';
import type { Pose } from './utils';

let listener = -1;

export function MotionHost({
  motion,
  style,
  testID,
  node,
  children
}: HostProps) {
  const local = useRef<View>(null);
  const ref = node ?? local;

  useLayoutEffect(() => {
    const element = ref.current as unknown as HTMLElement;
    if (!element?.style) return;

    // A single DOM writer lets the commit adapter adjust before paint.
    const update = ({ tx, ty, z }: Pose) => {
      const css = element.style;
      css.transform = tx || ty ? `translate(${tx}px, ${ty}px)` : '';
      css.zIndex = z ? String(z) : '';
    };
    const id = listener--;
    update(motion.value);
    motion.addListener(id, update);
    return () => motion.removeListener(id);
  }, [motion, ref]);

  return (
    <View ref={ref} collapsable={false} testID={testID} style={style}>
      {children}
    </View>
  );
}
