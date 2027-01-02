import type { SharedValue } from 'react-native-reanimated';

import type { Pose } from '../../motion/utils';
import type { Flow, Layout, Selection } from '../layout';
import type { Intent, Point, Rect, Slot } from '../types';

export type Size = { width: number; height: number };
export type Signals = { motion: SharedValue<Pose>; size?: SharedValue<Size> };

export type Cell = Signals & {
  slot: Slot;
  origin: Rect;
  masked: boolean;
};

export type Frame = {
  revision: number;
  layout: Layout;
  home: Flow;
  cells: Cell[];
  native: boolean;
  duration: number;
};

export type Drag = Selection & {
  id: number;
  step: number;
  phase: 'dragging' | 'settling' | 'pending' | 'resetting' | 'rollback';
  active: number;
  scrollBottom: number;
  // Only while a local reorder leaves all other sections in place.
  range?: { first: number; last: number };
};

export type Passive = {
  landing?: SharedValue<Landing | null>;
  offset: SharedValue<number>;
  edge: SharedValue<number>;
  dwell: SharedValue<number>;
  sourceIndex: SharedValue<number>;
  insertAt: SharedValue<number>;
  requestOffset: SharedValue<number>;
};

export type Landing = { from: Slot; offset: number; settled: boolean };

export type Runtime = {
  frame: SharedValue<Frame | null>;
  drag: SharedValue<Drag | null>;
  point: SharedValue<Point>;
  extent: SharedValue<number>;
  sequence: SharedValue<number>;
  list: Passive | null;
  request: (revision: number, id: number, intent: Intent) => void;
  preview: (revision: number, id: number, index: number) => void;
  retire?: (id: number, distant: boolean) => void;
};
