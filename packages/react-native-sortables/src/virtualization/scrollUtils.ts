export function shift(index: number, from: number, to: number) {
  'worklet';
  if (index === from) return 0;
  if (index > from && index <= to) return -1;
  if (index < from && index >= to) return 1;
  return 0;
}

export function edgeVelocity(y: number, height: number) {
  'worklet';
  if (height <= 0) return 0;
  const edge = Math.min(64, height / 3);
  const amount = Math.max(0, 1 - Math.min(y, height - y) / edge);
  return Math.min(1, amount * amount) * (y < height / 2 ? -1 : 1);
}

export function clampScroll(y: number, size: number, height: number) {
  'worklet';
  return Math.max(0, Math.min(size - height, y));
}

export function nextScroll(
  offset: number,
  speed: number,
  dt: number,
  size: number,
  height: number
) {
  'worklet';
  return clampScroll(offset + speed * 0.95 * Math.min(dt, 40), size, height);
}

// Keep the unrounded target across frames. Android rounds commands to whole
// pixels and reports offsets as Float32. A larger difference means the list
// scrolled independently, so resume from the actual position.
export function scrollStep(
  offset: number,
  speed: number,
  dt: number,
  size: number,
  height: number,
  scale: number,
  previous: number | null
) {
  'worklet';
  const tolerance = 1 / scale + Math.abs(offset) * 2 ** -23;
  const start =
    previous != null && Math.abs(previous - offset) <= tolerance
      ? previous
      : offset;
  const target = nextScroll(start, speed, dt, size, height);
  const next = clampScroll(Math.round(target * scale) / scale, size, height);
  return { target, next };
}
