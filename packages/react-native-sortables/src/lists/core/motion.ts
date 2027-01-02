import type { ScrollView } from 'react-native';
import {
  type AnimatedRef,
  cancelAnimation,
  scrollTo,
  type SharedValue,
  withTiming
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { clampScroll, edgeVelocity } from '../../virtualization/scrollUtils';
import {
  destination,
  destinationAt,
  hit,
  type Layout,
  type Slot,
  slot,
  target
} from './geometry';

export type Phase = 'dragging' | 'settling' | 'awaiting' | 'rollback';
export type Drag = { id: number; from: Slot; to: Slot; phase: Phase };
export type Motion = {
  drag: SharedValue<Drag | null>;
  cursor: SharedValue<number>;
  progress: SharedValue<number>;
};

export type Driver = Motion & {
  geometry: Layout;
  duration: number;
  edge: SharedValue<number>;
  viewport: SharedValue<number>;
  offset: SharedValue<number>;
  scrollRef: AnimatedRef<ScrollView>;
  sequence: SharedValue<number>;
  pointer: SharedValue<number>;
  grab: SharedValue<number>;
  follow: SharedValue<boolean>;
  jump?: (index: number, animated: boolean) => void;
  retain: (id: number, index: number) => void;
  publish: (result: Drag) => void;
  retire: (id: number) => void;
};

export function start(rt: Driver, index: number, fingerY?: number) {
  'worklet';
  const g = rt.geometry;
  if (
    rt.drag.value ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= g.count
  )
    return 0;
  const from = slot(g, index);
  const id = rt.sequence.value + 1;
  rt.sequence.value = id;
  rt.cursor.value = from.y;
  rt.grab.value =
    fingerY == null ? g.itemHeight / 2 : fingerY + rt.offset.value - from.y;
  rt.pointer.value = fingerY ?? from.y + rt.grab.value - rt.offset.value;
  rt.follow.value = true;
  rt.drag.value = { id, from, to: from, phase: 'dragging' };
  scheduleOnRN(rt.retain, id, index);
  return id;
}

export function startAt(rt: Driver, fingerY: number, expected: number) {
  'worklet';
  return start(
    rt,
    hit(rt.geometry, rt.offset.value + fingerY, expected),
    fingerY
  );
}

export function followPointer(rt: Driver) {
  'worklet';
  const drag = rt.drag.value;
  if (drag?.phase !== 'dragging' && drag?.phase !== 'settling') return;
  const g = rt.geometry;
  const y = rt.pointer.value - rt.grab.value + rt.offset.value;
  rt.cursor.value = clampScroll(y, g.size, g.itemHeight);
  if (!rt.follow.value || drag.phase !== 'dragging') return;
  const to = target(g, drag.from, y);
  if (to.index !== drag.to.index || to.section !== drag.to.section) {
    rt.drag.value = { ...drag, to };
  }
}

export function moveAt(rt: Driver, y: number, owner?: number) {
  'worklet';
  const drag = rt.drag.value;
  if (drag?.phase !== 'dragging' || (owner !== undefined && owner !== drag.id))
    return;
  rt.pointer.value = y;
  rt.follow.value = true;
  rt.edge.value = edgeVelocity(y, rt.viewport.value);
  followPointer(rt);
}

function reveal(rt: Driver, point: Slot, animated = false) {
  'worklet';
  if (rt.jump) {
    scheduleOnRN(rt.jump, point.index, animated);
    return;
  }
  const height = rt.viewport.value;
  const middle = point.y - Math.max(0, (height - rt.geometry.itemHeight) / 2);
  scrollTo(
    rt.scrollRef,
    0,
    clampScroll(middle, rt.geometry.size, height),
    animated
  );
}

export function scrollIndex(rt: Driver, index: number, animated = false) {
  'worklet';
  if (!Number.isInteger(index) || index < 0 || index >= rt.geometry.count)
    return;
  reveal(rt, slot(rt.geometry, index), animated);
}

// A scripted jump shares the same pin, projection and settlement as a gesture.
// Scroll feedback resumes control at the next pointer movement.
export function moveToSection(rt: Driver, section: number, row: number) {
  'worklet';
  const drag = rt.drag.value;
  if (
    drag?.phase !== 'dragging' ||
    !Number.isInteger(row) ||
    !Number.isInteger(section) ||
    section < 0 ||
    section >= rt.geometry.starts.length
  )
    return;
  const to = destination(rt.geometry, drag.from, section, row);
  rt.edge.value = 0;
  rt.follow.value = false;
  let offset = rt.offset.value;
  if (
    to.y < offset ||
    to.y + rt.geometry.itemHeight > offset + rt.viewport.value
  ) {
    reveal(rt, to);
    offset = clampScroll(
      to.y - Math.max(0, (rt.viewport.value - rt.geometry.itemHeight) / 2),
      rt.geometry.size,
      rt.viewport.value
    );
  }
  rt.pointer.value = to.y + rt.grab.value - offset;
  rt.cursor.value = to.y - offset + rt.offset.value;
  rt.drag.value = { ...drag, to };
}

export function moveTo(rt: Driver, index: number) {
  'worklet';
  const drag = rt.drag.value;
  if (
    !drag ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= rt.geometry.count
  )
    return;
  const next = destinationAt(rt.geometry, drag.from, index);
  moveToSection(rt, next.section, next.row);
}

export function clear(rt: Driver, id: number) {
  'worklet';
  if (rt.drag.value?.id !== id) return;
  rt.drag.value = null;
  rt.edge.value = 0;
  rt.follow.value = false;
  scheduleOnRN(rt.retire, id);
}

export function release(rt: Driver, canceled = false, owner?: number) {
  'worklet';
  const drag = rt.drag.value;
  if (!drag || (owner !== undefined && drag.id !== owner)) return;
  if (drag.phase === 'rollback' || (!canceled && drag.phase !== 'dragging'))
    return;
  if (drag.phase !== 'dragging') {
    // Rejection while waiting, or interruption mid-settle. Start at the live pose.
    cancelAnimation(rt.progress);
    rt.cursor.value += (drag.to.y - rt.cursor.value) * rt.progress.value;
  }
  rt.follow.value = false;
  rt.edge.value = 0;
  rt.progress.value = 0;
  const next: Drag = canceled
    ? { ...drag, phase: 'rollback', to: drag.from }
    : { ...drag, phase: 'settling' };
  rt.drag.value = next;
  const finish = (finished?: boolean) => {
    'worklet';
    if (
      !finished ||
      rt.drag.value?.id !== drag.id ||
      rt.drag.value.phase !== next.phase
    )
      return;
    if (canceled) clear(rt, drag.id);
    else {
      rt.drag.value = { ...next, phase: 'awaiting' };
      scheduleOnRN(rt.publish, next);
    }
  };
  if (rt.duration === 0) {
    rt.progress.value = 1;
    finish(true);
  } else {
    rt.progress.value = withTiming(1, { duration: rt.duration }, finish);
  }
}
