import { exposed, indexByMotion, pose } from '../../motion/utils';
import {
  entryFor,
  type Flow,
  flow,
  hit,
  insertion,
  predictWraps,
  rect,
  sectionAt
} from '../layout';
import { canMove, sameSlot } from '../slotUtils';
import type { Point, Slot } from '../types';
import { stopEdge, updateEdge } from './edge';
import { animate, clearCells, followFinger, stageMovedCells } from './motion';
import type { Drag, Frame, Runtime } from './runtime';

function clearList(rt: Runtime, frame: Frame, id: number) {
  'worklet';
  const list = rt.list;
  if (!list) return;
  if (list.landing) list.landing.value = null;
  if (list.sourceIndex.value >= 0) rt.preview(frame.revision, id, -1);
  stopEdge(list);
  list.sourceIndex.value = -1;
  list.insertAt.value = -1;
}

function reset(rt: Runtime, frame: Frame, id: number) {
  'worklet';
  clearCells(frame);
  clearList(rt, frame, id);
  rt.extent.value = 0;
  if (id && rt.retire) {
    // A delayed owner may accept after the viewport left the destination.
    // Keep a full viewport of slack for an incoming recycler binding.
    const drag = rt.drag.value;
    const to = drag?.to;
    const track = to && frame.layout.tracks[to.section];
    const height = to && drag.positions.bands[to.section].height;
    const y =
      to && track?.viewport && rt.list
        ? to.index * track.itemHeight - rt.list.offset.value
        : 0;
    rt.retire(
      id,
      !!track?.viewport &&
        !!height &&
        (y + track.itemHeight < -height || y > 2 * height)
    );
  }
  rt.drag.value = null;
}

export function begin(
  rt: Runtime,
  from: Slot,
  pointer?: Point,
  scrollBottom = 0
) {
  'worklet';
  const frame = rt.frame.value;
  if (!frame || rt.drag.value || !canMove(frame.layout.tracks, from, from))
    return 0;
  const track = frame.layout.tracks[from.section];
  const virtual = track.viewport;
  const active = frame.cells.findIndex(cell =>
    virtual ? cell.slot.index === -3 : sameSlot(cell.slot, from)
  );
  if (active < 0) return 0;

  const box = rect(
    frame.layout,
    frame.home,
    from,
    virtual ? rt.list!.offset.value : 0
  );
  const point = pointer ?? {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2
  };
  if (virtual) {
    const { top, height } = frame.home.bands[from.section];
    if (point.y < top || point.y >= top + height) return 0;
  }
  const id = rt.sequence.value + 1;
  const drag: Drag = {
    id,
    step: 0,
    active,
    scrollBottom,
    phase: 'dragging',
    from,
    to: from,
    range: virtual ? undefined : { first: from.index, last: from.index },
    wraps: predictWraps(frame.layout, from),
    positions: frame.home,
    anchor: {
      x: (point.x - box.x) / box.width,
      y: (point.y - box.y) / box.height
    }
  };
  rt.sequence.value = id;
  rt.drag.value = drag;
  rt.point.value = point;
  if (virtual) {
    rt.list!.sourceIndex.value = from.index;
    rt.list!.insertAt.value = from.index;
    rt.preview(frame.revision, id, from.index);
  }
  followFinger(rt, frame, drag);
  return id;
}

export function beginAt(
  rt: Runtime,
  pointer: Point,
  expected?: Slot,
  scrollBottom = 0
) {
  'worklet';
  const frame = rt.frame.value;
  if (!frame || rt.drag.value) return 0;
  const slot = hit(
    frame.layout,
    frame.home,
    pointer,
    rt.list?.offset.value ?? 0
  );
  // Scrolling can replace a row under a held finger without a data revision.
  return slot && (!expected || sameSlot(slot, expected))
    ? begin(rt, slot, pointer, scrollBottom)
    : 0;
}

function positionsFor(frame: Frame, drag: Drag, to: Slot) {
  'worklet';
  if (sameSlot(drag.from, to)) return frame.home;

  // In a uniform track the insertion index changes the permutation only.
  if (drag.to?.section === to.section && !frame.layout.tracks[to.section].wrap)
    return drag.positions;
  return flow(frame.layout, { from: drag.from, to }, frame.home);
}

// Keep every unfinished animation in the range, even on reversal. Once
// another section can move, subsequent crossings need the whole board.
function affectedRange(home: Flow, drag: Drag, to: Slot | null, next: Flow) {
  'worklet';
  if (!drag.range || to?.section !== drag.from.section) return;
  const before = home.bands[to.section];
  const after = next.bands[to.section];
  if (before.height !== after.height) return;

  const first = Math.min(drag.range.first, to.index);
  let last = Math.max(drag.range.last, to.index);

  // The items beyond the swap have the same widths in the same order.
  // Once one returns to its original position, so will the entire suffix.
  if (before.wrapped && after.wrapped) {
    while (last + 1 < after.count) {
      const old = before.wrapped[last + 1];
      const current = after.wrapped[last + 1];
      if (current.x === old.x && current.y === old.y) break;
      last++;
    }
  }
  return { first, last };
}

function hover(
  rt: Runtime,
  frame: Frame,
  drag: Drag,
  point: Point,
  to: Slot | null,
  byTouch: boolean,
  preview?: Flow
) {
  'worklet';
  const previous = rt.point.value;
  rt.point.value = point;
  let next = drag;

  if (!sameSlot(drag.to, to)) {
    const positions = to
      ? (preview ?? positionsFor(frame, drag, to))
      : frame.home;
    const entry =
      byTouch && to
        ? entryFor(
            frame.layout,
            drag,
            to,
            positions,
            point,
            rt.list?.offset.value ?? 0
          )
        : undefined;

    const range = affectedRange(frame.home, drag, to, positions);
    next = { ...drag, to, positions, entry, range, step: drag.step + 1 };
    animate(rt, frame, next);
  }

  const list = rt.list;
  if (list) {
    if (to && frame.layout.tracks[to.section].viewport) {
      list.insertAt.value = to.index;
      const { top, height } = next.positions.bands[to.section];
      if (byTouch) updateEdge(rt, next, previous, top, height);
      else stopEdge(list);
    } else {
      list.insertAt.value = to ? -1 : list.sourceIndex.value;
      stopEdge(list);
    }
  }
  followFinger(rt, frame, next);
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
  if (rt.list) {
    stopEdge(rt.list);
    const landing = rt.list.landing;
    if (landing?.value) {
      // Rebase a rejected proposal to the position the user is seeing now.
      const { motion } = frame.cells[drag.active];
      const p = motion.value;
      motion.value = {
        ...p,
        ty: p.ty + landing.value.offset - rt.list.offset.value
      };
      landing.value = null;
    }
    rt.list.insertAt.value = rt.list.sourceIndex.value;
  }
  animate(
    rt,
    frame,
    {
      ...drag,
      step: drag.step + 1,
      phase: 'rollback',
      positions: frame.home,
      to: null
    },
    () => reset(rt, frame, drag.id)
  );
}

export function moveAt(rt: Runtime, point: Point, id?: number) {
  'worklet';
  const frame = rt.frame.value;
  let drag = rt.drag.value;
  if (!frame || drag?.phase !== 'dragging' || (id != null && id !== drag.id))
    return;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y))
    return cancel(rt, id);
  const offset = rt.list?.offset.value ?? 0;
  if (drag.entry && drag.to) {
    const virtual = frame.layout.tracks[drag.to.section].viewport;
    if (point.y + (virtual ? offset : 0) <= drag.entry.reset) {
      drag = { ...drag, entry: undefined };
      rt.drag.value = drag;
    }
  }
  const to = insertion(frame.layout, drag, point, offset, frame.home);
  hover(rt, frame, drag, point, to === 'hold' ? drag.to : to, to !== 'hold');
}

export function moveTo(rt: Runtime, to: Slot) {
  'worklet';
  const frame = rt.frame.value;
  const drag = rt.drag.value;
  if (!frame || drag?.phase !== 'dragging') return;
  if (!canMove(frame.layout.tracks, drag.from, to)) {
    hover(rt, frame, drag, rt.point.value, null, false);
    return;
  }
  const positions = positionsFor(frame, drag, to);
  const viewport = frame.layout.tracks[to.section].viewport;
  const box = rect(
    frame.layout,
    positions,
    to,
    viewport ? rt.list!.offset.value : 0
  );
  const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const { top, height } = positions.bands[to.section];
  const visible = !viewport || (point.y >= top && point.y < top + height);
  hover(
    rt,
    frame,
    drag,
    visible ? point : rt.point.value,
    visible ? to : null,
    false,
    positions
  );
}

function propose(rt: Runtime, frame: Frame, drag: Drag) {
  'worklet';
  const to = drag.to;
  if (!to) return;
  rt.drag.value = { ...drag, phase: 'pending' };
  const landing = rt.list?.landing;
  if (landing?.value) landing.value = { ...landing.value, settled: true };
  const dispatch = () => {
    const current = rt.drag.value;
    if (current?.id === drag.id && current.phase === 'pending') {
      rt.request(frame.revision, drag.id, { from: drag.from, to });
    }
  };
  if (frame.native) {
    stageMovedCells(frame, drag);
    // Experimental barrier shared with the grid. A callback is not evidence
    // of a displayed frame. Tests inspect both directions independently.
    requestAnimationFrame(dispatch);
  } else dispatch();
}

export function release(rt: Runtime, id?: number, point?: Point) {
  'worklet';
  // An up event can cross a boundary without a preceding move. Keep a
  // stationary pointer's preview stable when a gap has just closed.
  if (point && (point.x !== rt.point.value.x || point.y !== rt.point.value.y))
    moveAt(rt, point, id);
  const frame = rt.frame.value;
  const drag = rt.drag.value;
  if (!frame || drag?.phase !== 'dragging' || (id != null && id !== drag.id))
    return;
  if (!drag.to || sameSlot(drag.from, drag.to)) {
    cancel(rt, id);
    return;
  }
  if (point) {
    // Both the animated board and the projected layout must contain the
    // release. Moving a header under a stationary pointer is not a new hit.
    const height = rt.extent.value || frame.home.height;
    if (point.y >= Math.min(height, drag.positions.height))
      return cancel(rt, id);
    // The preview can stay put while a disabled or full area moves under it.
    const section = sectionAt(frame.layout, drag.positions, point);
    if (
      section >= 0 &&
      section !== drag.to.section &&
      !canMove(frame.layout.tracks, drag.from, { section, index: 0 })
    )
      return cancel(rt, id);
  }
  if (rt.list) stopEdge(rt.list);
  const track = frame.layout.tracks[drag.to.section];
  const positions =
    track.wrap && drag.from.section === drag.to.section
      ? flow(frame.layout, { from: drag.from, to: drag.to })
      : drag.positions;
  if (rt.list?.landing && track.viewport) {
    // At release the card starts riding the target content. Keep animating
    // in the coordinates observed at release, even if the owner responds late.
    const offset = rt.list.offset.value;
    rt.list.landing.value = { from: drag.from, offset, settled: false };
    const y = drag.to.index * track.itemHeight;
    const lower =
      y + track.itemHeight - positions.bands[drag.to.section].height;
    if (y < offset || lower > offset)
      rt.list.requestOffset.value = y < offset ? y : lower;
  }
  const next: Drag = {
    ...drag,
    phase: 'settling',
    positions,
    step: drag.step + 1
  };
  animate(rt, frame, next, () => propose(rt, frame, next));
}

// The board handles every previewed binding, including keys whose final slot
// was unchanged. Per-row layout callbacks cannot cover this case.
export function install(rt: Runtime, frame: Frame | null, ack: number) {
  'worklet';
  const previous = rt.frame.value;
  const drag = rt.drag.value;
  rt.frame.value = frame;
  if (!frame) {
    if (previous && drag) reset(rt, previous, drag.id);
    return;
  }
  if (!previous || !drag || drag.phase === 'resetting') {
    reset(rt, frame, drag?.id ?? 0);
    return;
  }
  if (drag.phase === 'pending' && ack === drag.id) {
    // All list bindings refer to the committed data now.
    clearList(rt, frame, drag.id);
    rt.drag.value = { ...drag, phase: 'resetting' };
    const finish = () => {
      if (
        rt.frame.value?.revision === frame.revision &&
        rt.drag.value?.id === drag.id
      ) {
        reset(rt, frame, drag.id);
      }
    };
    if (frame.native) requestAnimationFrame(finish);
    else finish();
    return;
  }

  // An external revision won. Rebase surviving cells, never writing old
  // commands to a different owner. Recycled content has its own lifecycle.
  clearList(rt, frame, drag.id);
  const oldSlots = indexByMotion(previous.cells);
  for (const after of frame.cells) {
    const index = oldSlots.get(after.motion);
    if (index === undefined) continue;
    const before = previous.cells[index];
    if (before.slot.index === -3) continue;
    const old = exposed(before.motion.value, before.masked);
    after.motion.value = pose(
      before.origin.x + old.tx - after.origin.x,
      before.origin.y + old.ty - after.origin.y
    );
  }
  animate(
    rt,
    frame,
    {
      ...drag,
      active: -1,
      step: drag.step + 1,
      phase: 'rollback',
      to: null,
      positions: frame.home
    },
    () => reset(rt, frame, drag.id)
  );
}
