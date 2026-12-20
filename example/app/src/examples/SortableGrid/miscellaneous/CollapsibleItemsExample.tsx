import { faGripVertical } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useCallback, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import type { SortableGridRenderItem } from 'react-native-sortables';
import Sortable from 'react-native-sortables';

import { CheckBox, GridCard, Group, Screen, Section } from '@/components';
import { IS_WEB } from '@/constants';
import { colors, flex, sizes, spacing, style, text } from '@/theme';
import { getItems } from '@/utils';

type Card = {
  id: string;
  size: number;
};

const COLLAPSE_SIZE = sizes.lg;
const CARD_SIZES = [sizes.xxxl, sizes.md, sizes.xxl, sizes.xl];
const DATA: Array<Card> = getItems(15).map((id, index) => ({
  id,
  size: CARD_SIZES[index % CARD_SIZES.length]!
}));

export default function CollapsibleItemsExample() {
  return (
    <Screen includeNavBarHeight>
      <Example />
      <Example horizontal />
    </Screen>
  );
}

function Example({ horizontal = false }: { horizontal?: boolean }) {
  const [handles, setHandles] = useState(false);
  const [snap, setSnap] = useState(true);
  const scrollableRef = useAnimatedRef<Animated.ScrollView>();

  const renderItem = useCallback<SortableGridRenderItem<Card>>(
    ({ item }) => (
      <GridCard
        height={horizontal ? sizes.xl : item.size}
        style={flex.shrink}
        width={horizontal ? item.size : undefined}>
        {handles ? (
          <>
            <Text style={styles.label}>{item.id}</Text>
            <Sortable.Handle
              resizeAlignment='center'
              style={[styles.handle, !horizontal && styles.right]}>
              <FontAwesomeIcon color={colors.white} icon={faGripVertical} />
            </Sortable.Handle>
          </>
        ) : (
          item.id
        )}
      </GridCard>
    ),
    [handles, horizontal]
  );

  const direction = horizontal ? 'horizontal' : 'vertical';
  const layout = horizontal
    ? { columnGap: spacing.xs, rowHeight: sizes.xl, rows: 1 }
    : { rowGap: spacing.xs };

  const markerStyle = horizontal
    ? styles.horizontalMarker
    : styles.verticalMarker;

  return (
    <Section
      fill={!horizontal}
      padding='none'
      title={horizontal ? 'Horizontal' : 'Vertical'}
      description={
        horizontal
          ? `Wide cards shrink to ${COLLAPSE_SIZE} points on pickup.`
          : `Tall cards shrink to ${COLLAPSE_SIZE} points as you drag.`
      }
      titleRight={
        <Group padding={spacing.xs} style={styles.options} withMargin={false}>
          <CheckBox label='Handle' selected={handles} onChange={setHandles} />
          <CheckBox label='Snap' selected={snap} onChange={setSnap} />
        </Group>
      }>
      <Animated.ScrollView
        contentContainerStyle={[styles.container, IS_WEB && style.webContent]}
        horizontal={horizontal}
        ref={scrollableRef}>
        <Group style={markerStyle} withMargin={false} bordered center>
          <Text style={text.label2}>Start</Text>
        </Group>

        <Sortable.Grid
          {...layout}
          activeItemScale={handles ? 1 : 1.05}
          autoScrollDirection={direction}
          autoScrollMaxOverscroll={[32, 48]}
          autoScrollMaxVelocity={750}
          collapseOnPickup={horizontal}
          collapseSize={COLLAPSE_SIZE}
          customHandle={handles}
          data={DATA}
          enableActiveItemSnap={snap}
          key={String(handles)}
          overDrag={direction}
          renderItem={renderItem}
          scrollableRef={scrollableRef}
        />

        <Group style={markerStyle} withMargin={false} bordered center>
          <Text style={text.label2}>End</Text>
        </Group>
      </Animated.ScrollView>
    </Section>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    padding: spacing.sm
  },
  handle: {
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.12)',
    borderRadius: spacing.xs,
    height: sizes.md,
    justifyContent: 'center',
    width: sizes.md
  },
  horizontalMarker: { height: sizes.xl, width: sizes.lg },
  label: { color: colors.white, fontSize: 12, fontWeight: 'bold' },
  options: { flexDirection: 'row', gap: spacing.sm },
  right: { position: 'absolute', right: spacing.xs },
  verticalMarker: { height: sizes.md }
});
