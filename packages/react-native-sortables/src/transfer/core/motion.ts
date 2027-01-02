import { exposed, type Pose, pose, stage } from '../../motion/utils';
import { projectedSlot, rect } from '../layout';
import type { Rect } from '../types';
import type { Cell, Drag, Frame, Runtime, Size } from './runtime';

type Tween = {
  cell: Cell;
  start: Pose;
  end: Pose;
  fromSize?: Size;
  endSize?: Size;
  follow: boolean;
};

export function followFinger(rt: Runtime, frame: Frame, drag: Drag) {
  'worklet';
  const cell = frame.cells[drag.active];
  const size = cell.size!.value;
  const p = rt.point.value;
  cell.motion.value = pose(
    p.x - drag.anchor.x * size.width - cell.origin.x,
    p.y - drag.anchor.y * size.height - cell.origin.y,
    10
  );
}

function destination(rt: Runtime, frame: Frame, drag: Drag, i: number): Rect {
  'worklet';
  const cell = frame.cells[i];
  let slot = cell.slot;
  if (i === drag.active) slot = drag.to ?? drag.from;
  else if (drag.to && slot.index >= 0)
    slot = projectedSlot(slot, { from: drag.from, to: drag.to });
  const virtual = frame.layout.tracks[slot.section].viewport;
  const offset = virtual ? rt.list!.offset.value : 0;
  const result = rect(frame.layout, drag.positions, slot, offset);
  if (virtual && i === drag.active && drag.phase === 'rollback') {
    // When the source was recycled, land a cancellation at the viewport edge
    // instead of animating thousands of rows back through the entire screen.
    const { top, height } = drag.positions.bands[slot.section];
    if (result.y + result.height <= top || result.y >= top + height) {
      const y = Math.max(top, Math.min(top + height - result.height, result.y));
      return { ...result, y };
    }
  }
  return result;
}

function draw(
  rt: Runtime,
  frame: Frame,
  drag: Drag,
  tweens: Tween[],
  p: number
) {
  'worklet';
  const q = 1 - p;

  for (let i = 0; i < tweens.length; i++) {
    const { cell, start, end, fromSize, endSize, follow } = tweens[i];
    if (cell.size && fromSize && endSize) {
      cell.size.value = {
        width: fromSize.width * q + endSize.width * p,
        height: fromSize.height * q + endSize.height * p
      };
    }

    if (follow) {
      followFinger(rt, frame, drag);
      continue;
    }

    cell.motion.value = pose(
      start.tx * q + end.tx * p,
      start.ty * q + end.ty * p,
      end.z
    );
  }
}

// The only clock runs while some geometry is changing. Size and translation
// reach the same endpoint, with the original grab fraction held under the finger.
export function animate(
  rt: Runtime,
  frame: Frame,
  drag: Drag,
  done?: () => void
) {
  'worklet';
  rt.drag.value = drag;
  const before = rt.extent.value || frame.home.height;

  // Keep the parent scroll offset stable while the finger is down. Any
  // trailing space is outside the drop area and closes during settlement.
  const after =
    drag.phase === 'dragging'
      ? Math.max(drag.positions.height, drag.scrollBottom)
      : drag.positions.height;

  const tweens: Tween[] = [];
  const range = drag.phase === 'dragging' ? drag.range : undefined;

  for (let i = 0; i < frame.cells.length; i++) {
    const cell = frame.cells[i];
    if (
      range &&
      (cell.slot.section !== drag.from.section ||
        cell.slot.index < range.first ||
        cell.slot.index > range.last)
    )
      continue;
    if (cell.slot.index === -3 && i !== drag.active) continue;

    const box = destination(rt, frame, drag, i);
    const active = i === drag.active;
    const follow = active && drag.phase === 'dragging';
    const start = exposed(cell.motion.value, cell.masked);
    const tx = box.x - cell.origin.x;
    const ty = box.y - cell.origin.y;
    const size = cell.size?.value;
    const resize =
      size && (size.width !== box.width || size.height !== box.height);
    if (!resize && (follow || (start.tx === tx && start.ty === ty))) continue;

    tweens.push({
      cell,
      start,
      end: pose(tx, ty, active ? 10 : 0),
      follow,
      fromSize: resize ? size : undefined,
      endSize: resize ? { width: box.width, height: box.height } : undefined
    });
  }

  const instant = (tweens.length === 0 && before === after) || !frame.duration;
  if (instant) {
    rt.extent.value = after;
    draw(rt, frame, drag, tweens, 1);
    // On native stage inside a frame, including reduced-motion drops, so
    // animated prop mappers have a finalization point before publication.
    if (!frame.native || drag.phase !== 'settling') return done?.();
  }

  let first: number | undefined;

  function tick(now: number) {
    const current = rt.drag.value;
    if (
      current?.id !== drag.id ||
      current.step !== drag.step ||
      rt.frame.value?.revision !== frame.revision
    )
      return;
    if (instant) return done?.();
    first ??= now;
    const fraction = Math.min(1, Math.max(0, (now - first) / frame.duration));
    const p = 1 - (1 - fraction) ** 3;
    if (before !== after) rt.extent.value = before + (after - before) * p;
    draw(rt, frame, drag, tweens, p);
    if (fraction < 1) requestAnimationFrame(tick);
    else done?.();
  }

  requestAnimationFrame(tick);
}

export function stageMovedCells(frame: Frame, drag: Drag) {
  'worklet';
  for (let i = 0; i < frame.cells.length; i++) {
    const cell = frame.cells[i];
    // A recycled row has no matching relative host in the other collection.
    if (
      cell.slot.index === -3 ||
      (i === drag.active && frame.layout.tracks[drag.to!.section].viewport)
    )
      continue;
    const { tx, ty, z } = cell.motion.value;
    if (tx || ty) cell.motion.value = stage(tx, ty, cell.masked, z);
  }
}

export function clearCells(frame: Frame) {
  'worklet';
  for (const { origin, motion, size } of frame.cells) {
    const { tx, ty, x, y, z } = motion.value;
    if (tx || ty || x || y || z) motion.value = pose();
    if (
      size &&
      (size.value.width !== origin.width || size.value.height !== origin.height)
    ) {
      size.value = { width: origin.width, height: origin.height };
    }
  }
}
