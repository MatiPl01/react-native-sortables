import { useEffect, useState } from 'react';
import { runOnJS, useAnimatedReaction } from 'react-native-reanimated';

import type { SortableGesture } from '../../../integrations/gesture-handler';
import { useMutableValue } from '../../../integrations/reanimated';
import {
  CommonValuesContext,
  ItemContextProvider,
  ItemsContext,
  Teleport,
  useItemsContext,
  usePortalContext
} from '../../../providers';
import type { CommonValuesContextType } from '../../../types';
import { getContextProvider } from '../../../utils';
import TeleportedItemCell, {
  type TeleportedItemCellProps
} from './TeleportedItemCell';

const CommonValuesContextProvider = getContextProvider(CommonValuesContext);
const ItemsStoreProvider = getContextProvider(ItemsContext);

type ActiveItemPortalProps = TeleportedItemCellProps & {
  commonValuesContext: CommonValuesContextType;
  gesture: SortableGesture;
  onTeleport: (isTeleported: boolean) => void;
};

export default function ActiveItemPortal({
  activationAnimationProgress,
  baseStyle,
  commonValuesContext,
  gesture,
  isActive,
  itemKey,
  onTeleport,
  position
}: ActiveItemPortalProps) {
  const items = useItemsContext();
  const { measurePortalOutlet } = usePortalContext() ?? {};

  const teleportEnabled = useMutableValue(false);
  const [teleported, setTeleported] = useState(false);

  useEffect(() => {
    if (!teleported) return;
    items.setItemTeleported(itemKey, true);
    onTeleport(true);
    return () => {
      // Apply edits in the same commit that reveals the original item.
      items.setItemTeleported(itemKey, false);
      onTeleport(false);
    };
  }, [itemKey, items, onTeleport, teleported]);

  useAnimatedReaction(
    () => activationAnimationProgress.value,
    (progress, prevProgress) => {
      if (
        prevProgress !== null &&
        progress > prevProgress &&
        !teleportEnabled.value
      ) {
        // Measure the outlet before rendering into it - the teleported item's
        // position is computed from the outlet's on-screen position.
        measurePortalOutlet?.();
        teleportEnabled.value = true;
        runOnJS(setTeleported)(true);
      } else if (progress === 0 && teleportEnabled.value) {
        teleportEnabled.value = false;
        runOnJS(setTeleported)(false);
      }
    }
  );

  if (!teleported) return null;

  const teleportedItemId = `${commonValuesContext.containerId}-${itemKey}`;
  const itemProps = { activationAnimationProgress, isActive, itemKey };

  // The portal outlet lives outside the list's provider tree.
  return (
    <Teleport id={teleportedItemId}>
      <CommonValuesContextProvider value={commonValuesContext}>
        <ItemsStoreProvider value={items}>
          <ItemContextProvider {...itemProps} gesture={gesture}>
            <TeleportedItemCell
              {...itemProps}
              baseStyle={baseStyle}
              position={position}
            />
          </ItemContextProvider>
        </ItemsStoreProvider>
      </CommonValuesContextProvider>
    </Teleport>
  );
}
