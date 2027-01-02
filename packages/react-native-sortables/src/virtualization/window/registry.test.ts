import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { createWindow } from './registry';

test('only visible membership changes invalidate a lazy window snapshot', () => {
  const pool = createWindow();
  const release = pool.bind(10);
  const first = pool.snapshot();
  const version = pool.revision();
  pool.retain(10);
  release();
  assert.equal(pool.isMounted(10), false);
  assert.equal(pool.revision(), version);
  assert.equal(pool.snapshot(), first);
  pool.bind(10);
  assert.equal(pool.snapshot(), first);
  const retire = Array.from({ length: 60 }, (_, i) => pool.bind(i + 11));
  const batch = pool.snapshot();
  assert.equal(pool.revision(), version + 60);
  assert.equal(batch.length, 61);
  assert.equal(pool.snapshot(), batch);
  retire.forEach(fn => fn());
  assert.deepEqual(pool.snapshot(), [10]);
  assert.equal(batch.length, 61);
});

test('a repeated recycler binding retires only on the last release', () => {
  const pool = createWindow();
  const a = pool.bind(10);
  const b = pool.bind(10);
  a();
  assert.equal(pool.isMounted(10), true);
  assert.deepEqual(pool.snapshot(), [10]);
  b();
  assert.equal(pool.isMounted(10), false);
  assert.deepEqual(pool.snapshot(), []);
});

test('bounded retained source through a long series of window swaps', () => {
  const pool = createWindow();
  const detach = pool.bind(5);
  pool.retain(5);
  detach();
  for (let index = 1; index < 100_000; index += 101) {
    const window = Array.from({ length: 10 }, (_, i) => pool.bind(index + i));
    assert.ok(pool.snapshot().length <= 11);
    assert.ok(pool.snapshot().includes(5));
    window.forEach(remove => remove());
    assert.deepEqual(pool.snapshot(), [5]);
  }
  pool.retain();
  assert.deepEqual(pool.snapshot(), []);
});

test('a pin alone cannot acknowledge a receiver and an aborted binding cannot publish', async () => {
  const pool = createWindow();
  pool.retain(0, 800);
  let calls = 0;
  pool.whenMounted(800, () => {
    calls++;
  });
  await Promise.resolve();
  assert.equal(calls, 0);
  const retire = pool.bind(800);
  retire();
  await Promise.resolve();
  assert.equal(calls, 0);
  pool.bind(800);
  await Promise.resolve();
  assert.equal(calls, 1);
  pool.bind(800);
  await Promise.resolve();
  assert.equal(calls, 1);
  pool.retain();
  assert.deepEqual(pool.snapshot(), [800]);
});

test('cancelled or stale pending receipts cannot publish even when a header binds', async () => {
  const pool = createWindow();
  let calls = 0;
  const stop = pool.whenMounted(-3, () => {
    calls++;
  });
  pool.bind(-3);
  stop();
  await Promise.resolve();
  assert.equal(calls, 0);
});

test('focus survives eviction without invalidating the visible window', () => {
  const pool = createWindow();
  const release = pool.bind(9);
  const before = pool.snapshot();
  const revision = pool.revision();
  pool.focus('edit', 9);
  pool.blur('edit');
  pool.focus('edit', 9);
  release();
  assert.equal(pool.snapshot(), before);
  assert.equal(pool.revision(), revision);
  assert.deepEqual(pool.mounted(), []);
  pool.blur('edit');
  assert.deepEqual(pool.snapshot(), []);
  assert.equal(pool.revision(), revision + 1);
});

test('a focused sibling follows both shift directions across a 100k jump', () => {
  for (const [from, to, start, end] of [
    [0, 99_999, 1, 0],
    [99_999, 0, 99_998, 99_999]
  ]) {
    const pool = createWindow();
    const release = pool.bind(start);
    pool.focus('edit', start);
    pool.retain(from);
    release();
    pool.bind(to);
    pool.retain(from, to);
    let checks = 0;
    const remap = pool.remapFocus(
      100_000,
      index => {
        checks++;
        return index === end ? 'edit' : String(index);
      },
      String
    );
    assert.ok(remap);
    assert.ok(
      checks <= 5,
      'the focused sibling should only need local lookups'
    );
    assert.equal(remap.rows.filter(i => i === end).length, 1);
    assert.ok(!remap.rows.includes(start));
    assert.ok(
      pool.snapshot().includes(start),
      'render does not mutate the old pin'
    );
    pool.retain();
    remap.commit();
    assert.deepEqual(pool.snapshot(), [to, end]);
    pool.blur('edit');
    assert.deepEqual(pool.snapshot(), [to]);
  }
});

test('focused actor stays pinned through handoff and a second eviction', () => {
  const pool = createWindow();
  pool.retain(1, 90_000);
  const release = pool.bind(90_000);
  pool.focus('edit', 1);
  let checks = 0;
  const remap = pool.remapFocus(
    100_000,
    index => {
      checks++;
      return index === 90_000 ? 'edit' : String(index);
    },
    String
  );
  assert.ok(remap);
  assert.ok(checks <= 3);
  remap.commit();
  pool.retain();
  release();
  assert.deepEqual(pool.snapshot(), [90_000]);
  pool.bind(6);
  pool.focus('other', 6);
  pool.blur('edit');
  assert.deepEqual(pool.snapshot(), [6]);
});

test('an unrelated replacement can move or delete an editor without stealing new focus', () => {
  const pool = createWindow();
  pool.focus('a', 1);
  const move = pool.remapFocus(20, i => (i === 17 ? 'a' : 'b'), String);
  assert.ok(move);
  assert.deepEqual(move.rows, [17]);
  pool.focus('c', 4);
  move.commit();
  assert.deepEqual(pool.snapshot(), [4]);
  const remove = pool.remapFocus(0, () => assert.fail('empty list'), String);
  assert.ok(remove);
  assert.deepEqual(remove.rows, []);
  remove.commit();
  assert.deepEqual(pool.snapshot(), []);
});
