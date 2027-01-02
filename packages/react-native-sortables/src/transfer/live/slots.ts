import type { Pose } from '../../motion/utils';
import type { Landing, Size } from '../core';
import { type Flow, type Model, rect } from '../layout';
import { sameSlot } from '../slotUtils';
import type { Rect, Slot } from '../types';

export type Placement = Rect & Slot & { virtual: boolean };
export type Positioned = Placement & { id: string };

export function landingFor(slot: Slot, landing?: Landing | null) {
  'worklet';
  return landing && sameSlot(slot, landing.from) ? landing : null;
}

// Reanimated subscribes to captured values even in branches that don't run.
// Stable null and number results keep untouched rows' style mappers asleep.
export function followScroll(
  slot: Pick<Placement, 'index' | 'virtual'>,
  source: number,
  offset: number,
  active: { motion: { readonly value: Pose }; size: { readonly value: Size } }
) {
  'worklet';
  if (!slot.virtual) return offset;
  if (slot.index !== source) return null;
  return { offset, motion: active.motion.value, size: active.size.value };
}

function placement(
  model: Model,
  home: Flow,
  section: number,
  index: number
): Positioned {
  const track = model.layout.tracks[section];
  return {
    ...rect(model.layout, home, { section, index }),
    section,
    index,
    virtual: index >= 0 && !!track.viewport,
    id: index < 0 ? 'header:' + track.key : 'item:' + model.keys[section][index]
  };
}

// The final section is virtual. Its header stays with the fixed grid.
export function fixedSlots(model: Model, home: Flow) {
  const { tracks } = model.layout;
  const entries: Positioned[] = [];
  for (let section = 0; section < tracks.length; section++) {
    entries.push(placement(model, home, section, -1));
    if (tracks[section].viewport) break;
    for (let index = 0; index < tracks[section].count; index++) {
      entries.push(placement(model, home, section, index));
    }
  }
  return entries;
}

export function virtualSlots(
  model: Model,
  home: Flow,
  mounted: readonly number[]
) {
  const section = model.layout.tracks.length - 1;
  const count = model.layout.tracks[section].count;
  const entries: Positioned[] = [];
  for (const index of mounted) {
    if (index >= 0 && index < count)
      entries.push(placement(model, home, section, index));
  }
  return entries.sort((a, b) => a.index - b.index);
}
