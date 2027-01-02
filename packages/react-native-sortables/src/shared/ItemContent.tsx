import React, { memo } from 'react';

import type { IndexedRenderer, ItemRenderer } from './types';

type Props<T> = {
  item: T;
  renderItem?: ItemRenderer<T>;
  renderItemWithIndex?: IndexedRenderer<T>;
  index?: number;
};

function Content<T>({
  item,
  index,
  renderItem,
  renderItemWithIndex
}: Props<T>) {
  if (renderItem) return <>{renderItem({ item })}</>;
  if (!renderItemWithIndex || index == null) {
    throw new Error(
      'Sortable content needs a renderer and its required inputs'
    );
  }
  return <>{renderItemWithIndex({ item, index })}</>;
}

// Keep invocation inside the memo boundary, including non-memoized user cards.
export const ItemContent = memo(Content) as typeof Content;
