import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react';

import type { Fixture } from './catalog';
import type { Change, Probe, Snapshot } from './telemetry';
import { connect } from './telemetry';

type Driver = { inspect: (detail?: boolean) => unknown };
type OwnerOptions<S> = {
  initial: () => S;
  snapshot: (state: S) => Snapshot;
  fixture: Fixture;
  probe?: Probe;
  replace?: (keys: number[]) => S;
  onChange?: (event: Change) => void;
};

// This is the application owner. It is intentionally outside the library code.
export function useOwner<S, H extends Driver>(options: OwnerOptions<S>) {
  const { initial, fixture, probe, snapshot, onChange, replace } = options;
  const [state, setState] = useState(initial);
  const ref = useRef<H>(null);
  const version = useRef(0);
  const last = useRef(state);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = useCallback(() => {
    if (timer.current != null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  useEffect(() => cancel, [cancel]);

  useLayoutEffect(() => {
    if (last.current !== state) {
      version.current++;
      last.current = state;
    }
    return connect(probe, {
      inspect: detail => ref.current?.inspect(detail),
      read: () => snapshot(last.current),
      revision: () => version.current,

      invoke(action, args) {
        if (action === 'cancel') cancel();
        const driver = ref.current;
        if (!driver) throw new Error('No mounted driver');
        const fn = driver[action as keyof H];
        if (typeof fn !== 'function')
          throw new Error('Unsupported action ' + action);
        fn.apply(driver, args);
      },

      replace: replace
        ? keys => {
            cancel();
            setState(replace(keys));
          }
        : undefined
    });
  }, [state, cancel, probe, snapshot, replace]);

  const propose = useCallback(
    (event: Change, next: S) => {
      const { key, fromIndex, toIndex, fromSection, toSection } = event;
      const change = { key, fromIndex, toIndex, fromSection, toSection };
      probe?.change(change);
      onChange?.(change);
      cancel();
      if (
        fixture.decision === 'ignore' ||
        (fromSection === toSection && fromIndex === toIndex)
      )
        return;
      const base = last.current;
      const apply = () => {
        timer.current = null;
        // An intervening authoritative write wins, even with a pending response.
        setState(prev => (prev === base ? next : prev));
      };
      if (fixture.decision === 'delay')
        timer.current = setTimeout(apply, fixture.delay ?? 450);
      else apply();
    },
    [cancel, fixture, probe, onChange]
  );

  return { state, propose, ref };
}
