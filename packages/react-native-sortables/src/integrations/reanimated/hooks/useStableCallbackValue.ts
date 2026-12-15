import { useEffect, useState } from 'react';
import {
  isWorkletFunction,
  makeMutable,
  runOnJS
} from 'react-native-reanimated';

import type { AnyFunction } from '../../../helperTypes';

// A shared value treats a bare function as an animation.
type StoredCallback<C extends AnyFunction> = {
  worklet?: C;
};

// Keep the dispatcher outside the hook so it cannot retain the render scope (#619).
const createStableCallback = <C extends AnyFunction>() => {
  const shared = makeMutable<null | StoredCallback<C>>(null);
  const store = { js: undefined as C | undefined, shared };

  const dispatch = (...args: Parameters<C>) => {
    store.js?.(...args);
  };

  return {
    stable: (...args: Parameters<C>) => {
      'worklet';
      const stored = shared.value;
      if (!stored) return;
      if (stored.worklet) stored.worklet(...args);
      else runOnJS(dispatch)(...args);
    },
    store
  };
};

/** Dispatches to the latest JS callback or worklet through a stable UI callback. */
export default function useStableCallbackValue<C extends AnyFunction>(
  callback?: C
) {
  const [{ stable, store }] = useState(createStableCallback<C>);
  const workletCallback = isWorkletFunction(callback) ? callback : undefined;
  const hasCallback = !!callback;

  // Only worklets and changes in callback presence need to cross runtimes.
  useEffect(() => {
    store.js = callback;
  }, [callback, store]);

  useEffect(() => {
    store.shared.value = hasCallback ? { worklet: workletCallback } : null;
  }, [workletCallback, hasCallback, store]);

  // Cleaning up on each callback change would briefly drop calls.
  useEffect(
    () => () => {
      store.shared.value = null;
      store.js = undefined;
    },
    [store]
  );

  return stable;
}
