import { Component } from 'react';

import { pose } from '../../motion/utils';
import type { Position } from '../../shared';
import { editing } from '../../shared/platform';
import { destination, sameOrder } from '../engine';
import type { LiveCell, Registry, SnapshotProps } from '../types';

export function editGuard(registry: Registry) {
  return () => {
    const active = document.activeElement;
    if (!active || !editing()) return false;
    for (const cell of registry.values()) {
      const element = cell.node.current as unknown as HTMLElement | null;
      if (element?.contains(active)) return true;
    }
    return false;
  };
}

type Before = Map<LiveCell, Position> | null;

export class Snapshot extends Component<SnapshotProps, object, Before> {
  getSnapshotBeforeUpdate(previous: SnapshotProps): Before {
    const { registry, layout, keys, driver, active, isProposal, data } =
      this.props;
    const drag = active.value;
    if (
      driver !== 'web' ||
      !drag ||
      (layout === previous.layout && sameOrder(keys, previous.keys))
    )
      return null;

    // The accepted permutation clears its preview in this same commit.
    // Avoid two DOM reads and a temporary transform for every moved host.
    if (
      drag.phase === 'pending' &&
      layout === previous.layout &&
      keys.length === previous.keys.length &&
      isProposal(data, drag.id) &&
      previous.keys.every(
        (key, i) => keys[destination(i, drag.from, drag.to)] === key
      )
    )
      return null;

    const before = new Map<LiveCell, Position>();
    previous.keys.forEach((key, index) => {
      const cell = registry.get(key);
      if (!cell) return;
      const { tx, ty, z } = cell.motion.value;
      if (layout === previous.layout && key === keys[index] && !tx && !ty && !z)
        return;
      const box = cell.node.current?.getBoundingClientRect();
      if (box) before.set(cell, { x: box.x, y: box.y });
    });
    return before;
  }

  componentDidUpdate(_prev: SnapshotProps, _state: object, before: Before) {
    if (!before) return;
    const changes = [];
    // Batch reads before writes to avoid a forced layout per moved card.
    for (const [cell, point] of before) {
      const box = cell.node.current?.getBoundingClientRect();
      if (!box) continue;
      const { tx, ty, z } = cell.motion.value;
      changes.push({
        cell,
        next: pose(point.x - box.x + tx, point.y - box.y + ty, z)
      });
    }
    for (const { cell, next } of changes) cell.motion.value = next;
  }

  render() {
    return this.props.children;
  }
}
