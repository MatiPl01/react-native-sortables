// Every coordinate is physical, in the unscaled coordinate system of the grid.
export type Pose = {
  tx: number;
  ty: number;
  x: number;
  y: number;
  z: number;
};

export function pose(tx = 0, ty = 0, z = 0): Pose {
  'worklet';
  return { tx, ty, x: 0, y: 0, z };
}

// Only stage after the preview has settled at the exact predicted displacement.
// React toggles the mask when the real slot changes. Both sides of the toggle
// draw at the same point. Clearing the pose then leaves the real slot at rest.
export function stage(dx: number, dy: number, masked: boolean, z = 0): Pose {
  'worklet';
  return masked
    ? { tx: dx, ty: dy, x: -dx, y: -dy, z }
    : { tx: 0, ty: 0, x: dx, y: dy, z };
}

export function exposed(p: Pose, masked: boolean): Pose {
  'worklet';
  if (!p.x && !p.y) return p;
  return masked ? pose(p.tx, p.ty, p.z) : pose(p.tx + p.x, p.ty + p.y, p.z);
}

// Only interrupted drags need the old positions. Match a surviving view by
// its motion channel, so a newly mounted view never inherits an old offset.
export function indexByMotion<T>(cells: readonly { motion: T }[]) {
  'worklet';
  const indices = new Map<T, number>();
  for (let i = 0; i < cells.length; i++) indices.set(cells[i].motion, i);
  return indices;
}

export function margin(size: number) {
  'worklet';
  // Leave room to cross back even for very short rows or narrow neighbors.
  return Math.min(5, size / 4);
}

// Bias the midpoint comparison toward the current landing so that shifting
// a few pixels around the same boundary cannot keep reversing the order.
export function probe(
  value: number,
  current: number | undefined,
  size: number
) {
  'worklet';
  if (current == null) return value;
  const pad = margin(size);
  return value + Math.max(-pad, Math.min(pad, current - value));
}
