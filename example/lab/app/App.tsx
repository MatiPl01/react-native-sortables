import React, { useCallback, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View
} from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import {
  SafeAreaProvider,
  useSafeAreaInsets
} from 'react-native-safe-area-context';

import type { Fixture, Route } from './catalog';
import { initial, isBoard, isList, titles } from './catalog';
import { Example } from './Examples';
import type { Change } from './telemetry';

const listRoutes = ['flat', 'section', 'flash', 'legend'] as const;
const workspace = ['grid', 'flat', 'board'] as const;
const names = { grid: 'Grid', flat: 'Lists', board: 'Transfers' };
const boardRoutes = ['board', 'live', 'pair'] as const;
const gridSizes = [6, 12, 100] as const;
const listSizes = [48, 10_000, 100_000] as const;
const buttonText = (r: Route) => titles[r];
const sizeText = (n: number) => n.toLocaleString('en-US');
const keyboardWeb = Platform.OS === 'web';

function Switch<T extends number | string>({
  choices,
  current,
  label,
  select,
  inverse
}: {
  choices: readonly T[];
  current: T;
  label: (value: T) => string;
  select: (value: T) => void;
  inverse?: boolean;
}) {
  return (
    <View style={[s.switch, inverse && s.bar]}>
      {choices.map(v => (
        <Pressable
          key={v}
          testID={'choose-' + v}
          accessibilityRole='button'
          accessibilityState={{ selected: v === current }}
          onPress={() => select(v)}
          style={[s.pill, v === current && (inverse ? s.dark : s.active)]}>
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.75}
            style={[
              s.pillText,
              v === current && (inverse ? s.lightText : s.bold)
            ]}>
            {label(v)}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function Workshop() {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const width = Math.floor(Math.min(438, w - 36));
  const compact = h - insets.top - insets.bottom < 675;
  const top = keyboardWeb && h > 750 ? 32 : compact ? 6 : 10;
  const bottom = Math.max(insets.bottom, 12);
  const [fixture, choose] = useState<Fixture>(initial);
  const [generation, reset] = useState(0);
  const [change, notify] = useState<Change>();
  const jump = useRef<((index: number) => void) | null>(null);
  const route = fixture.route;
  const group = isList(route) ? 'flat' : isBoard(route) ? 'board' : 'grid';
  const hasSize = route !== 'board';
  const height = Math.floor(
    Math.min(
      538,
      h - insets.top - top - bottom - (hasSize ? 270 : 226) + (compact ? 72 : 0)
    )
  );

  const select = useCallback((target: Route, count?: number) => {
    choose({
      route: target,
      count: count ?? (target === 'grid' ? 12 : target === 'board' ? 8 : 48)
    });
    reset(n => n + 1);
    notify(undefined);
  }, []);

  return (
    <View
      style={[s.page, { paddingTop: insets.top + top, paddingBottom: bottom }]}>
      <View style={[s.content, { width }]}>
        <View style={s.top}>
          <View style={s.brand}>
            <View style={s.mark}>
              <View style={[s.block, { height: 11 }]} />
              <View
                style={[s.block, { height: 18, backgroundColor: '#ED8C52' }]}
              />
              <View style={[s.block, { height: 14 }]} />
            </View>
            <Text style={s.brandText}>Sortables</Text>
            <Text style={s.badge}>v2 lab</Text>
          </View>
          <Pressable
            testID='reset'
            accessibilityRole='button'
            onPress={() => select(route, fixture.count)}
            hitSlop={8}>
            <Text style={s.reset}>Reset</Text>
          </Pressable>
        </View>
        {compact ? (
          <View style={{ height: 10 }} />
        ) : (
          <>
            <Text style={s.title}>Show day</Text>
            <Text style={s.subtitle}>
              {group === 'board'
                ? 'Drag a task between teams.'
                : group === 'flat'
                  ? 'Hold to sort. Drag to an edge to scroll.'
                  : 'Hold a task to drag it. Tap a box to mark it done.'}
            </Text>
          </>
        )}
        <Switch
          choices={workspace}
          label={v => names[v]}
          current={group}
          select={r => select(r)}
          inverse
        />
        {group === 'flat' ? (
          <Switch
            choices={listRoutes}
            label={buttonText}
            current={route}
            select={r => select(r, fixture.count)}
          />
        ) : group === 'board' ? (
          <Switch
            choices={boardRoutes}
            label={buttonText}
            current={route}
            select={r => select(r)}
          />
        ) : (
          <View style={s.heading}>
            <Text style={s.section}>Priority order</Text>
            <Text style={s.count}>{fixture.count} tasks</Text>
          </View>
        )}
        {hasSize && (
          <View style={s.cap}>
            <Text style={s.capText}>
              {route === 'grid'
                ? 'Grid size'
                : route === 'pair'
                  ? 'Per list'
                  : 'Queue'}
            </Text>
            <Switch
              choices={route === 'grid' ? gridSizes : listSizes}
              current={fixture.count}
              label={sizeText}
              select={n => select(route, n)}
            />
          </View>
        )}
        <View
          testID='stage'
          style={[s.stage, { height: Math.max(height, 248) }]}>
          <Example
            key={generation}
            fixture={fixture}
            width={width}
            height={Math.max(height, 248)}
            onChange={notify}
            jump={jump}
          />
        </View>
        <View style={s.footer}>
          <View style={s.dot} />
          <Text style={s.note} numberOfLines={1} testID='last-change'>
            {change
              ? 'Task #' +
                (Number(change.key) + 1) +
                '   ·   ' +
                (change.fromSection ?? '') +
                ' ' +
                (change.fromIndex + 1) +
                ' → ' +
                (change.toSection ?? '') +
                ' ' +
                (change.toIndex + 1)
              : 'Ready to sort'}
          </Text>
          {(group === 'flat' || (group === 'board' && hasSize)) && (
            <View style={s.jumps}>
              {(['Start', 'Middle', 'End'] as const).map((text, index) => (
                <Pressable
                  testID={'jump-' + index}
                  accessibilityRole='button'
                  onPress={() => jump.current?.(index / 2)}
                  style={s.jump}
                  key={text}>
                  <Text style={s.jumpText}>{text}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={s.root}>
      <SafeAreaProvider>
        <Workshop />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#F7F9F6' },
  page: { flex: 1, alignItems: 'center', backgroundColor: '#F7F9F6' },
  content: { alignSelf: 'center' },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 30
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  mark: {
    height: 20,
    flexDirection: 'row',
    gap: 2,
    alignItems: 'center',
    transform: [{ rotate: '15deg' }]
  },
  block: { width: 5, borderRadius: 3, backgroundColor: '#2C6653' },
  brandText: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: '#1E4035'
  },
  badge: {
    fontSize: 11,
    fontWeight: '600',
    color: '#376652',
    backgroundColor: '#DFEDE3',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: 'hidden'
  },
  reset: { fontSize: 14, color: '#245744', fontWeight: '600' },
  title: {
    fontSize: 32,
    lineHeight: 39,
    fontWeight: '800',
    letterSpacing: -1.3,
    color: '#142E23',
    marginTop: 10
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: '#586E63',
    marginTop: 2,
    marginBottom: 15
  },
  switch: {
    height: 34,
    flexDirection: 'row',
    gap: 3,
    alignItems: 'stretch',
    flexGrow: 1
  },
  bar: {
    height: 42,
    backgroundColor: '#E8EDE7',
    borderRadius: 13,
    padding: 3,
    marginBottom: 8
  },
  pill: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 10
  },
  active: { backgroundColor: '#DFECE2' },
  dark: { backgroundColor: '#174B39' },
  pillText: { fontWeight: '500', fontSize: 13, color: '#53685F' },
  lightText: { color: '#FFFFFF', fontWeight: '700' },
  bold: { fontWeight: '700', color: '#1B4F38' },
  cap: { height: 40, flexDirection: 'row', alignItems: 'center', gap: 14 },
  capText: { fontSize: 12, color: '#697970', fontWeight: '500', width: 68 },
  heading: {
    height: 34,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  section: { fontSize: 15, fontWeight: '700', color: '#233B30' },
  count: { fontSize: 12, color: '#6F7F76' },
  stage: { marginTop: 9, alignItems: 'center', flexShrink: 0 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 32 },
  note: { fontSize: 12, color: '#536B5E', flex: 1 },
  jumps: { flexDirection: 'row', alignItems: 'center' },
  jump: { paddingHorizontal: 6, paddingVertical: 7 },
  jumpText: { fontWeight: '600', color: '#245744', fontSize: 12 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#519875' }
});
