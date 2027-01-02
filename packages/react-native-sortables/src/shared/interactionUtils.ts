import type { ScrollViewProps } from 'react-native';

// Do not move any other sibling above a focused Fabric host. React can
// preserve the component while the platform detaches its native text field.
export const focusedZ = 20;

// RN-web View forwards only bubbling focus events. Native TextInput exposes
// capture events, which also work when a descendant stops propagation.
export function focusEvents(
  focused: { value: boolean },
  web: boolean,
  notify?: (active: boolean) => void
) {
  const focus = () => {
    focused.value = true;
    notify?.(true);
  };
  const blur = () => {
    focused.value = false;
    notify?.(false);
  };
  return web
    ? { onFocus: focus, onBlur: blur }
    : { onFocusCapture: focus, onBlurCapture: blur };
}

export function tapPolicy({
  protectFocus,
  keyboardShouldPersistTaps
}: {
  protectFocus?: boolean;
  keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
}) {
  return keyboardShouldPersistTaps ?? (protectFocus ? 'always' : 'handled');
}
