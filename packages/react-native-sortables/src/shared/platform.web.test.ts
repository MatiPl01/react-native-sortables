import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { View } from 'react-native';

import { editGuard } from './platform.web';

test('editable text is protected before focus and during selection, scoped to this board', () => {
  const field = { matches: () => true };
  const outside = { matches: () => true };
  const card = { matches: () => false, isContentEditable: false };
  const span = { ...card, isContentEditable: true };
  const root = {
    contains: (target: unknown) => target !== outside,
    ownerDocument: {
      activeElement: outside,
      elementFromPoint: (x: number) => [card, field, span, outside][x]
    }
  };
  const guard = editGuard({ current: root as unknown as View });
  assert.equal(guard(0, 0), false);
  assert.equal(guard(1, 0), true);
  assert.equal(guard(2, 0), true);
  assert.equal(guard(3, 0), false);
  root.ownerDocument.activeElement = field;
  assert.equal(guard(0, 0), true);
  assert.equal(editGuard({ current: null })(1, 0), false);
});
