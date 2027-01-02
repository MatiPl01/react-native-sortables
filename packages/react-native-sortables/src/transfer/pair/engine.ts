import type { SharedValue } from 'react-native-reanimated';

import { clampScroll, edgeVelocity } from '../../virtualization/scrollUtils';
import { canMove, sameSlot } from '../slotUtils';
import type { Intent, Point, Rect, Slot } from '../types';
import { inGutter, type PairLayout, pick } from './model';

type Drag = {
  id: number;
  phase: 'dragging' | 'settling' | 'pending' | 'rollback';
  from: Slot;
  to: Slot | null;
  anchor: Point;
  scripted: boolean;
};

export type Pane = {
  offset: SharedValue<number>;
  edge: SharedValue<number>;
  jump: SharedValue<number>;
};
export type Frame = PairLayout & { revision: number };
export type Runtime = {
  frame: SharedValue<Frame | null>;
  panes: Pane[];
  sequence: SharedValue<number>;
  drag: SharedValue<Drag | null>;
  point: SharedValue<Point>;
  box: SharedValue<Rect>;
  held: SharedValue<string | null>;
  lift(revision: number, id: number, from: Slot): void;
  publish(revision: number, id: number, move: Intent): void;
  retire(id: number): void;
};

export function hit(rt: Runtime, point: Point, from?: Slot) {
  'worklet';
  const frame = rt.frame.value;
  return (
    frame &&
    pick(
      frame,
      point,
      [rt.panes[0].offset.value, rt.panes[1].offset.value],
      from
    )
  );
}

function stop(rt: Runtime) {
  'worklet';
  for (const pane of rt.panes) pane.edge.value = 0;
}

export function install(rt: Runtime, frame: Frame | null) {
  'worklet';
  const drag = rt.drag.value;
  rt.frame.value = frame;
  if (!drag) return;
  stop(rt);
  rt.held.value = null;
  rt.drag.value = null;
  rt.retire(drag.id);
}

export function begin(rt: Runtime, from: Slot, pointer?: Point) {
  'worklet';
  const f = rt.frame.value;
  if (!f || rt.drag.value || !canMove(f.lanes, from, from)) return 0;
  const lane = f.lanes[from.section];
  const y =
    lane.y + from.index * lane.itemHeight - rt.panes[from.section].offset.value;
  const point = pointer ?? {
    x: lane.x + lane.width / 2,
    y: y + lane.itemHeight / 2
  };
  if (!sameSlot(hit(rt, point), from)) return 0;
  const id = ++rt.sequence.value;
  rt.drag.value = {
    id,
    from,
    to: from,
    phase: 'dragging',
    scripted: false,
    anchor: {
      x: (point.x - lane.x) / lane.width,
      y: (point.y - y) / lane.itemHeight
    }
  };
  rt.point.value = point;
  rt.box.value = { x: lane.x, y, width: lane.width, height: lane.itemHeight };
  rt.lift(f.revision, id, from);
  return id;
}

function hover(
  rt: Runtime,
  f: Frame,
  d: Drag,
  point: Point,
  over: Slot | null,
  scripted: boolean
) {
  'worklet';
  // Keep the insertion slot between panes. Only hovering a pane can scroll it.
  const to = !scripted && !over && inGutter(f, point) ? d.to : over;
  const lane = f.lanes[to?.section ?? d.from.section];
  rt.point.value = point;
  rt.box.value = {
    x: point.x - lane.width * d.anchor.x,
    y: point.y - lane.itemHeight * d.anchor.y,
    width: lane.width,
    height: lane.itemHeight
  };
  if (!sameSlot(d.to, to) || scripted !== d.scripted)
    rt.drag.value = { ...d, to, scripted };
  for (let i = 0; i < 2; i++) {
    rt.panes[i].edge.value =
      !scripted && i === over?.section
        ? edgeVelocity(point.y - lane.y, lane.height)
        : 0;
  }
}

export function jump(rt: Runtime, to: Slot) {
  'worklet';
  const lane = rt.frame.value?.lanes[to.section];
  if (
    !lane ||
    !Number.isInteger(to.index) ||
    to.index < 0 ||
    to.index > lane.count
  )
    return;
  const height =
    (lane.count + Number(to.index === lane.count)) * lane.itemHeight;
  const offset = clampScroll(
    (to.index + 0.5) * lane.itemHeight - lane.height / 2,
    height,
    lane.height
  );
  rt.panes[to.section].jump.value = offset;
  return offset;
}

export function moveTo(rt: Runtime, to: Slot) {
  'worklet';
  const f = rt.frame.value;
  const d = rt.drag.value;
  if (!f || d?.phase !== 'dragging') return;
  if (!canMove(f.lanes, d.from, to))
    return hover(rt, f, d, rt.point.value, null, true);
  const lane = f.lanes[to.section];
  let y = to.index * lane.itemHeight - rt.panes[to.section].offset.value;
  if (y < 0 || y + lane.itemHeight > lane.height)
    y = to.index * lane.itemHeight - jump(rt, to)!;
  hover(
    rt,
    f,
    d,
    {
      x: lane.x + d.anchor.x * lane.width,
      y: lane.y + y + d.anchor.y * lane.itemHeight
    },
    to,
    true
  );
}

function settle(rt: Runtime, f: Frame, d: Drag) {
  'worklet';
  const start = rt.box.value;
  const target = d.to ?? d.from;
  const lane = f.lanes[target.section];
  const pane = rt.panes[target.section];
  let first: number | undefined;

  function tick(now: number) {
    const current = rt.drag.value;
    if (
      current?.id !== d.id ||
      current.phase !== d.phase ||
      rt.frame.value?.revision !== f.revision
    )
      return;
    first ??= now;
    const elapsed = f.duration ? Math.min(1, (now - first) / f.duration) : 1;
    const r = (1 - elapsed) ** 3;
    const raw = target.index * lane.itemHeight - pane.offset.value;
    const y =
      lane.y + Math.max(0, Math.min(lane.height - lane.itemHeight, raw));
    rt.box.value = {
      x: lane.x + r * (start.x - lane.x),
      y: y + r * (start.y - y),
      width: lane.width,
      height: lane.itemHeight + r * (start.height - lane.itemHeight)
    };
    // Both engines can clamp a jump to the pre-insertion content height.
    // Keep the preview in place until the new footer actually scrolls into
    // view. Never publish an invisible append if the receiver cannot scroll.
    if (
      d.to &&
      target.index === lane.count &&
      raw + lane.itemHeight > lane.height + 1
    ) {
      if (now - first >= f.duration + 1000) {
        pane.jump.value = -1;
        return install(rt, f);
      }
      pane.jump.value = (lane.count + 1) * lane.itemHeight - lane.height;
      return requestAnimationFrame(tick);
    }
    if (elapsed < 1) return requestAnimationFrame(tick);
    if (!d.to) return install(rt, f);
    rt.drag.value = { ...d, phase: 'pending' };
    rt.publish(f.revision, d.id, { from: d.from, to: d.to });
  }

  requestAnimationFrame(tick);
}

// A rapid release can beat React mounting the decorative preview. Never hide
// the source or advance the drop until the preview acknowledges its mount.
export function ready(rt: Runtime, id: number, key: string) {
  'worklet';
  const f = rt.frame.value;
  const d = rt.drag.value;
  if (!f || d?.id !== id || rt.held.value !== null) return;
  rt.held.value = key;
  if (d.phase === 'settling') settle(rt, f, d);
}

// Worklets capture cancel at initialization, so define it before its callers.
export function cancel(rt: Runtime, id?: number) {
  'worklet';
  const f = rt.frame.value;
  const d = rt.drag.value;
  if (!f || !d || (id != null && id !== d.id) || d.phase === 'rollback') return;
  stop(rt);
  if (rt.held.value === null) return install(rt, f);
  if (d.phase === 'pending' && d.to) {
    const lane = f.lanes[d.to.section];
    const y =
      d.to.index * lane.itemHeight - rt.panes[d.to.section].offset.value;
    rt.box.value = {
      ...rt.box.value,
      y: lane.y + Math.max(0, Math.min(y, lane.height - lane.itemHeight))
    };
  }
  const next: Drag = { ...d, to: null, phase: 'rollback' };
  rt.drag.value = next;
  settle(rt, f, next);
}

export function moveAt(rt: Runtime, point: Point, id?: number) {
  'worklet';
  const f = rt.frame.value;
  const d = rt.drag.value;
  if (!f || d?.phase !== 'dragging' || (id != null && id !== d.id)) return;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y))
    return cancel(rt, id);
  hover(rt, f, d, point, hit(rt, point, d.from), false);
}

export function release(rt: Runtime, id?: number, point?: Point) {
  'worklet';
  if (point && (point.x !== rt.point.value.x || point.y !== rt.point.value.y))
    moveAt(rt, point, id);
  const f = rt.frame.value;
  const d = rt.drag.value;
  if (!f || d?.phase !== 'dragging' || (id != null && id !== d.id)) return;
  if (!d.to || sameSlot(d.from, d.to)) return cancel(rt, id);
  stop(rt);
  const lane = f.lanes[d.to.section];
  const offset = rt.panes[d.to.section].offset.value;
  const top = d.to.index * lane.itemHeight;
  // Reveal partial edge slots before reducing the overlay to a clipped list row.
  if (
    !d.scripted &&
    (top < offset || top + lane.itemHeight > offset + lane.height)
  ) {
    rt.panes[d.to.section].jump.value =
      top < offset ? top : top + lane.itemHeight - lane.height;
  }
  const next: Drag = { ...d, phase: 'settling' };
  rt.drag.value = next;
  if (rt.held.value !== null) settle(rt, f, next);
}

export function run(rt: Runtime, move: Intent) {
  'worklet';
  const id = begin(rt, move.from);
  if (!id) return;
  moveTo(rt, move.to);
  release(rt, id);
}
