import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement as h, act } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { ItemContent } from '../src/shared';

test('stable item-only contents survive a new parent order without invoking renderItem', async () => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  const data = Array.from({ length: 100 }, (_, id) => ({ id }));
  const calls: number[] = [];
  const renderItem = ({ item }: { item: { id: number } }) => {
    calls.push(item.id);
    return String(item.id);
  };
  const renderIndexed = ({
    item,
    index
  }: {
    item: { id: number };
    index: number;
  }) => {
    calls.push(item.id);
    return item.id + ' at ' + index;
  };
  function cells(indexed = false, renderer = renderItem) {
    return data.map((item, index) =>
      h(ItemContent<{ id: number }>, {
        item,
        key: item.id,
        ...(indexed
          ? { renderItemWithIndex: renderIndexed, index }
          : { renderItem: renderer })
      })
    );
  }
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(h('board', null, cells()));
  });
  assert.equal(calls.length, 100);
  calls.length = 0;
  data.push(data.shift()!);
  await act(async () => tree.update(h('board', null, cells())));
  assert.deepEqual(calls, []);
  data[15] = { id: 16 };
  await act(async () => tree.update(h('board', null, cells())));
  assert.deepEqual(calls, [16]);
  calls.length = 0;
  await act(async () =>
    tree.update(
      h(
        'board',
        null,
        cells(false, p => renderItem(p))
      )
    )
  );
  assert.equal(calls.length, 100);
  await act(async () => tree.update(h('board', null, cells(true))));
  calls.length = 0;
  data.splice(4, 2, data[5], data[4]);
  await act(async () => tree.update(h('board', null, cells(true))));
  assert.deepEqual(calls, [6, 5]);
  await act(async () => tree.unmount());
});
