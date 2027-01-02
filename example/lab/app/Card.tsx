import React, { useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { cardName, categories } from './catalog';
import type { Probe } from './telemetry';

type Props = {
  id: number;
  layout: 'tile' | 'row' | 'chip' | 'tiny';
  probe?: Probe;
  index?: number;
  editable?: boolean;
  completion?: { value: boolean; toggle: () => void };
};

// Intentionally un-memoized. ItemContent must protect the user's render function.
export function Card({
  id,
  layout,
  probe,
  index,
  editable,
  completion
}: Props) {
  probe?.event('body', id);
  const [local, setDone] = useState(false);
  const done = completion?.value ?? local;
  const host = useRef<View>(null);

  useLayoutEffect(() => {
    if (!probe) return;
    probe.event('mount', id);
    const clear = host.current && probe.host?.(id, host.current);
    return () => {
      clear?.();
      probe.event('unmount', id);
    };
  }, [probe, id]);

  const color = categories[id % categories.length];
  const measure = probe ? host : undefined;
  if (probe?.fixture.traceColor && id === 0)
    return <View ref={measure} testID='card-0' style={s.trace} />;
  if (layout === 'tiny')
    return (
      <View
        ref={measure}
        testID={'card-' + id}
        style={[s.box, s.tiny, { backgroundColor: color.fill }]}>
        <Text style={{ color: color.ink, fontSize: 10 }}>{id}</Text>
      </View>
    );
  const tile = layout === 'tile';
  const row = layout === 'row';
  const label = cardName(id);
  const code =
    index == null
      ? '#' + String(id + 1).padStart(2, '0')
      : 'No. ' + (index + 1);
  const check = (
    <Pressable
      testID={'press-' + id}
      accessibilityRole='checkbox'
      accessibilityLabel={'Complete ' + label}
      accessibilityState={{ checked: done }}
      onPress={() => {
        if (completion) completion.toggle();
        else setDone(v => !v);
        probe?.event('press', id);
      }}
      hitSlop={6}
      style={[s.check, done && s.checked]}>
      {done ? <Text style={s.tick}>✓</Text> : null}
    </Pressable>
  );
  const text =
    editable && id === (probe?.fixture.editorKey ?? 1) ? (
      <TextInput
        testID={'edit-' + id}
        defaultValue={label}
        autoCapitalize='none'
        autoCorrect={false}
        onChangeText={value => {
          if (probe) probe.draft = value;
        }}
        onSelectionChange={e => {
          if (probe) probe.selection = e.nativeEvent.selection;
        }}
        onEndEditing={e => {
          if (probe) probe.ended = e.nativeEvent.text;
        }}
        accessibilityLabel='Edit task name'
        ref={node => {
          if (probe) probe.editor = node;
        }}
        onFocus={() => probe?.event('focus', id)}
        onBlur={() => probe?.event('blur', id)}
        style={[s.name, s.field]}
      />
    ) : (
      <Text
        numberOfLines={layout === 'chip' ? 2 : 1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        style={[s.name, done && s.struck]}>
        {label}
      </Text>
    );
  if (tile)
    return (
      <View
        ref={measure}
        testID={'card-' + id}
        style={[s.box, s.tile, { backgroundColor: color.fill }]}>
        <View style={s.top}>
          <Text style={[s.code, { color: color.ink }]}>{code}</Text>
          {check}
        </View>
        {text}
      </View>
    );
  if (!row)
    return (
      <View
        ref={measure}
        testID={'card-' + id}
        style={[s.box, s.chip, { backgroundColor: color.fill }]}>
        <Text style={[s.code, { color: color.ink }]}>{code}</Text>
        <View style={s.title}>{text}</View>
        {check}
      </View>
    );

  return (
    <View ref={measure} testID={'card-' + id} style={[s.box, s.row]}>
      <View style={[s.tag, { backgroundColor: color.fill }]}>
        <Text numberOfLines={1} style={[s.code, { color: color.ink }]}>
          {code}
        </Text>
      </View>
      <View style={s.title}>
        {text}
        <Text style={s.detail}>{color.name}</Text>
      </View>
      {check}
      <View style={s.grip}>
        {[0, 1, 2].map(n => (
          <View key={n} style={s.line} />
        ))}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  trace: { flex: 1, backgroundColor: '#BC103D' },
  box: { flex: 1, borderRadius: 12 },
  tiny: { alignItems: 'center', justifyContent: 'center', borderRadius: 3 },
  tile: {
    paddingHorizontal: 10,
    paddingVertical: 11,
    justifyContent: 'space-between'
  },
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center'
  },
  code: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
  name: {
    fontSize: 14,
    fontWeight: '600',
    color: '#162E27',
    letterSpacing: -0.3
  },
  field: {
    flexShrink: 1,
    padding: 0,
    minWidth: 0,
    borderBottomWidth: 1,
    borderBottomColor: '#8B9C97'
  },
  struck: { textDecorationLine: 'line-through', opacity: 0.6 },
  check: {
    width: 20,
    height: 20,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: '#63787080',
    justifyContent: 'center',
    alignItems: 'center'
  },
  checked: { backgroundColor: '#225042', borderColor: '#225042' },
  tick: { color: 'white', fontSize: 13, fontWeight: '800' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    gap: 6,
    marginVertical: 2
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: '#DFE4DF',
    paddingHorizontal: 12,
    marginVertical: 3
  },
  tag: {
    minWidth: 47,
    height: 33,
    paddingHorizontal: 7,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center'
  },
  title: { flex: 1, minWidth: 0 },
  detail: { color: '#67776F', marginTop: 2, fontSize: 11 },
  grip: { gap: 3, marginLeft: 2 },
  line: { width: 12, height: 1.5, borderRadius: 1, backgroundColor: '#94A49D' }
});
