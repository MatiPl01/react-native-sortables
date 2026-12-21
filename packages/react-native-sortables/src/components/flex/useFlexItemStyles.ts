import { useMemo, useRef } from 'react';
import { type StyleProp, StyleSheet, type ViewStyle } from 'react-native';

import { IS_WEB } from '../../constants';
import { haveEqualPropValues } from '../../utils';

// Resolve sizes against the list. Keep padding and borders on the measured view.
const CELL_STYLE_KEYS = new Set([
  'alignSelf',
  'aspectRatio',
  'flex',
  'flexBasis',
  'flexGrow',
  'flexShrink',
  'height',
  'maxHeight',
  'maxWidth',
  'minHeight',
  'minWidth',
  'width'
]);

function splitItemStyle<T extends ViewStyle>(style: T) {
  const cell: Partial<T> = {};
  const content: Partial<T> = {};

  // Web already sets flex: 1 on the content wrapper.
  if (!IS_WEB) {
    content.flexGrow = 1;
    content.flexShrink = 1;
  }

  for (const key in style) {
    const target = CELL_STYLE_KEYS.has(key) ? cell : content;
    target[key] = style[key];
  }

  return { cell, content };
}

export default function useFlexItemStyles(itemStyle?: StyleProp<ViewStyle>) {
  const cache = useRef<null | {
    flattenedInput: ViewStyle;
    wrapperStyles: ReturnType<typeof splitItemStyle>;
  }>(null);

  return useMemo(() => {
    if (!itemStyle) return;

    const flattenedInput = StyleSheet.flatten(itemStyle);
    const cached = cache.current;
    if (cached && haveEqualPropValues(cached.flattenedInput, flattenedInput)) {
      return cached.wrapperStyles;
    }

    const wrapperStyles = splitItemStyle(flattenedInput);
    cache.current = { flattenedInput, wrapperStyles };
    return wrapperStyles;
  }, [itemStyle]);
}
