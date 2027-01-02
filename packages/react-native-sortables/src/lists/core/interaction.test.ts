import { strict as assert } from 'node:assert';
import { test } from 'node:test';

import { focusEvents, tapPolicy } from '../../shared/interactionUtils';
import { rowZIndex } from './geometry';

test('focus protection leaves explicit ScrollView tap behavior untouched', () => {
  const protectedList = { protectFocus: true };
  assert.equal(tapPolicy({}), 'handled');
  assert.equal(tapPolicy(protectedList), 'always');
  for (const value of ['never', 'handled', 'always'] as const) {
    assert.equal(
      tapPolicy({ ...protectedList, keyboardShouldPersistTaps: value }),
      value
    );
  }
});

test('a focused active row stays above normal siblings through settlement until blur', () => {
  for (const web of [true, false]) {
    const focused = { value: false };
    const events = focusEvents(focused, web);
    const focus = web ? events.onFocus : events.onFocusCapture;
    const blur = web ? events.onBlur : events.onBlurCapture;
    assert.ok(focus && blur);
    const sibling = rowZIndex(false, false);
    focus();
    assert.ok(rowZIndex(true, focused.value) > sibling);
    assert.ok(rowZIndex(false, focused.value) > sibling);
    const idle = rowZIndex(false, focused.value, web);
    const active = rowZIndex(true, false, web);
    assert.ok(web ? idle < active : idle > active);
    if (!web) assert.equal(idle, rowZIndex(true, true));
    blur();
    assert.equal(rowZIndex(false, focused.value), sibling);
  }
});
