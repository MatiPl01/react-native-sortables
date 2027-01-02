import { moveBetween, type TransferMove } from '../../shared/moveBetween';
import type { TransferBoardProps, TransferSection } from '../types';
import type { Layout, Track } from './geometry';

export type Model = {
  layout: Layout;
  // Remain in the React runtime. Neither data nor the virtual key set crosses to UI.
  keys: string[][];
};

// A resize can rebuild the section wrappers without changing any items.
// Index by the virtual array, then verify every immutable data array.
const validated = new WeakMap<
  readonly unknown[],
  {
    extractor: unknown;
    data: Array<readonly unknown[]>;
    keys: string[][];
  }
>();

export function rememberKeys<T>(
  sections: readonly TransferSection<T>[],
  extractor: (item: T) => string,
  keys: string[][]
) {
  const tail = sections[sections.length - 1];
  if (!tail?.virtual) return;
  validated.set(tail.data, {
    extractor,
    data: sections.map(s => s.data),
    keys
  });
}

export function rememberProposal<T>(
  model: Model,
  move: TransferMove,
  sections: TransferSection<T>[],
  keyExtractor: (item: T) => string
) {
  const tail = sections[sections.length - 1];
  if (!tail?.virtual) return;
  const keys = model.layout.tracks.map((track, i) => ({
    key: track.key,
    data: model.keys[i]
  }));
  const next = moveBetween(keys, move, key => key);
  if (next)
    rememberKeys(
      sections,
      keyExtractor,
      next.map(s => s.data)
    );
}

function valid(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error('TransferBoard: ' + message);
}

export function prepare<T>(
  props: Pick<
    TransferBoardProps<T>,
    | 'sections'
    | 'width'
    | 'keyExtractor'
    | 'headerHeight'
    | 'sectionGap'
    | 'getItemWidth'
  > & { boardHeight?: number }
): Model {
  const {
    sections,
    width,
    boardHeight,
    headerHeight = 32,
    sectionGap = 12,
    getItemWidth,
    keyExtractor
  } = props;
  valid(Number.isFinite(width) && width > 0, 'width must be positive');
  valid(
    boardHeight == null || (Number.isFinite(boardHeight) && boardHeight > 0),
    'board height must be positive'
  );
  valid(
    Number.isFinite(headerHeight) && headerHeight >= 0,
    'invalid header height'
  );
  valid(Number.isFinite(sectionGap) && sectionGap >= 0, 'invalid section gap');
  const wraps = sections.some(section => section.wrap);
  valid(
    !wraps || Boolean(getItemWidth),
    'wrapped sections require getItemWidth'
  );
  const tail = sections[sections.length - 1];
  const known = tail?.virtual ? validated.get(tail.data) : undefined;
  const reuse =
    !wraps &&
    known &&
    known.extractor === keyExtractor &&
    known.data.length === sections.length &&
    sections.every(
      (section, i) =>
        section.data === known.data[i] &&
        section.data.length === known.keys[i].length
    );
  const sectionKeys = new Set<string>();
  const seen = new Set<string>();
  const tracks: Track[] = [];
  const keys: string[][] = [];

  for (const section of sections) {
    const {
      key,
      columns,
      itemHeight,
      minRows = 1,
      gap = 0,
      maxItems = Number.MAX_SAFE_INTEGER
    } = section;
    valid(!sectionKeys.has(key), 'duplicate section ' + key);
    sectionKeys.add(key);
    valid(
      Number.isSafeInteger(columns) && columns > 0,
      'columns must be a positive integer'
    );
    valid(
      Number.isSafeInteger(minRows) && minRows > 0,
      'reserve at least one row'
    );
    valid(Number.isFinite(itemHeight) && itemHeight > 0, 'invalid row height');
    valid(
      Number.isFinite(gap) &&
        gap >= 0 &&
        columns + gap * (columns - 1) <= width,
      'columns and gaps exceed the board'
    );
    valid(Number.isSafeInteger(maxItems) && maxItems >= 0, 'invalid capacity');
    if (section.virtual) {
      valid(
        section === sections[sections.length - 1] &&
          !wraps &&
          columns === 1 &&
          gap === 0,
        'the virtual section must be last, one column, with no gaps or wrap mode'
      );
      valid(
        Number.isFinite(section.virtual.height) && section.virtual.height > 0,
        'invalid viewport height'
      );
    }
    const ids = reuse
      ? known.keys[keys.length]
      : new Array<string>(section.data.length);
    const widths = wraps ? ([] as number[]) : undefined;
    if (!reuse) {
      for (let i = 0; i < section.data.length; i++) {
        const item = section.data[i];
        const id = keyExtractor(item);
        if (typeof id !== 'string' || seen.has(id))
          throw new Error('TransferBoard: duplicate or invalid item key ' + id);
        seen.add(id);
        ids[i] = id;
        if (widths) {
          const cardWidth = getItemWidth!(item);
          valid(
            Number.isFinite(cardWidth) && cardWidth > 0,
            'invalid wrapped card width'
          );
          widths.push(Math.min(width, cardWidth));
        }
      }
    }
    keys.push(ids);
    tracks.push({
      key,
      columns,
      itemHeight,
      minRows,
      gap,
      maxItems,
      widths,
      wrap: !!section.wrap,
      count: section.data.length,
      disabled: !!section.disabled,
      viewport: section.virtual?.height ?? 0
    });
  }
  return {
    layout: { width, boardHeight, headerHeight, sectionGap, tracks },
    keys
  };
}

// A resize of the final viewport changes the board's extent but cannot shift
// the origin of any cell. A change to a column, gap or header can do both.
export function sameTracks(a: Layout, b: Layout) {
  return (
    a.width === b.width &&
    a.headerHeight === b.headerHeight &&
    a.sectionGap === b.sectionGap &&
    a.tracks.length === b.tracks.length &&
    b.tracks.every((track, i) => {
      const before = a.tracks[i];
      return (
        track.key === before.key &&
        track.itemHeight === before.itemHeight &&
        track.columns === before.columns &&
        track.gap === before.gap &&
        track.wrap === before.wrap &&
        track.minRows === before.minRows &&
        Boolean(track.viewport) === Boolean(before.viewport)
      );
    })
  );
}

// New arrays with the same keys and geometry do not acknowledge a proposal.
// Compare only on a React commit, never at reorder thresholds.
export function samePositions(a: Model, b: Model) {
  if (a === b) return true;
  if (JSON.stringify(a.layout) !== JSON.stringify(b.layout)) return false;
  return a.keys.every(
    (section, i) =>
      section === b.keys[i] || section.every((key, j) => key === b.keys[i][j])
  );
}
