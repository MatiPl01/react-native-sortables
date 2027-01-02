import type { ReactNode, Ref } from 'react';
import React, { createContext, useCallback, useContext, useMemo } from 'react';
import {
  PixelRatio,
  ScrollView,
  type ScrollViewProps,
  StyleSheet
} from 'react-native';
import {
  type AnimatedRef,
  type FrameInfo,
  type SharedValue,
  useAnimatedReaction,
  useFrameCallback,
  useSharedValue
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { scrollStyle, stepScroll } from './scroll';
import { scrollStep } from './scrollUtils';

type ViewportProps = {
  scrollRef: AnimatedRef<ScrollView>;
  layer?: ReactNode;
};

const ViewportContext = createContext<ViewportProps | null>(null);

export function Viewport({
  children,
  layer,
  scrollRef
}: ViewportProps & { children: ReactNode }) {
  const value = useMemo(() => ({ scrollRef, layer }), [scrollRef, layer]);

  return (
    <ViewportContext.Provider value={value}>
      {children}
    </ViewportContext.Provider>
  );
}

// Forward the real scroll view to the list and attach our UI observer to it.
// Keep the keyed row layer inside the scroll surface for native scrolling and taps.
function ScrollSurface({
  ref,
  children,
  ...props
}: ScrollViewProps & { ref?: Ref<ScrollView> }) {
  const viewport = useContext(ViewportContext)!;
  const scrollRef = viewport.scrollRef;

  const style = useMemo(
    () => StyleSheet.compose(props.style, scrollStyle),
    [props.style]
  );

  const bind = useCallback(
    (view: ScrollView | null) => {
      scrollRef(view);
      if (typeof ref === 'function') ref(view);
      else if (ref) ref.current = view;
    },
    [ref, scrollRef]
  );

  return (
    <ScrollView
      {...props}
      ref={bind}
      style={style}
      removeClippedSubviews={false}
      scrollEventThrottle={16}>
      {children}
      {viewport.layer}
    </ScrollView>
  );
}

// VirtualizedList clones the returned element with its children and ref.
export function renderScrollComponent(props: ScrollViewProps) {
  return <ScrollSurface {...props} />;
}

export function useEdgeScroll(
  ref: AnimatedRef<ScrollView>,
  offset: SharedValue<number>,
  edge: SharedValue<number>,
  height: SharedValue<number>,
  contentHeight: number | { readonly value: number }
) {
  const scale = PixelRatio.get();
  const target = useSharedValue<number | null>(null);

  const tick = useCallback(
    ({ timeSincePreviousFrame }: FrameInfo) => {
      'worklet';
      if (edge.value === 0 || !timeSincePreviousFrame) return;
      const step = scrollStep(
        offset.value,
        edge.value,
        timeSincePreviousFrame,
        typeof contentHeight === 'number' ? contentHeight : contentHeight.value,
        height.value,
        scale,
        target.value
      );
      target.value = step.target;
      if (step.next !== offset.value) stepScroll(ref, offset, step.next);
    },
    [edge, offset, contentHeight, height, ref, scale, target]
  );

  const frames = useFrameCallback(tick, false);

  const toggle = useCallback(
    (active: boolean) => {
      if (frames.callbackId >= 0) frames.setActive(active);
    },
    [frames]
  );

  useAnimatedReaction(
    () => edge.value !== 0,
    (active, previous) => {
      if (!active) target.value = null;
      if (previous !== active && (active || previous))
        scheduleOnRN(toggle, active);
    }
  );
}
