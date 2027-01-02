export const routes = [
  'grid',
  'flat',
  'section',
  'flash',
  'legend',
  'board',
  'mixed',
  'live',
  'pair'
] as const;
export type Route = (typeof routes)[number];
export const titles: Record<Route, string> = {
  grid: 'Grid',
  flat: 'FlatList',
  section: 'SectionList',
  flash: 'FlashList',
  legend: 'LegendList',
  board: 'Board',
  mixed: 'Preview',
  live: 'Grid + list',
  pair: 'Two lists'
};
export type Fixture = {
  route: Route;
  count: number;
  columns?: number;
  rtl?: boolean;
  mode?: 'handoff' | 'control';
  previewClock?: boolean;
  motionMode?: 'top' | 'transform';
  decision?: 'accept' | 'delay' | 'ignore' | 'replace';
  duration?: number;
  delay?: number;
  indexed?: boolean;
  editable?: boolean;
  editorKey?: number;
  protectFocus?: boolean;
  traceColor?: boolean;
  nestedTap?: boolean;
  timeout?: number;
  emptyRight?: boolean;
  compact?: boolean;
};
export type Bucket = { key: string; data: readonly number[]; label?: string };
export const initial: Fixture = { route: 'grid', count: 12 };
export const isBoard = (r: Route) =>
  r === 'board' || r === 'mixed' || r === 'live' || r === 'pair';
export const isList = (r: Route) => r !== 'grid' && !isBoard(r);
export const keyExtractor = (id: number) => String(id);
export function makeData(count: number, start = 0) {
  return Array.from({ length: count }, (_, i) => i + start);
}
export function makeSections(n: number): Bucket[] {
  const size = Math.ceil(n / 2);
  return [
    { key: 'today', label: 'Today', data: makeData(size) },
    { key: 'later', label: 'Later', data: [] },
    { key: 'next', label: 'Next week', data: makeData(n - size, size) }
  ];
}
export const metrics = {
  row: 62,
  header: 34,
  gap: 8,
  tile: 92,
  boardHeader: 28,
  boardGap: 10
};

export function cardName(id: number) {
  const titles = [
    'Sound check',
    'Stage lights',
    'Final edit',
    'Print passes',
    'Mix review',
    'Set design',
    'Call crew',
    'Set timings',
    'Rehearsal',
    'Crew dinner',
    'Photo wall',
    'Doors open'
  ];
  return titles[id % titles.length];
}
export const categories = [
  { name: 'Audio', ink: '#285642', fill: '#D4ECDD' },
  { name: 'Venue', ink: '#793C29', fill: '#F8DECE' },
  { name: 'Studio', ink: '#494C87', fill: '#E1E3FC' },
  { name: 'Crew', ink: '#765413', fill: '#FBEBC1' }
];
export function layoutFor(
  { route, count, columns }: Fixture,
  width: number,
  height: number
) {
  const cols =
    columns ?? (count <= 8 ? 2 : count <= 15 ? 3 : Math.ceil(Math.sqrt(count)));
  const gap = count > 30 ? 2 : metrics.gap;
  const w = Math.floor((width - (cols - 1) * gap) / cols);
  const rows = Math.ceil(count / cols);
  const h = Math.min(
    count <= 8 ? 110 : metrics.tile,
    Math.floor((height - (rows - 1) * gap) / rows)
  );
  return {
    cols,
    gap,
    w,
    h: Math.max(12, h),
    width: isList(route) ? width : w * cols + gap * (cols - 1)
  };
}
