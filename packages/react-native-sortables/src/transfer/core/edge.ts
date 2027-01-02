import type { Point } from '../types';
import type { Drag, Passive, Runtime } from './runtime';

function velocity(y: number, height: number) {
  'worklet';
  if (y < 0 || y >= height) return 0;
  const zone = Math.min(64, height / 3);
  if (y < zone) return (y - zone) / zone;
  if (y > height - zone) return (y - height + zone) / zone;
  return 0;
}

export function stopEdge(list: Passive) {
  'worklet';
  list.edge.value = 0;
  if (list.dwell.value % 2) list.dwell.value++;
}

// Entering a virtual list from another section crosses its near edge on the
// way to the middle. Arm that edge only after a short pause. Approaching either
// edge from inside the list stays immediate.
export function updateEdge(
  rt: Runtime,
  drag: Drag,
  previous: Point,
  top: number,
  height: number
) {
  'worklet';
  const list = rt.list!;
  const y = rt.point.value.y;
  const speed = velocity(y - top, height);
  if (!speed) return stopEdge(list);
  const crossing = speed < 0 ? previous.y < top : previous.y >= top + height;
  const armed = list.dwell.value % 2 !== 0;
  if (!armed && (!crossing || drag.from.section === drag.to?.section)) {
    list.edge.value = speed;
    return;
  }
  if (armed) return;
  list.edge.value = 0;
  const ticket = list.dwell.value + 1;
  list.dwell.value = ticket;
  let anchor = y;
  let start: number | undefined;

  function tick(now: number) {
    const current = rt.drag.value;
    if (
      list.dwell.value !== ticket ||
      current?.id !== drag.id ||
      current.phase !== 'dragging'
    )
      return;
    const here = rt.point.value.y;
    const next = velocity(here - top, height);
    if (!next) return stopEdge(list);
    if (start == null || Math.abs(here - anchor) > 2) {
      start = now;
      anchor = here;
    }
    if (now - start < 90) requestAnimationFrame(tick);
    else {
      stopEdge(list);
      list.edge.value = next;
    }
  }

  requestAnimationFrame(tick);
}
