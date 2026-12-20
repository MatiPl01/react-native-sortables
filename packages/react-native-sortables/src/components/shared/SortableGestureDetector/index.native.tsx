import type { PropsWithChildren } from 'react';

import type { SortableGesture } from '../../../integrations/gesture-handler';
import { SortableGestureDetectorView } from '../../../integrations/gesture-handler';

export type SortableGestureDetectorProps = PropsWithChildren<{
  gesture: SortableGesture;
}>;

export default function SortableGestureDetector({
  children,
  gesture
}: SortableGestureDetectorProps) {
  return (
    <SortableGestureDetectorView gesture={gesture}>
      {children}
    </SortableGestureDetectorView>
  );
}
