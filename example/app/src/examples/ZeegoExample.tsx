import type { PropsWithChildren, RefObject } from 'react';
import { useMemo, useReducer, useRef } from 'react';
import { Text, TurboModuleRegistry, View } from 'react-native';
import type { ManualGesture } from 'react-native-gesture-handler';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Sortable, { useItemContext, useItemState } from 'react-native-sortables';
import * as Menu from 'zeego/context-menu';

import { FlexCell, GridCard, ScrollScreen, Section } from '@/components';
import { IS_IOS } from '@/constants';
import { sizes, spacing, text } from '@/theme';

const FRUITS = ['Apple', 'Mango', 'Plum', 'Orange', 'Peach', 'Kiwi'];

const INSTRUCTIONS = IS_IOS
  ? 'Drag when the item lifts to reorder. Keep holding still to open the menu.'
  : 'Hold still to open the menu. Lift and tap to choose an action, or drag to close the menu and reorder.';

const SORTABLE_PROPS = IS_IOS
  ? {
      activeItemScale: 1.04,
      activeItemShadowOpacity: 0,
      // Match the movement allowance of iOS activateAfterLongPress.
      dragActivationDistance: 10,
      enableActiveItemSnap: false,
      inactiveItemOpacity: 1
    }
  : {};

const increment = (count: number) => count + 1;

type DismissRef = RefObject<(() => void) | null>;

function IOSMenu({ children }: PropsWithChildren) {
  const { gesture: dragGesture } = useItemContext();
  const menuRef = useRef<{ presentMenu: () => Promise<void> }>(null);

  // A pan measures movement in screen coordinates, even while the card settles.
  const menuGesture = usePanGesture({
    activateAfterLongPress: 650,
    block: dragGesture as ManualGesture,
    onActivate: () => {
      // Release bundles can defer the JSI bindings needed by presentMenu.
      TurboModuleRegistry.get('RNIUtilitiesModule');
      void menuRef.current?.presentMenu();
    },
    runOnJS: true
  });

  // The native trigger would take the touch before its menu becomes visible.
  const menuProps = {
    __unsafeIosProps: {
      ref: menuRef,
      shouldWaitForMenuToHideBeforeFiringOnPressMenuItem: false
    },
    children
  };

  return (
    <GestureDetector gesture={menuGesture}>
      <View pointerEvents='box-only'>
        <Menu.Root {...menuProps} />
      </View>
    </GestureDetector>
  );
}

function AndroidMenu({
  children,
  dismissRef
}: PropsWithChildren<{ dismissRef: DismissRef }>) {
  const [menuKey, dismissMenu] = useReducer(increment, 0);

  // Zeego has no Android dismiss command, so remount only the open menu.
  function handleOpenChange(open: boolean) {
    if (open) dismissRef.current = dismissMenu;
    else if (dismissRef.current === dismissMenu) dismissRef.current = null;
  }

  return (
    <Menu.Root key={menuKey} onOpenChange={handleOpenChange}>
      {children}
    </Menu.Root>
  );
}

const MenuRoot = IS_IOS ? IOSMenu : AndroidMenu;

type FruitMenuProps = {
  dismissRef: DismissRef;
  label: string;
  flex?: boolean;
};

function FruitMenu({ dismissRef, flex, label }: FruitMenuProps) {
  const [favorite, setFavorite] = useItemState('favorite', false);
  const title = `${favorite ? '★' : '☆'} ${label}`;

  return (
    <MenuRoot dismissRef={dismissRef}>
      <Menu.Trigger>
        {flex ? (
          <FlexCell active={favorite} size='large'>
            {title}
          </FlexCell>
        ) : (
          <GridCard active={favorite} height={sizes.lg}>
            {title}
          </GridCard>
        )}
      </Menu.Trigger>
      <Menu.Content>
        <Menu.Item key='favorite' onSelect={() => setFavorite(value => !value)}>
          <Menu.ItemTitle>
            {favorite ? `Unstar ${label}` : `Star ${label}`}
          </Menu.ItemTitle>
        </Menu.Item>
      </Menu.Content>
    </MenuRoot>
  );
}

export function ZeegoGridExample() {
  return <ZeegoExample layout='Grid' />;
}

export function ZeegoFlexExample() {
  return <ZeegoExample layout='Flex' />;
}

function ZeegoExample({ layout }: { layout: 'Flex' | 'Grid' }) {
  const [starts, countStart] = useReducer(increment, 0);
  const [ends, countEnd] = useReducer(increment, 0);
  const dismissRef: DismissRef = useRef(null);

  const sortable = useMemo(() => {
    const props = {
      ...SORTABLE_PROPS,
      onDragEnd: countEnd,
      onDragStart: () => {
        dismissRef.current?.();
        dismissRef.current = null;
        countStart();
      }
    };

    if (layout === 'Grid') {
      return (
        <Sortable.Grid
          {...props}
          columnGap={spacing.xs}
          columns={3}
          data={FRUITS}
          rowGap={spacing.xs}
          renderItem={({ item }) => (
            <FruitMenu dismissRef={dismissRef} label={item} />
          )}
        />
      );
    }

    return (
      <Sortable.Flex {...props} gap={spacing.xs}>
        {FRUITS.map(label => (
          <FruitMenu dismissRef={dismissRef} key={label} label={label} flex />
        ))}
      </Sortable.Flex>
    );
  }, [layout]);

  return (
    <ScrollScreen includeNavBarHeight>
      <Section description={INSTRUCTIONS} title='Long press or drag'>
        <Text style={text.label2}>
          onDragStart {starts} · onDragEnd {ends}
        </Text>
      </Section>
      <Section title={`Sortable ${layout}`}>{sortable}</Section>
    </ScrollScreen>
  );
}
