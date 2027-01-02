import type { ReactNode, Ref } from 'react';

import type { DragPointer, RenderProps } from '../shared';
import type { TransferMove } from '../shared/moveBetween';

export type Slot = { section: number; index: number };
export type Intent = { from: Slot; to: Slot };
export type Point = { x: number; y: number };
export type Rect = Point & { width: number; height: number };

export type Touch = DragPointer & {
  point: Point;
  slot: Slot;
  revision: number;
};

export type TransferSection<T> = {
  key: string;
  data: readonly T[];
  columns: number;
  itemHeight: number;
  gap?: number;
  label?: string;
  minRows?: number;
  disabled?: boolean;
  maxItems?: number;
  /** Wrap cards of varying widths supplied by getItemWidth. */
  wrap?: boolean;
  /** Supported only on the last section of TransferBoardWithList. */
  virtual?: { height: number };
};

export type TransferChange<T> = TransferMove & {
  sections: TransferSection<T>[];
};

export type TransferHandle = {
  begin(sectionKey: string, index: number): void;
  moveTo(sectionKey: string, index: number): void;
  moveAt(x: number, y: number): void;
  release(): void;
  cancel(): void;
  /** Center a row in the optional passive list before a long transfer. */
  scrollTo(index: number): void;
  drag(
    fromSection: string,
    fromIndex: number,
    toSection: string,
    toIndex: number
  ): void;
  inspect(details?: boolean): TransferSnapshot;
};

export type TransferSnapshot = {
  revision: number;
  phase: string;
  fromSection: string | null;
  toSection: string | null;
  fromIndex: number | null;
  toIndex: number | null;
  offset: number;
  cells?: Array<{
    id: string;
    masked: boolean;
    tx: number;
    ty: number;
    x: number;
    y: number;
    z: number;
    rect?: { x: number; y: number; width: number; height: number };
  }>;
};

export type TransferBoardProps<T> = RenderProps<T> & {
  ref?: Ref<TransferHandle>;
  width: number;
  sections: readonly TransferSection<T>[];
  keyExtractor: (item: T) => string;
  getItemWidth?: (item: T) => number;
  renderHeader?: (info: { section: TransferSection<T> }) => ReactNode;
  headerHeight?: number;
  sectionGap?: number;
  onDragEnd: (change: TransferChange<T>) => void;
  protectFocus?: boolean;
  activationDelay?: number;
  dropDuration?: number;
  decisionTimeout?: number;
  testID?: string;
};
