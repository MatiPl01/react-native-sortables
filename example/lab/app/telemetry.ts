import type { ReactElement } from 'react';
import type { TextInput, View } from 'react-native';

import type { Bucket, Fixture } from './catalog';

export type Change = {
  key: string;
  fromIndex: number;
  toIndex: number;
  fromSection?: string;
  toSection?: string;
};
export type Snapshot =
  | { data: readonly number[] }
  | { sections: readonly Bucket[] };
export type Bridge = {
  inspect: (detail?: boolean) => unknown;
  invoke: (action: string, args: unknown[]) => void;
  read: () => Snapshot;
  revision: () => number;
  replace?: (keys: number[]) => void;
};
export type EventName =
  | 'body'
  | 'renderItem'
  | 'mount'
  | 'unmount'
  | 'press'
  | 'tap'
  | 'focus'
  | 'blur';
export type Probe = {
  fixture: Fixture;
  wrap?: (key: number, element: ReactElement) => ReactElement;
  editor?: TextInput | null;
  draft?: string;
  selection?: { start: number; end: number };
  ended?: string;
  host?: (key: number, node: View) => () => void;
  bridge?: Bridge;
  onReady?: () => void;
  event: (name: EventName, key: number) => void;
  change: (event: Change) => void;
};

export function connect(probe: Probe | undefined, bridge: Bridge) {
  if (!probe) return;
  probe.bridge = bridge;
  probe.onReady?.();
  return () => {
    if (probe.bridge === bridge) probe.bridge = undefined;
  };
}
