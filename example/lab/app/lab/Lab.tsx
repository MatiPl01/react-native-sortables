import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { makeMutable, useFrameCallback } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

import { Example } from '../Examples';
import { Legacy } from '../Legacy';
import { nativeCommands } from './nativeCommands';
import { NestedTap } from './NestedTap';
import type { Command } from './session';
import { makeSession } from './session';

declare global {
  var __sortables: undefined | ((command: Command) => Promise<unknown>);
}

type Session = ReturnType<typeof makeSession> & { id: number };
type Frames = { last: number; gaps: number[] };
const sample = makeMutable<Frames>({ last: 0, gaps: [] });
function startFrames() {
  'worklet';
  sample.value = { last: 0, gaps: [] };
}
function endFrames(send: (gaps: number[]) => void) {
  'worklet';
  scheduleOnRN(send, sample.value.gaps.slice());
}
const actions = new Set([
  'begin',
  'moveTo',
  'release',
  'cancel',
  'drag',
  'moveAt',
  'scrollToIndex',
  'moveBy',
  'moveToSection',
  'scrollTo'
]);

export function Lab() {
  const [session, setSession] = useState<Session>();
  const generation = useRef(0);
  const active = useRef<Session | undefined>(undefined);

  const frameCallback = useFrameCallback(
    useCallback(({ timestamp }: { timestamp: number }) => {
      'worklet';
      sample.modify(data => {
        'worklet';
        if (data.last && data.gaps.length < 7200)
          data.gaps.push(timestamp - data.last);
        data.last = timestamp;
        return data;
      });
    }, []),
    false
  );

  const setFrames = useRef(frameCallback);

  useEffect(() => {
    setFrames.current = frameCallback;
  }, [frameCallback]);

  useEffect(() => {
    async function run(cmd: Command) {
      if (cmd.op === 'open') {
        const current = {
          ...makeSession(cmd.fixture),
          id: ++generation.current
        };
        if (cmd.fixture.nestedTap) {
          current.probe.wrap = (item, children) => (
            <NestedTap probe={current.probe} id={item}>
              {children}
            </NestedTap>
          );
        }
        active.current = current;
        await new Promise<void>((resolve, reject) => {
          const timeout = setTimeout(
            () => reject(new Error('Example mount timeout')),
            12000
          );
          current.probe.onReady = () => {
            clearTimeout(timeout);
            current.probe.onReady = undefined;
            resolve();
          };
          setSession(current);
        });
        return { ok: true };
      }
      const current = active.current;
      if (!current?.probe.bridge) throw new Error('Open an example first');
      switch (cmd.op) {
        case 'read':
          return current.read(cmd);
        case 'clear':
          current.clear();
          break;
        case 'editor': {
          const field = current.probe.editor;
          if (!field) throw new Error('No editable task is mounted');
          if (cmd.action === 'focus') field.focus();
          else if (cmd.action === 'select')
            field.setSelection(cmd.start, cmd.end);
          else field.blur();
          break;
        }
        case 'replace': {
          const replace = current.probe.bridge.replace;
          if (!replace) throw new Error('No external data source');
          replace(cmd.data);
          break;
        }
        case 'action':
          if (!actions.has(cmd.name))
            throw new Error('Unsupported driver action');
          current.probe.bridge.invoke(cmd.name, cmd.args ?? []);
          break;
        case 'stall': {
          const until = performance.now() + Math.min(cmd.ms, 500);
          while (performance.now() < until) {
            /* simulate busy JS */
          }
          break;
        }
        case 'frames': {
          if (cmd.active) {
            scheduleOnUI(startFrames);
            setFrames.current.setActive(true);
          } else {
            setFrames.current.setActive(false);
            return new Promise<number[]>(resolve =>
              scheduleOnUI(endFrames, resolve)
            );
          }
          break;
        }
      }
      return { ok: true };
    }

    globalThis.__sortables = run;
    const disconnect = Platform.OS !== 'web' ? nativeCommands(run) : undefined;
    return () => {
      globalThis.__sortables = undefined;
      disconnect?.();
    };
  }, []);

  const f = session?.fixture;
  const Surface = f?.legacy ? Legacy : Example;

  return (
    <GestureHandlerRootView
      style={{ flex: 1, alignItems: 'center', backgroundColor: '#F7F9F6' }}>
      <View
        testID='subject'
        style={{
          marginTop: 84,
          width: f?.width ?? 336,
          height: f?.height ?? 480,
          alignItems: 'center'
        }}>
        {session && f ? (
          <Surface
            key={session.id}
            probe={session.probe}
            fixture={f}
            width={f.width ?? 336}
            height={f.height ?? 480}
          />
        ) : (
          <Text>Waiting for a test route</Text>
        )}
      </View>
    </GestureHandlerRootView>
  );
}
