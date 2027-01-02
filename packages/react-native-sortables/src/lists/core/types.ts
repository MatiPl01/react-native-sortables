import type { ReactNode, Ref } from 'react';
import type { ScrollViewProps, StyleProp, ViewStyle } from 'react-native';

import type { DragHandle, RenderProps, SortableProps } from '../../shared';
import type { TransferMove } from '../../shared/moveBetween';
import type { Phase } from './motion';

export type ListInspection = {
  phase: Phase | 'idle';
  fromIndex: number;
  toIndex: number;
  fromSection: number;
  toSection: number;
  activeTop: number | null;
  targetTop: number | null;
  scrollOffset: number;
  contentHeight: number;
  viewportHeight: number;
  mounted: number[];
  visible: number[];
  retained: number[];
};

export type ListHandle = Omit<DragHandle, 'inspect'> & {
  scrollToIndex(index: number, animated?: boolean): void;
  moveBy(deltaY: number): void;
  moveToSection(sectionIndex: number, localIndex: number): void;
  inspect(): ListInspection;
};

export type ListOptions = {
  ref?: Ref<ListHandle>;
  width?: number;
  height?: number;
  itemHeight: number;
  style?: StyleProp<ViewStyle>;
  onScroll?: ScrollViewProps['onScroll'];
  /** Keep a focused row raised after settlement until its input blurs. */
  protectFocus?: boolean;
  keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
  activationDelay?: number;
  dropDuration?: number;
  motionMode?: 'top' | 'transform';
  /** Stop holding the preview if the controlled owner leaves data unchanged. */
  decisionTimeout?: number;
  testID?: string;
};

export type ListProps<T> = SortableProps<T> & ListOptions;

// Only lists that need coordination with a native/recycler controller supply this.
export type ListController = {
  jump: (index: number, animated: boolean) => void;
  pending?: { defer: (command: () => void) => void; cancel: () => void };
};

export type Section<T> = { key: string; data: readonly T[] };
export type SectionChange<S> = TransferMove & { sections: S[] };
export type SectionListProps<
  T,
  S extends Section<T> = Section<T>
> = RenderProps<T> &
  ListOptions & {
    sections: readonly S[];
    headerHeight: number;
    keyExtractor: (item: T) => string;
    renderSectionHeader?: (info: { section: S }) => ReactNode;
    onDragEnd: (change: SectionChange<S>) => void;
  };
