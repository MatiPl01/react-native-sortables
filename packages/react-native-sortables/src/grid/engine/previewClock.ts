import { pose, type Pose } from '../../motion/utils';
import type { PreviewClock, Runtime, Slide } from './runtime';

// The UI runtime owns this queue. One short-lived callback drives all the
// displaced siblings, and revisiting a slot retargets its existing slide.
export function queueSlide(
  rt: Runtime,
  clock: PreviewClock,
  id: number,
  index: number,
  target: Pose
) {
  'worklet';
  const frame = rt.frame.value!;
  const start = frame.cells[index].motion.value;
  const active = clock.value;
  if (active?.id === id) {
    active.slides.set(index, { start, target });
    return;
  }
  const slides = new Map<number, Slide>();
  slides.set(index, { start, target });
  clock.value = { id, slides };

  function tick(now: number) {
    const drag = rt.drag.value;
    if (clock.value?.id !== id) return;
    if (
      drag?.id !== id ||
      drag.phase !== 'dragging' ||
      rt.frame.value?.revision !== frame.revision
    ) {
      clock.value = null;
      return;
    }

    slides.forEach((s, i) => {
      s.at ??= now;
      const t = Math.min(1, Math.max(0, (now - s.at) / frame.duration));
      // Match the quadratic in-out timing used by withTiming.
      const p = t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
      frame.cells[i].motion.value =
        t === 1
          ? s.target
          : pose(
              s.start.tx + (s.target.tx - s.start.tx) * p,
              s.start.ty + (s.target.ty - s.start.ty) * p
            );
      if (t === 1) slides.delete(i);
    });

    if (slides.size) requestAnimationFrame(tick);
    else clock.value = null;
  }

  requestAnimationFrame(tick);
}
