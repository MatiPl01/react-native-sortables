import type { RefObject } from 'react';
import { useCallback, useMemo, useReducer, useRef, useState } from 'react';
import { Text } from 'react-native';
import type { SortableGridRenderItem } from 'react-native-sortables';
import Sortable from 'react-native-sortables';
import * as Menu from 'zeego/context-menu';

import { FlexCell, GridCard, ScrollScreen, Section } from '@/components';
import { IS_ANDROID } from '@/constants';
import { sizes, spacing, text } from '@/theme';

const FRUITS = ['Apple', 'Mango', 'Plum', 'Orange', 'Peach', 'Kiwi'];

const INSTRUCTIONS = IS_ANDROID
  ? 'Hold still to open the menu. Lift and tap to choose an action, or drag to close the menu and reorder.'
  : 'Hold still to open the menu. To reorder, move the item as soon as it lifts, before the menu opens.';

const increment = (count: number) => count + 1;

type FruitMenuProps = {
  dismissRef: RefObject<(() => void) | null>;
  label: string;
  flex?: boolean;
};

function FruitMenu({ dismissRef, flex, label }: FruitMenuProps) {
  const [menuKey, dismissMenu] = useReducer(increment, 0);
  const [favorite, setFavorite] = useState(false);
  const title = `${favorite ? '★' : '☆'} ${label}`;

  // Zeego has no Android dismiss command, so remount only the open menu.
  function handleOpenChange(open: boolean) {
    if (open) dismissRef.current = dismissMenu;
    else if (dismissRef.current === dismissMenu) dismissRef.current = null;
  }

  return (
    <Menu.Root
      key={menuKey}
      onOpenChange={IS_ANDROID ? handleOpenChange : undefined}>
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
    </Menu.Root>
  );
}

export default function ZeegoExample() {
  const [starts, countStart] = useReducer(increment, 0);
  const [ends, countEnd] = useReducer(increment, 0);
  const dismissRef = useRef<(() => void) | null>(null);

  const callbacks = {
    onDragEnd: countEnd,
    onDragStart: () => {
      dismissRef.current?.();
      dismissRef.current = null;
      countStart();
    }
  };

  const renderGridItem = useCallback<SortableGridRenderItem<string>>(
    ({ item }) => <FruitMenu dismissRef={dismissRef} label={item} />,
    []
  );

  const flexItems = useMemo(
    () =>
      FRUITS.map(label => (
        <FruitMenu dismissRef={dismissRef} key={label} label={label} flex />
      )),
    []
  );

  return (
    <ScrollScreen includeNavBarHeight>
      <Section description={INSTRUCTIONS} title='Long press or drag'>
        <Text style={text.label2}>
          onDragStart {starts} · onDragEnd {ends}
        </Text>
      </Section>
      <Section title='Sortable Grid'>
        <Sortable.Grid
          columnGap={spacing.xs}
          columns={3}
          data={FRUITS}
          renderItem={renderGridItem}
          rowGap={spacing.xs}
          {...callbacks}
        />
      </Section>
      <Section title='Sortable Flex'>
        <Sortable.Flex gap={spacing.xs} {...callbacks}>
          {flexItems}
        </Sortable.Flex>
      </Section>
    </ScrollScreen>
  );
}
