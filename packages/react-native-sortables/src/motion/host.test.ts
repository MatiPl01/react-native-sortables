import assert from 'node:assert/strict';
import { test } from 'node:test';

import { nativeMask, nativeProps } from './host';
import { type Pose, pose, stage } from './utils';

test('native props keep the animated insets separate from the React mask', () => {
  assert.deepEqual(nativeMask, { start: 0, top: 0 });
  for (const rtl of [false, true]) {
    const raw = nativeProps({ tx: 7, ty: -8, x: -12, y: 9, z: 2 }, rtl);
    assert.deepEqual(raw, {
      transform: [{ translateX: 7 }, { translateY: -8 }],
      zIndex: 2,
      end: rtl ? -12 : 12,
      insetBlock: 9
    });
  }
});

// Model Yoga's relative-position precedence and the RTL row's reversed axis.
// This tests the props sent to Fabric independently of the grid's pose math.
function physical(p: Pose, rtl: boolean, masked: boolean) {
  const { transform, end, insetBlock } = nativeProps(p, rtl);
  const mask = masked ? nativeMask : undefined;
  const inline = mask?.start ?? -end;
  return {
    x: transform[0].translateX! + (rtl ? -inline : inline),
    y: transform[1].translateY! + (mask?.top ?? insetBlock)
  };
}

test('physical displacement is continuous across both mask transitions in LTR and RTL', () => {
  for (const rtl of [false, true]) {
    for (const masked of [false, true]) {
      for (const x of [-120.5, 0, 98]) {
        for (const y of [-40, 0, 45.25]) {
          const held = stage(x, y, masked);
          assert.deepEqual(physical(held, rtl, masked), { x, y });
          assert.deepEqual(physical(held, rtl, !masked), { x: 0, y: 0 });
          assert.deepEqual(physical(pose(), rtl, !masked), { x: 0, y: 0 });
        }
      }
    }
  }
});
