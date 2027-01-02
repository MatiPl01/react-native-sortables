// Run via yarn lib test. React owns reconciliation and effects.
// Stub only the native environment, the two queues and the animation clock.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import React, { act, createElement as h, useEffect, useState } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';

import type { OrderChange } from '../shared';
import type { GridHandle } from './types';

type Task = () => void;

function loadGrid(mocks: Record<string, unknown>) {
  const saved = new Map<string, NodeJS.Module | undefined>();
  try {
    for (const [name, exports] of Object.entries(mocks)) {
      const file = require.resolve(name);
      saved.set(file, require.cache[file]);
      require.cache[file] = { loaded: true, exports } as NodeJS.Module;
    }
    return require('./Grid').Grid as typeof import('./Grid').Grid;
  } finally {
    for (const [file, mod] of saved) {
      if (mod) require.cache[file] = mod;
      else delete require.cache[file];
    }
  }
}

test('controlled grid renders changed shells once and keeps stable bodies mounted', async t => {
  const ui: Task[] = [];
  const js: Task[] = [];
  const queue =
    (target: Task[]) =>
    <A extends unknown[]>(fn: (...a: A) => void, ...a: A) => {
      target.push(() => fn(...a));
    };
  const drain = (target: Task[]) => {
    let count = 0;
    while (target.length) {
      assert.ok(count++ < 100);
      target.shift()!();
    }
  };
  const env = globalThis as typeof globalThis & {
    IS_REACT_ACT_ENVIRONMENT?: boolean;
  };
  const previous = {
    IS_REACT_ACT_ENVIRONMENT: env.IS_REACT_ACT_ENVIRONMENT,
    requestAnimationFrame: env.requestAnimationFrame
  };
  env.IS_REACT_ACT_ENVIRONMENT = true;
  let clock = 0;
  env.requestAnimationFrame = cb => ui.push(() => cb((clock += 16)));
  let root: ReactTestRenderer;
  t.after(async () => {
    try {
      await act(async () => root?.unmount());
    } finally {
      Object.assign(env, previous);
    }
  });

  const fresh = () => ({
    shells: 0,
    renders: 0,
    mounts: 0,
    unmounts: 0,
    requests: 0
  });
  let counts = fresh();
  let pan: Record<string, (event: object) => void>;
  const Grid = loadGrid({
    'react-native': { View: 'view', I18nManager: { isRTL: false } },
    'react-native-gesture-handler': {
      GestureDetector: 'detector',
      usePanGesture: (config: typeof pan) => {
        pan = config;
      }
    },
    'react-native-worklets': {
      scheduleOnRN: queue(js),
      scheduleOnUI: queue(ui)
    },
    'react-native-reanimated': {
      __esModule: true,
      default: {
        View: ({ children }: React.PropsWithChildren) => {
          counts.shells++;
          return children;
        }
      },
      makeMutable: (value: unknown) => ({ value }),
      useSharedValue: (value: unknown) => ({ value }),
      useAnimatedProps: () => ({}),
      withTiming: (value: unknown) => value,
      useReducedMotion: () => false
    }
  });

  const ref = React.createRef<GridHandle>();
  let set: React.Dispatch<React.SetStateAction<number[]>>;
  let deferred: number[] | undefined;
  let defer = false;
  function Body() {
    useEffect(() => {
      counts.mounts++;
      return () => {
        counts.unmounts++;
      };
    }, []);
    return null;
  }
  function render() {
    counts.renders++;
    return h(Body);
  }
  function onDragEnd({ data }: OrderChange<number>) {
    counts.requests++;
    if (defer) deferred = data;
    else set(data);
  }
  function App({ indexed = false }: { indexed?: boolean }) {
    const [data, update] = useState(() =>
      Array.from({ length: 100 }, (_, i) => i)
    );
    React.useLayoutEffect(() => {
      set = update;
    }, [update]);
    return h(Grid<number>, {
      ref,
      data,
      keyExtractor: String,
      onDragEnd,
      columns: 10,
      itemWidth: 48,
      itemHeight: 40,
      ...(indexed ? { renderItemWithIndex: render } : { renderItem: render })
    });
  }
  const run = async (fn: Task) => {
    counts = fresh();
    await act(async () => {
      fn();
      drain(ui);
      drain(js);
    });
    drain(ui);
  };
  await run(() => {
    root = create(h(App, {}));
  });
  assert.equal(counts.mounts, 100);
  for (const [to, shells] of [
    [1, 2],
    [99, 100],
    [0, 0]
  ]) {
    await run(() => ref.current!.drag(0, to));
    assert.deepEqual(counts, { ...fresh(), requests: 1, shells });
    assert.equal(ref.current!.inspect().phase, 'idle');
  }

  await run(() => {
    pan.onBegin({ x: 10, y: 10 });
    pan.onActivate({ x: 11, y: 10 });
    pan.onUpdate({ x: 58, y: 10, numberOfPointers: 1 });
    assert.deepEqual(counts, fresh());
    // The final event can land in a different row from the last update.
    pan.onDeactivate({ canceled: false, x: 10, y: 50 });
    pan.onFinalize({});
  });
  assert.deepEqual(counts, { ...fresh(), requests: 1, shells: 11 });

  await run(() => {
    ref.current!.drag(0, 3);
    drain(ui);
    ref.current!.cancel();
    drain(js); // Deliver stale request before the UI processes cancel.
  });
  assert.deepEqual(counts, fresh());
  defer = true;
  await run(() => ref.current!.drag(0, 3));
  await run(() => set(items => items.slice()));
  assert.equal(ref.current!.inspect().phase, 'pending');
  await run(() => set(deferred!));
  assert.deepEqual(counts, { ...fresh(), shells: 4 });
  assert.equal(ref.current!.inspect().phase, 'idle');

  defer = false;
  await run(() => root.update(h(App, { indexed: true })));
  await run(() => ref.current!.drag(0, 3));
  assert.deepEqual(counts, { ...fresh(), requests: 1, shells: 4, renders: 4 });
});
