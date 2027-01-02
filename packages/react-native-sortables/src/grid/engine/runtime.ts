import type { SharedValue } from 'react-native-reanimated';

import type { Pose } from '../../motion/utils';
import type { Layout } from './geometry';

export type Binding = { motion: SharedValue<Pose>; masked: boolean };

export type Frame = {
  revision: number;
  layout: Layout;
  driver: 'relative' | 'web' | 'control';
  cells: Binding[];
  duration: number;
};

export type Drag = {
  id: number;
  from: number;
  to: number;
  // Include all previewed siblings, even when the pointer retraces its steps.
  low: number;
  high: number;
  phase: 'dragging' | 'settling' | 'pending' | 'resetting' | 'rollback';
};

export type Slide = { start: Pose; target: Pose; at?: number };
type Batch = { id: number; slides: Map<number, Slide> };
export type PreviewClock = SharedValue<Batch | null>;

export type Runtime = {
  clock?: PreviewClock;
  frame: SharedValue<Frame | null>;
  drag: SharedValue<Drag | null>;
  sequence: SharedValue<number>;
  displace: (motion: SharedValue<Pose>, target: Pose, duration: number) => void;
  request: (revision: number, id: number, from: number, to: number) => void;
};
