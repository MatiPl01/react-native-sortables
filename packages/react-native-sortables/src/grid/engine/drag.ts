import type { SharedValue } from 'react-native-reanimated';

import {
  exposed,
  indexByMotion,
  type Pose,
  pose,
  stage
} from '../../motion/utils';
import { destination, displacement, nearest, origin } from './geometry';
import { queueSlide } from './previewClock';
import type { Binding, Drag, Frame, Runtime } from './runtime';

// Matching a key sequence alone is insufficient if an item was rebound or
// the geometry changed. The channel identity belongs to one mounted cell.
export function matches(
  prev: Frame,
  next: Frame,
  move: Pick<Drag, 'from' | 'to'>
) {
  if (
    prev.layout !== next.layout ||
    prev.driver !== next.driver ||
    prev.cells.length !== next.cells.length
  )
    return false;
  return prev.cells.every(({ motion, masked }, i) => {
    const target = destination(i, move.from, move.to);
    const cell = next.cells[target];
    const flipped = prev.driver === 'relative' && target !== i;
    return motion === cell.motion && (masked !== cell.masked) === flipped;
  });
}

export function begin(rt: Runtime, index: number) {
  'worklet';
  const frame = rt.frame.value;
  if (rt.drag.value || !frame?.cells[index]) return 0;
  const id = rt.sequence.value + 1;
  rt.sequence.value = id;
  rt.drag.value = {
    id,
    from: index,
    to: index,
    low: index,
    high: index,
    phase: 'dragging'
  };
  frame.cells[index].motion.value = pose(0, 0, 1);
  return id;
}

function preview(rt: Runtime, frame: Frame, drag: Drag, to: number) {
  'worklet';
  if (drag.to === to) return;

  // Only siblings crossed since the preceding target need new destinations.
  const first = Math.min(drag.to, to);
  const last = Math.max(drag.to, to);
  for (let i = first; i <= last; i++) {
    if (i === drag.from) continue;
    const slot = destination(i, drag.from, to);
    if (slot === destination(i, drag.from, drag.to)) continue;
    const d = displacement(i, slot, frame.layout);
    if (rt.clock && frame.duration)
      queueSlide(rt, rt.clock, drag.id, i, pose(d.x, d.y));
    else rt.displace(frame.cells[i].motion, pose(d.x, d.y), frame.duration);
  }
  rt.drag.value = {
    ...drag,
    to,
    low: Math.min(drag.low, to),
    high: Math.max(drag.high, to)
  };
}

type Tween = { motion: SharedValue<Pose>; start: Pose; end: Pose };

function collect(tweens: Tween[], cell: Binding, start: Pose, end: Pose) {
  'worklet';
  // Replace any sibling timing animation before taking ownership of its clock.
  // This also converts a staged offset back to an ordinary translation.
  cell.motion.value = start;
  if (start.tx !== end.tx || start.ty !== end.ty) {
    tweens.push({ motion: cell.motion, start, end });
  }
}

// Drive the affected poses from one clock. No board-wide frame listener, and
// staging can't get ahead of a sibling animation scheduled in a later frame.
function animate(
  rt: Runtime,
  frame: Frame,
  drag: Drag,
  tweens: Tween[],
  done: () => void
) {
  'worklet';
  rt.drag.value = drag;
  const instant = !tweens.length || frame.duration === 0;
  if (instant) {
    for (const t of tweens) t.motion.value = t.end;
    // Stage relative moves inside a frame even for an immediate release.
    // Reanimated runs mapper finalizers after that frame's RAF callbacks.
    if (
      frame.driver !== 'relative' ||
      drag.phase !== 'settling' ||
      drag.from === drag.to
    ) {
      done();
      return;
    }
  }

  let startTime: number | undefined;

  function tick(now: number) {
    const current = rt.drag.value;
    if (
      current?.id !== drag.id ||
      current.phase !== drag.phase ||
      rt.frame.value?.revision !== frame.revision
    )
      return;
    if (instant) return done();

    startTime ??= now;
    const p = Math.min(1, Math.max(0, (now - startTime) / frame.duration));
    const remaining = (1 - p) ** 3;

    for (let i = 0; i < tweens.length; i++) {
      const { motion, start, end } = tweens[i];
      motion.value = pose(
        end.tx + (start.tx - end.tx) * remaining,
        end.ty + (start.ty - end.ty) * remaining,
        end.z
      );
    }

    if (p === 1) done();
    else requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
}

function reset(rt: Runtime, cells: Binding[], drag?: Drag) {
  'worklet';
  const last = drag?.high ?? cells.length - 1;
  for (let i = drag?.low ?? 0; i <= last; i++) {
    const { motion } = cells[i];
    const { tx, ty, x, y, z } = motion.value;
    if (tx || ty || x || y || z) motion.value = pose();
  }
  rt.drag.value = null;
}

function propose(rt: Runtime, frame: Frame, drag: Drag) {
  'worklet';
  rt.drag.value = { ...drag, phase: 'pending' };
  if (frame.driver === 'relative' && drag.from !== drag.to) {
    const first = Math.min(drag.from, drag.to);
    const last = Math.max(drag.from, drag.to);
    for (let i = first; i <= last; i++) {
      const cell = frame.cells[i];
      const d = displacement(
        i,
        destination(i, drag.from, drag.to),
        frame.layout
      );
      cell.motion.value = stage(d.x, d.y, cell.masked, i === drag.from ? 1 : 0);
    }
    // A separate UI turn lets the animated-prop mapper flush before React
    // receives the order request. This is an experimental ordering barrier.
    requestAnimationFrame(() => {
      const pending = rt.drag.value;
      if (pending?.id === drag.id && pending.phase === 'pending') {
        rt.request(frame.revision, drag.id, drag.from, drag.to);
      }
    });
  } else {
    rt.request(frame.revision, drag.id, drag.from, drag.to);
  }
}

export function release(rt: Runtime, id?: number) {
  'worklet';
  const frame = rt.frame.value;
  const drag = rt.drag.value;
  if (!frame || drag?.phase !== 'dragging' || (id != null && id !== drag.id))
    return;
  const tweens: Tween[] = [];
  for (let i = drag.low; i <= drag.high; i++) {
    const cell = frame.cells[i];
    const d = displacement(i, destination(i, drag.from, drag.to), frame.layout);
    collect(
      tweens,
      cell,
      cell.motion.value,
      pose(d.x, d.y, i === drag.from ? 1 : 0)
    );
  }
  animate(rt, frame, { ...drag, phase: 'settling' }, tweens, () =>
    propose(rt, frame, drag)
  );
}

// Worklets capture cancel at initialization, so define it before its callers.
export function cancel(rt: Runtime, id?: number) {
  'worklet';
  const frame = rt.frame.value;
  const drag = rt.drag.value;
  if (
    !frame ||
    !drag ||
    (id != null && id !== drag.id) ||
    drag.phase === 'resetting' ||
    drag.phase === 'rollback'
  )
    return;
  const tweens: Tween[] = [];
  for (let i = drag.low; i <= drag.high; i++) {
    const cell = frame.cells[i];
    const start = exposed(cell.motion.value, cell.masked);
    collect(tweens, cell, start, pose(0, 0, start.z));
  }
  animate(rt, frame, { ...drag, phase: 'rollback' }, tweens, () =>
    reset(rt, frame.cells, drag)
  );
}

export function moveBy(rt: Runtime, id: number, dx: number, dy: number) {
  'worklet';
  const frame = rt.frame.value;
  const drag = rt.drag.value;
  if (!frame || !drag || drag.id !== id || drag.phase !== 'dragging') return;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return cancel(rt, id);
  const active = frame.cells[drag.from].motion;
  const current = active.value;
  if (current.tx === dx && current.ty === dy) return;
  const to = nearest(
    drag.from,
    dx,
    dy,
    frame.layout,
    frame.cells.length,
    drag.to
  );
  preview(rt, frame, drag, to);
  active.value = pose(dx, dy, 1);
}

export function moveTo(rt: Runtime, to: number) {
  'worklet';
  const frame = rt.frame.value;
  const drag = rt.drag.value;
  if (!frame?.cells[to] || !drag) return;
  const d = displacement(drag.from, to, frame.layout);
  moveBy(rt, drag.id, d.x, d.y);
}

// Only an exact, correlated React commit may reset the staged permutation.
// External data and layout changes recover from the last visual positions.
export function commit(rt: Runtime, frame: Frame | null, ack: number) {
  'worklet';
  const previous = rt.frame.value;
  const drag = rt.drag.value;
  rt.frame.value = frame;
  if (!frame) {
    if (previous && drag) {
      for (const cell of previous.cells) cell.motion.value = pose();
    }
    rt.drag.value = null;
    return;
  }
  if (!previous || !drag) return;

  if (drag.id === ack && drag.phase === 'pending') {
    if (frame.driver === 'relative') {
      rt.drag.value = { ...drag, phase: 'resetting' };
      // A matching commit arms the reset. This does not certify native
      // presentation, which must be checked independently on both platforms.
      requestAnimationFrame(() => {
        if (
          rt.frame.value?.revision === frame.revision &&
          rt.drag.value?.id === ack
        ) {
          reset(rt, frame.cells, drag);
        }
      });
    } else {
      reset(rt, frame.cells, drag);
    }
    return;
  }

  const oldSlots = indexByMotion(previous.cells);
  const tweens: Tween[] = [];
  for (let i = 0; i < frame.cells.length; i++) {
    const cell = frame.cells[i];
    const old = oldSlots.get(cell.motion);
    if (old === undefined) continue;
    let start = cell.motion.value;
    if (
      frame.driver !== 'web' &&
      (old !== i ||
        previous.layout !== frame.layout ||
        start.x ||
        start.y ||
        start.z)
    ) {
      const p = exposed(start, previous.cells[old].masked);
      const before = origin(old, previous.layout);
      const after = origin(i, frame.layout);
      start = pose(before.x + p.tx - after.x, before.y + p.ty - after.y);
    }
    collect(tweens, cell, start, pose());
  }
  animate(rt, frame, { ...drag, phase: 'rollback' }, tweens, () =>
    reset(rt, frame.cells)
  );
}

// Test and keyboard actions enter the same preview and settlement code as touch.
export function dragTo(rt: Runtime, from: number, to: number) {
  'worklet';
  const frame = rt.frame.value;
  if (!frame?.cells[to]) return;
  const id = begin(rt, from);
  const drag = rt.drag.value;
  if (!id || !drag) return;
  preview(rt, frame, drag, to);
  release(rt, id);
}
