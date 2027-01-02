import type { View } from 'react-native';

import type { Fixture } from '../catalog';
import type { Change, EventName, Probe, Snapshot } from '../telemetry';

export type Scenario = Fixture & {
  legacy?: boolean;
  width?: number;
  height?: number;
};
export type Command =
  | { op: 'open'; fixture: Scenario }
  | { op: 'action'; name: string; args?: unknown[] }
  | {
      op: 'read';
      detail?: boolean;
      at?: number[];
      verify?: boolean;
      track?: number[];
    }
  | { op: 'replace'; data: number[] }
  | { op: 'stall'; ms: number }
  | { op: 'clear' }
  | { op: 'frames'; active: boolean }
  | { op: 'editor'; action: 'focus' | 'blur' }
  | { op: 'editor'; action: 'select'; start: number; end: number };

export function preview(snapshot: Snapshot, at: number[] = [], verify = false) {
  const buckets =
    'data' in snapshot
      ? [{ key: 'all', data: snapshot.data }]
      : snapshot.sections;
  const sections = buckets.map(({ key, data }) => ({
    key,
    count: data.length,
    data: data.length <= 120 ? data : undefined,
    head: data.slice(0, 6),
    tail: data.slice(-6),
    at: at.map(i => data[i] ?? null)
  }));
  const count = sections.reduce((s, b) => s + b.count, 0);
  if (!verify) return { sections, count };
  // Only for the deterministic fixture IDs 0..N-1. Never on a movement frame.
  const seen = new Uint8Array(count);
  let valid = true;
  let fingerprint = 2166136261;
  for (const section of buckets) {
    for (const item of section.data) {
      if (item < 0 || item >= count || seen[item] || !Number.isInteger(item))
        valid = false;
      else seen[item] = 1;
      fingerprint = Math.imul(fingerprint ^ item, 16777619) >>> 0;
    }
    fingerprint = Math.imul(fingerprint ^ 0xffffffff, 16777619) >>> 0;
  }
  return { sections, count, valid, fingerprint };
}

function counters() {
  return {
    renderItem: 0,
    body: 0,
    mount: 0,
    unmount: 0,
    press: 0,
    tap: 0,
    focus: 0,
    blur: 0
  };
}
export function makeSession(fixture: Scenario) {
  const nodes = new Map<number, Set<View>>();
  let totals = counters();
  const interactions: {
    key: number;
    event: string;
    phase?: string;
    at: number;
  }[] = [];
  const tracked = new Map<number, ReturnType<typeof counters>>();
  const changes: (Change & { at: number })[] = [];
  let started = performance.now();
  let live = 0;
  let peak = 0;
  const probe: Probe = {
    fixture,

    host(key, node) {
      let owners = nodes.get(key);
      if (!owners) {
        owners = new Set();
        nodes.set(key, owners);
      }
      owners.add(node);
      return () => {
        owners.delete(node);
        if (!owners.size) nodes.delete(key);
      };
    },

    event(name: EventName, key: number) {
      totals[name]++;
      if ((name === 'press' || name === 'tap') && interactions.length < 24) {
        const snapshot = probe.bridge?.inspect() as
          | { phase?: string }
          | undefined;
        interactions.push({
          key,
          event: name,
          phase: snapshot?.phase,
          at: performance.now() - started
        });
      }
      if (name === 'mount') peak = Math.max(peak, ++live);
      if (name === 'unmount') live--;
      // Record only a bounded sample. Full-list retention would hide leaks.
      if (key < 24 || tracked.has(key)) {
        let value = tracked.get(key);
        if (!value) {
          value = counters();
          tracked.set(key, value);
        }
        value[name]++;
      }
    },

    change(event) {
      changes.push({ ...event, at: performance.now() - started });
    }
  };
  return {
    probe,
    fixture,

    clear() {
      totals = counters();
      interactions.length = 0;
      for (const k of tracked.keys()) tracked.set(k, counters());
      started = performance.now();
      peak = live;
      changes.length = 0;
    },

    read(command: Extract<Command, { op: 'read' }>) {
      const bridge = probe.bridge;
      if (!bridge) throw new Error('Driver did not mount');
      const trackedResult: Record<number, ReturnType<typeof counters>> = {};
      const rectangles: Record<
        number,
        Array<{ x: number; y: number; width: number; height: number }>
      > = {};
      for (const key of command.track ?? []) {
        rectangles[key] = Array.from(nodes.get(key) ?? [], node => {
          const { x, y, width, height } = node.getBoundingClientRect();
          return { x, y, width, height };
        });
        if (!tracked.has(key) && tracked.size < 100)
          tracked.set(key, counters());
        trackedResult[key] = tracked.get(key) ?? counters();
      }
      return {
        ...preview(bridge.read(), command.at, command.verify),
        revision: bridge.revision(),
        changes: [...changes],
        interactions: [...interactions],
        totals: { ...totals },
        tracked: trackedResult,
        live,
        peak,
        elapsed: performance.now() - started,
        rectangles,
        focused: probe.editor?.isFocused(),
        draft: probe.draft,
        selection: probe.selection,
        ended: probe.ended,
        driver: bridge.inspect(command.detail)
      };
    }
  };
}
