import type { Ref } from 'react';

import type { ItemRenderer } from '../../shared';
import { canMove } from '../slotUtils';
import type {
  Point,
  Slot,
  TransferBoardProps,
  TransferHandle,
  TransferSnapshot
} from '../types';

type Lane = {
  key: string;
  x: number;
  y: number;
  width: number;
  height: number;
  itemHeight: number;
  count: number;
  disabled: boolean;
  maxItems: number;
};

export type PairLayout = { lanes: Lane[]; duration: number };
export type PairSnapshot = TransferSnapshot & {
  preview: boolean;
  panes: {
    key: string;
    offset: number;
    mounted: number[];
    retained: number[];
  }[];
};
export type PairHandle = Omit<TransferHandle, 'inspect' | 'scrollTo'> & {
  scrollTo(index: number, sectionKey?: string): void;
  inspect(details?: boolean): PairSnapshot;
};
export type PairProps<T> = Omit<
  TransferBoardProps<T>,
  'ref' | 'getItemWidth' | 'renderItemWithIndex'
> & {
  ref?: Ref<PairHandle>;
  renderItem: ItemRenderer<T>;
  /** Decorative and non-interactive. Durable edits must live above the two scroll parents. */
  renderPreview: ItemRenderer<T>;
};

type Inputs<T> = Pick<
  PairProps<T>,
  'width' | 'headerHeight' | 'sectionGap' | 'sections' | 'keyExtractor'
>;

// Keep only the proof of uniqueness for a committed or permuted pair.
// Neither immutable array should keep the other alive.
const validated = new WeakMap<object, WeakMap<object, unknown>>();

export function rememberPair<T>(
  sections: Inputs<T>['sections'],
  extractor: Inputs<T>['keyExtractor']
) {
  const left = sections[0].data;
  let partners = validated.get(left);
  if (!partners) {
    partners = new WeakMap();
    validated.set(left, partners);
  }
  partners.set(sections[1].data, extractor);
}

export function pairLayout<T>(inputs: Inputs<T>, duration: number): PairLayout {
  const {
    width,
    headerHeight = 32,
    sectionGap = 12,
    sections,
    keyExtractor
  } = inputs;
  const w = (width - sectionGap) / 2;
  if (
    sections.length !== 2 ||
    sections[0].key === sections[1].key ||
    ![width, headerHeight, sectionGap, duration].every(
      n => Number.isFinite(n) && n >= 0
    ) ||
    w < 1
  ) {
    throw new Error(
      'PairTransferBoard requires two distinct panes with valid dimensions'
    );
  }
  const lanes = sections.map((s, i) => {
    const height = s.virtual?.height;
    const maxItems = s.maxItems ?? Number.MAX_SAFE_INTEGER;
    if (
      !height ||
      !Number.isFinite(height) ||
      !Number.isFinite(s.itemHeight) ||
      s.itemHeight <= 0 ||
      height < s.itemHeight ||
      s.columns !== 1 ||
      s.gap ||
      s.wrap ||
      !Number.isSafeInteger(maxItems) ||
      maxItems < 0
    ) {
      throw new Error(
        'Use a fixed row height, one column, no gaps and at least one visible row per pane'
      );
    }
    return {
      key: s.key,
      x: i * (w + sectionGap),
      y: headerHeight,
      width: w,
      height,
      itemHeight: s.itemHeight,
      count: s.data.length,
      disabled: !!s.disabled,
      maxItems
    };
  });

  // Changes to viewport geometry alone never invalidate item identities.
  const [left, right] = sections;
  if (validated.get(left.data)?.get(right.data) !== keyExtractor) {
    const keys = new Set<string>();
    for (const pane of sections)
      for (const item of pane.data) {
        const key = keyExtractor(item);
        if (typeof key !== 'string' || keys.has(key))
          throw new Error('PairTransferBoard needs unique string keys');
        keys.add(key);
      }
  }
  return { lanes, duration };
}

export function inGutter(layout: PairLayout, point: Point) {
  'worklet';
  const [left, right] = layout.lanes;
  return (
    point.x >= left.x + left.width &&
    point.x < right.x &&
    point.y >= left.y &&
    point.y < Math.min(left.y + left.height, right.y + right.height)
  );
}

export function pick(
  layout: PairLayout,
  point: Point,
  offsets: number[],
  from?: Slot
): Slot | null {
  'worklet';
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  for (let section = 0; section < 2; section++) {
    const lane = layout.lanes[section];
    const x = point.x - lane.x;
    const y = point.y - lane.y;
    if (x < 0 || x >= lane.width || y < 0 || y >= lane.height) continue;
    const row = Math.floor((offsets[section] + y) / lane.itemHeight);
    const last = lane.count - Number(from?.section === section);
    const slot = {
      section,
      index: from ? Math.max(0, Math.min(row, last)) : row
    };
    return canMove(layout.lanes, from ?? slot, slot) ? slot : null;
  }
  return null;
}

// While the owner decides, the list may keep scrolling. Present only the
// portion of the destination row inside its own viewport.
export function pendingBox(layout: PairLayout, to: Slot, offset: number) {
  'worklet';
  const lane = layout.lanes[to.section];
  const top = lane.y + to.index * lane.itemHeight - offset;
  const bottom = lane.y + lane.height;
  const y = Math.max(lane.y, Math.min(top, bottom));
  const height = Math.max(0, Math.min(top + lane.itemHeight, bottom) - y);
  return {
    x: lane.x,
    y,
    width: lane.width,
    height,
    inner: lane.itemHeight,
    shift: height ? top - y : 0
  };
}
