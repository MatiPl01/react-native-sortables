import type { Ref, RefObject } from 'react';
import type { View } from 'react-native';

import type { Pose } from '../motion/utils';
import type { DragHandle, SortableProps } from '../shared';
import type { Binding, Frame, Runtime } from './engine';

export type GridProps<T> = SortableProps<T> & {
  protectFocus?: boolean;
  columns: number;
  itemWidth: number;
  itemHeight: number;
  gap?: number;
  rtl?: boolean;
  mode?: 'handoff' | 'control';
  previewClock?: boolean;
  decisionTimeout?: number;
  ref?: Ref<GridHandle>;
};

type CellSnapshot = Pose & {
  key: string;
  masked: boolean;
  rect?: { x: number; y: number; width: number; height: number };
};

export type GridSnapshot = {
  revision: number;
  phase: string;
  fromIndex: number | null;
  toIndex: number | null;
  keys: readonly string[];
  cells?: CellSnapshot[];
};

export type GridHandle = Omit<DragHandle, 'inspect'> & {
  inspect(details?: boolean): GridSnapshot;
};

export type LiveCell = Binding & { node: RefObject<View | null> };
export type Registry = Map<string, LiveCell>;

export type SnapshotProps = {
  data: readonly unknown[];
  isProposal: (data: readonly unknown[], id: number) => boolean;
  active: Runtime['drag'];
  layout: Frame['layout'];
  driver: Frame['driver'];
  keys: readonly string[];
  registry: Registry;
  children: React.ReactNode;
};
