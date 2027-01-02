import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { createStartupQueue, initialRows } from './startup';

test('FlashList only receives a sample until its first real layout', () => {
  const empty: number[] = [];
  const short = [1, 2, 3];
  const long = Array.from({ length: 100_000 }, (_, i) => i);
  assert.equal(initialRows(empty, false), empty);
  assert.equal(initialRows(short, false), short);
  assert.deepEqual(initialRows(long, false), long.slice(0, 128));
  assert.equal(initialRows(long, true), long);
});

test('queued startup actions run once, in order, even through an old handle', () => {
  const gate = createStartupQueue();
  const records: number[] = [];
  const defer = gate.defer;
  defer(() => records.push(1));
  defer(() => records.push(2));
  assert.equal(records.length, 0);
  gate.flush();
  gate.flush();
  defer(() => records.push(3));
  assert.deepEqual(records, [1, 2, 3]);
});

test('cancellation and overflow discard incomplete gestures before readiness', () => {
  const gate = createStartupQueue();
  let count = 0;
  gate.defer(() => count++);
  gate.cancel();
  for (let i = 0; i < 33; i++) gate.defer(() => count++);
  gate.flush();
  assert.equal(count, 0);
  gate.defer(() => count++);
  assert.equal(count, 1);
});
