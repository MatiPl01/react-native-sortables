import React, {
  memo,
  type ReactNode,
  useCallback,
  useMemo,
  useState
} from 'react';
import { SectionList } from 'react-native';

import { moveBetween } from '../../../shared/moveBetween';
import {
  createWindow,
  type Drag,
  itemLayout,
  layout,
  ListFrame,
  renderScrollComponent,
  type Section,
  type SectionListProps,
  slot,
  SlotView,
  tapPolicy
} from '../../core';

function Header<S>({
  section,
  render
}: {
  section: S;
  render?: (info: { section: S }) => ReactNode;
}) {
  return <>{render?.({ section })}</>;
}
const SectionHeader = memo(Header) as typeof Header;

export function SortableSectionList<T, S extends Section<T> = Section<T>>(
  props: SectionListProps<T, S>
) {
  const {
    sections,
    headerHeight,
    itemHeight,
    keyExtractor,
    renderSectionHeader,
    onDragEnd,
    onScroll
  } = props;
  const [registry] = useState(createWindow);

  const geometry = useMemo(
    () =>
      layout(
        sections.map(section => section.data.length),
        itemHeight,
        headerHeight
      ),
    [sections, itemHeight, headerHeight]
  );

  const indices = useMemo(() => {
    const keys = new Map(
      sections.map((section, index) => [section.key, index])
    );
    if (keys.size !== sections.length)
      throw new Error('SortableSectionList needs unique section keys');
    return keys;
  }, [sections]);

  const render = useCallback(
    ({ index, section }: { index: number; section: S }) => (
      <SlotView
        registry={registry}
        index={geometry.starts[indices.get(section.key)!] + index}
        height={itemHeight}
      />
    ),
    [geometry, indices, registry, itemHeight]
  );

  const renderHeader = useCallback(
    ({ section }: { section: S }) => (
      <SlotView
        registry={registry}
        index={-1 - indices.get(section.key)!}
        height={headerHeight}
      />
    ),
    [registry, indices, headerHeight]
  );

  const getItemLayout = useCallback(
    (_: unknown, index: number) => itemLayout(geometry, index),
    [geometry]
  );

  const commit = useCallback(
    ({ from, to }: Drag) => {
      const source = sections[from.section];
      const destination = sections[to.section];
      const move = {
        key: keyExtractor(source.data[from.row]),
        fromSection: source.key,
        fromIndex: from.row,
        toSection: destination.key,
        toIndex: to.row
      };
      const next = moveBetween(sections, move, keyExtractor);
      if (next || (from.index === to.index && from.section === to.section)) {
        onDragEnd({ ...move, sections: next ?? (sections as S[]) });
      }
    },
    [keyExtractor, onDragEnd, sections]
  );

  const header = useCallback(
    (index: number) => {
      const section = sections[index];
      return {
        key: section.key,
        node: <SectionHeader section={section} render={renderSectionHeader} />
      };
    },
    [sections, renderSectionHeader]
  );

  const itemAt = useCallback(
    (index: number) => {
      const point = slot(geometry, index);
      return sections[point.section].data[point.row];
    },
    [geometry, sections]
  );

  return (
    <ListFrame<T>
      {...props}
      registry={registry}
      geometry={geometry}
      identity={sections}
      commit={commit}
      header={header}
      itemAt={itemAt}>
      <SectionList<T, S>
        sections={sections}
        keyExtractor={keyExtractor}
        renderItem={render}
        renderSectionHeader={renderHeader}
        renderScrollComponent={renderScrollComponent}
        getItemLayout={getItemLayout}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps={tapPolicy(props)}
        onScroll={onScroll}
        initialNumToRender={14}
        windowSize={5}
      />
    </ListFrame>
  );
}
