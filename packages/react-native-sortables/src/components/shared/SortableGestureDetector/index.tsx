import type { PropsWithChildren } from 'react';

import type { SortableGesture } from '../../../integrations/gesture-handler';
import { SortableGestureDetectorView } from '../../../integrations/gesture-handler';
import { useCommonValuesContext } from '../../../providers';

type SortableGestureDetectorProps = PropsWithChildren<{
  gesture: SortableGesture;
}>;

export default function SortableGestureDetector({
  children,
  gesture
}: SortableGestureDetectorProps) {
  const { autoScrollDirection } = useCommonValuesContext();
  const touchAction = autoScrollDirection === 'horizontal' ? 'pan-x' : 'pan-y';

  return (
    <SortableGestureDetectorView
      gesture={gesture}
      touchAction={touchAction}
      userSelect='none'>
      {children}
    </SortableGestureDetectorView>
  );
}
