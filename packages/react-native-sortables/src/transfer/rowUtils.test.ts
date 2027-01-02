import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nextScroll } from '../virtualization/scrollUtils';
import { insertionSpace, removalInset, rowOffset } from './rowUtils';

test('only external transfers extend the scroll range by a row, including append', () => {
  const end = (from: number, to: number) => {
    const height = 50 * 10_000 + insertionSpace(from, to, 50);
    return nextScroll(500_000, 1, 16, height, 400);
  };
  assert.equal(end(-1, -1), 499_600);
  assert.equal(end(-1, 0), 499_650);
  assert.equal(end(-1, 10_000), 499_650);
  assert.equal(end(4, 9_999), 499_600);
  assert.equal(end(4, -1), 499_600);
});

test('virtual source rows preview the same positions as a committed removal', () => {
  const height = 48;
  const viewport = 220;
  for (const count of [2, 5, 100_000]) {
    const end = Math.max(0, count * height - viewport);
    for (const offset of [0, Math.max(0, end - 17), end]) {
      const after = Math.min(
        offset,
        Math.max(0, (count - 1) * height - viewport)
      );
      const inset = removalInset(offset, count, height, viewport);
      const start = Math.floor(offset / height);
      const stop = Math.min(count, start + 6);
      for (let from = start; from < stop; from++) {
        for (let i = Math.max(0, start - 1); i < stop; i++) {
          const dy = rowOffset(i, from, -1, height, inset);
          if (i === from) assert.equal(dy, 0);
          else {
            const index = i < from ? i : i - 1;
            assert.equal(i * height + dy - offset, index * height - after);
          }
        }
      }
    }
  }
});

test('re-entry and cancellation discard the tail correction', () => {
  const inset = removalInset(240, 10, 48, 240);
  assert.equal(inset, 48);
  assert.equal(rowOffset(7, 8, -1, 48, inset), 48);
  assert.equal(rowOffset(7, 8, 8, 48, inset), 0);
  assert.equal(rowOffset(9, 8, 9, 48, inset), -48);
  assert.equal(rowOffset(7, -1, 7, 48, inset), 48);
  assert.equal(rowOffset(7, -1, -1, 48, inset), 0);
  assert.equal(removalInset(100, 5, 48, 220), 20);
  assert.equal(removalInset(-5, 5, 48, 220), 0);
});
