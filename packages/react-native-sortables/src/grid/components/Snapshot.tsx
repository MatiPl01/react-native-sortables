import { editing } from '../../shared/platform';
import type { Registry, SnapshotProps } from '../types';

export function Snapshot({ children }: SnapshotProps) {
  return children;
}

export function editGuard(_registry: Registry) {
  return editing;
}
