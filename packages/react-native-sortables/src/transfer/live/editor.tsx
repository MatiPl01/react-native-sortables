import React, { useLayoutEffect, useMemo } from 'react';
import { Platform, StyleSheet } from 'react-native';
import Animated, {
  makeMutable,
  type SharedValue,
  useAnimatedStyle,
  useDerivedValue
} from 'react-native-reanimated';

import { focusEvents } from '../../shared/interactionUtils';
import type { LiveWindow } from '../../virtualization/window';
import type { Placement } from './slots';

// The keyed card can cross from the pinned grid to the scrolling section while
// its input stays focused. React does not dispatch a second focus event.
export function useLiveFocus(
  enabled: boolean | undefined,
  window: LiveWindow,
  id: string,
  index: number,
  virtual: boolean
) {
  const edit = useMemo(
    () => (enabled ? { active: false, signal: makeMutable(false) } : undefined),
    [enabled]
  );

  useLayoutEffect(() => {
    if (!edit?.active) return;
    if (virtual) window.focus(id, index);
    else window.blur(id);
  }, [edit, window, id, index, virtual]);

  if (!edit) return;
  const web = Platform.OS === 'web';
  const events = focusEvents(edit.signal, web, active => {
    edit.active = active;
    if (active && virtual) window.focus(id, index);
    else window.blur(id);
  });
  return { events, focused: web ? undefined : edit.signal };
}

// Preserving native focus puts the editor above the pinned grid. Clip only
// the part crossing the grid boundary while keeping the real input in place.
type Signal<T> = Readonly<Pick<SharedValue<T>, 'value'>>;
type Props = {
  focused: Signal<boolean>;
  channel: Signal<Placement>;
  source: Signal<number>;
  offset: Signal<number>;
  gap: Signal<number>;
  children: React.ReactNode;
};

const styles = StyleSheet.create({
  clip: { overflow: 'hidden', flex: 1 },
  content: { flex: 1 }
});

export function EditorClip({
  focused,
  channel,
  offset,
  source,
  gap,
  children
}: Props) {
  const crop = useDerivedValue(() => {
    if (!focused.value) return 0;
    const slot = channel.value;
    if (!slot.virtual || slot.index === source.value) return 0;
    return Math.max(
      0,
      Math.min(slot.height, offset.value - slot.index * slot.height - gap.value)
    );
  });

  const clip = useAnimatedStyle(() => ({
    transform: [{ translateY: crop.value }]
  }));

  const keep = useAnimatedStyle(() => ({
    transform: [{ translateY: -crop.value }]
  }));

  const clipStyle = useMemo(() => [styles.clip, clip], [clip]);
  const contentStyle = useMemo(() => [styles.content, keep], [keep]);

  return (
    <Animated.View pointerEvents='box-none' style={clipStyle}>
      <Animated.View pointerEvents='box-none' style={contentStyle}>
        {children}
      </Animated.View>
    </Animated.View>
  );
}
