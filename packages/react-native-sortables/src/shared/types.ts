import type { ReactNode } from 'react';

export type ItemRenderer<T> = (info: { item: T }) => ReactNode;
export type IndexedRenderer<T> = (info: {
  item: T;
  index: number;
}) => ReactNode;

export type RenderProps<T> =
  | { renderItem: ItemRenderer<T>; renderItemWithIndex?: never }
  | { renderItem?: never; renderItemWithIndex: IndexedRenderer<T> };

export type OrderChange<T> = {
  data: T[];
  key: string;
  fromIndex: number;
  toIndex: number;
};

export type Position = { x: number; y: number };
export type DragPointer = { id: number; up?: Position };

export type SortableProps<T> = RenderProps<T> & {
  data: readonly T[];
  keyExtractor: (item: T) => string;
  onDragEnd: (change: OrderChange<T>) => void;
  activationDelay?: number;
  dropDuration?: number;
  testID?: string;
};

export type DragHandle = {
  begin(index: number): void;
  moveTo(index: number): void;
  release(): void;
  cancel(): void;
  drag(fromIndex: number, toIndex: number): void;
  inspect(): unknown;
};
