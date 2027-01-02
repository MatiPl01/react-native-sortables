import assert from 'node:assert/strict';
import { test } from 'node:test';

import { act, createElement, memo, useLayoutEffect, useState } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';

import { pose } from '../../motion/utils';
import { moveBetween } from '../../shared/moveBetween';
import { createWindow } from '../../virtualization/window/registry';
import { flow, prepare } from '../layout';
import { createRetention } from '../retention';
import type { TransferSection } from '../types';
import { fixedSlots, followScroll, virtualSlots } from './slots';

function setup(count: number) {
  let sections: TransferSection<number>[] = [
    { key: 'G', columns: 2, data: [1, 2], itemHeight: 65, gap: 5 },
    {
      key: 'V',
      columns: 1,
      data: Array.from({ length: count }, (_, i) => i + 3),
      itemHeight: 48,
      virtual: { height: 240 }
    }
  ];
  const registry = createWindow();
  const pins = createRetention(registry);
  function move(
    fromSection: string,
    fromIndex: number,
    toSection: string,
    toIndex: number
  ) {
    const next = moveBetween(
      sections,
      { key: '1', fromSection, fromIndex, toSection, toIndex },
      String
    );
    assert.ok(next);
    sections = next;
  }
  function entries() {
    const model = prepare({ width: 319, sections, keyExtractor: String });
    const home = flow(model.layout);
    return fixedSlots(model, home)
      .concat(virtualSlots(model, home, registry.snapshot()))
      .filter(x => x.index >= 0)
      .map(x => ({
        id: x.id,
        item: sections[x.section].data[x.index],
        y: x.y
      }));
  }
  return { registry, pins, move, entries };
}

test('the fixed grid and sorted live window stay in one key space', () => {
  const { registry, entries } = setup(100);
  registry.bind(92);
  registry.bind(90);
  registry.bind(100);
  registry.retain(91);
  const snapshot = registry.snapshot();
  assert.deepEqual(
    entries().map(row => row.id),
    ['item:1', 'item:2', 'item:93', 'item:94', 'item:95']
  );
  assert.equal(registry.snapshot(), snapshot);
  assert.deepEqual(snapshot, [92, 90, 100, 91]);
});

test('only pinned and active rows emit scroll changes, only the active row emits pointer motion', () => {
  const active = {
    motion: { value: pose() },
    size: { value: { width: 307, height: 48 } }
  };
  const rows = Array.from({ length: 60 }, (_, index) => ({
    index,
    virtual: true
  }));
  const pinned = { index: 0, virtual: false };
  const source = 14;
  for (let frame = 0; frame < 120; frame++) {
    active.motion.value = pose(frame, frame * 2, 10);
    const y = frame * 24;
    assert.equal(followScroll(pinned, source, y, active), y);
    for (const row of rows) {
      assert.equal(followScroll(row, -1, y, active), null);
      const current = followScroll(row, source, y, active);
      if (row.index !== source) assert.equal(current, null);
      else
        assert.deepEqual(current, {
          offset: y,
          motion: active.motion.value,
          size: active.size.value
        });
    }
  }
});

test('retention covers recycler gaps, then retires the correct target after its first mount', async () => {
  const { registry, pins, move, entries } = setup(100_000);
  const unbind = registry.bind(0);
  pins.retain(1, -1, 99_998);
  move('G', 0, 'V', 99_998);
  pins.commit(1);
  pins.retire(1);
  unbind();
  assert.deepEqual(registry.snapshot(), [99_998]);
  assert.equal(entries().find(row => row.item === 1)?.id, 'item:1');
  const target = registry.bind(99_998);
  await Promise.resolve();
  target();
  assert.equal(registry.snapshot().length, 0);
  pins.retain(2, 14, -1);
  pins.retire(1);
  assert.deepEqual(registry.snapshot(), [14]);
  pins.dispose();
  assert.deepEqual(registry.snapshot(), []);
});

// This diagnostic runs actual React reconciliation over the production sibling
// keys. It does not establish native focus, input delivery or frame placement.
test('a keyed child keeps state across twenty round trips and recycler window eviction', async t => {
  const { registry, pins, move, entries } = setup(1000);
  const environment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const old = environment.IS_REACT_ACT_ENVIRONMENT;
  environment.IS_REACT_ACT_ENVIRONMENT = true;
  t.after(() => {
    environment.IS_REACT_ACT_ENVIRONMENT = old;
  });
  const unbind = [0, 1, 2, 3, 4].map(index => registry.bind(index));
  let mounts = 0;
  let unmounts = 0;
  let renders = 0;
  let edit: () => void;
  const Probe = memo(function Probe({ item }: { item: number }) {
    const [value, set] = useState('untouched');
    useLayoutEffect(() => {
      if (item !== 1) return;
      mounts++;
      edit = () => set('edited');
      return () => {
        unmounts++;
      };
    }, [item]);
    if (item === 1) renders++;
    return createElement('input', { id: String(item), value, readOnly: true });
  });
  function siblingTree() {
    return createElement(
      'section',
      {},
      entries().map(({ id, item }) => createElement(Probe, { key: id, item }))
    );
  }
  let renderer!: ReactTestRenderer;
  function redraw() {
    act(() => renderer.update(siblingTree()));
    assert.equal(renderer.root.findByProps({ id: '1' }).props.value, 'edited');
    assert.deepEqual([mounts, unmounts, renders], [1, 0, 2]);
  }

  act(() => {
    renderer = create(siblingTree());
  });
  act(() => edit());
  for (let id = 1; id <= 40; id += 2) {
    pins.retain(id, -1, 2);
    move('G', 0, 'V', 2);
    redraw();
    pins.commit(id);
    pins.retire(id);

    pins.retain(id + 1, 2, -1);
    move('V', 2, 'G', 0);
    redraw();
    pins.commit(id + 1);
    pins.retire(id + 1);
  }

  pins.retain(41, -1, 2);
  move('G', 0, 'V', 2);
  redraw();
  pins.commit(41);
  pins.retire(41);

  pins.retain(42, 2, -1);
  unbind.forEach(unmount => unmount());
  const tail = registry.bind(999);
  redraw();
  pins.retain(42, 2, 999);
  move('V', 2, 'V', 999);
  redraw();
  pins.commit(42);
  pins.retire(42);
  redraw();

  pins.retain(43, 999, -1);
  move('V', 999, 'G', 0);
  redraw();
  pins.commit(43);
  pins.retire(43);
  tail();
  redraw();
  act(() => renderer.unmount());
  assert.equal(unmounts, 1);
});
