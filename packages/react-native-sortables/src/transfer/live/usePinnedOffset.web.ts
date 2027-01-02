import { type RefObject, useLayoutEffect } from 'react';
import type { View } from 'react-native';
import type { SharedValue } from 'react-native-reanimated';

import type { Landing } from '../core';
import { landingFor, type Placement } from './slots';

const noOffset = { value: 0 };
let listener = -1;

// Browser scrolling changes the content origin synchronously. Apply only that
// displacement through CSS translate. The animated transform owns card motion.
export function usePinnedOffset(
  node: RefObject<View | null>,
  offset: SharedValue<number>,
  slot?: SharedValue<Placement>,
  source?: SharedValue<number>,
  landing?: SharedValue<Landing | null>
) {
  useLayoutEffect(() => {
    const element = node.current as unknown as HTMLElement;
    const token = listener--;
    const move = (y: number) => {
      element.style.translate = y ? '0 ' + y + 'px' : '';
    };
    const bind = () => {
      const pinned =
        (!slot?.value.virtual || slot.value.index === source?.value) &&
        !(slot && landingFor(slot.value, landing?.value));
      offset.removeListener(token);
      if (pinned) offset.addListener(token, move);
      move(pinned ? offset.value : 0);
    };
    slot?.addListener(token, bind);
    source?.addListener(token, bind);
    landing?.addListener(token, bind);
    bind();
    return () => {
      slot?.removeListener(token);
      source?.removeListener(token);
      landing?.removeListener(token);
      offset.removeListener(token);
      element.style.translate = '';
    };
  }, [node, offset, slot, source, landing]);

  return noOffset;
}
