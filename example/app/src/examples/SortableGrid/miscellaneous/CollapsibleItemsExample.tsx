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
const INITIAL_CARDS: Array<Card> = getItems(15).map((id, index) => ({
  id,
  size: CARD_SIZES[index % CARD_SIZES.length]!
}));

export default function CollapsibleItemsExample() {
  return (
    <Screen includeNavBarHeight>
      <Example direction='vertical' />
      <Example direction='horizontal' collapseOnPickup />
    </Screen>
  );
}

type ExampleProps = {
  collapseOnPickup?: boolean;
  direction: 'horizontal' | 'vertical';
};

function Example({ collapseOnPickup = false, direction }: ExampleProps) {
  const isHorizontal = direction === 'horizontal';
  const [cards, setCards] = useState(INITIAL_CARDS);
  const [usesCustomHandle, setUsesCustomHandle] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const scrollableRef = useAnimatedRef<Animated.ScrollView>();

  const renderItem = useCallback<SortableGridRenderItem<Card>>(
    ({ item }) => (
      <GridCard
        height={isHorizontal ? sizes.xl : item.size}
        style={flex.shrink}
        width={isHorizontal ? item.size : undefined}>
        {usesCustomHandle ? (
          <>
            <Text style={styles.label}>{item.id}</Text>
            <Sortable.Handle
              style={[styles.handle, !isHorizontal && styles.verticalHandle]}>
              <FontAwesomeIcon color={colors.white} icon={faGripVertical} />
            </Sortable.Handle>
          </>
        ) : (
          item.id
        )}
      </GridCard>
    ),
    [usesCustomHandle, isHorizontal]
  );

  const gridLayout = isHorizontal
    ? { columnGap: spacing.xs, rowHeight: sizes.xl, rows: 1 }
    : { rowGap: spacing.xs };

  const markerStyle = isHorizontal
    ? styles.horizontalMarker
    : styles.verticalMarker;

  return (
    <Section
      fill={!isHorizontal}
      padding='none'
      title={isHorizontal ? 'Horizontal' : 'Vertical'}
      description={
        collapseOnPickup
          ? `Cards shrink to ${COLLAPSE_SIZE} points on pickup.`
          : `Cards shrink to ${COLLAPSE_SIZE} points as you drag.`
      }
      titleRight={
        <Group padding={spacing.xs} style={styles.options} withMargin={false}>
          <CheckBox
            label='Handle'
            selected={usesCustomHandle}
            onChange={setUsesCustomHandle}
          />
          <CheckBox
            label='Snap'
            selected={snapEnabled}
            onChange={setSnapEnabled}
          />
        </Group>
      }>
      <Animated.ScrollView
        contentContainerStyle={[styles.container, IS_WEB && style.webContent]}
        horizontal={isHorizontal}
        ref={scrollableRef}>
        <Group style={markerStyle} withMargin={false} bordered center>
          <Text style={text.label2}>Start</Text>
        </Group>

        <Sortable.Grid
          {...gridLayout}
          activeItemScale={usesCustomHandle ? 1 : 1.05}
          autoScrollDirection={direction}
          autoScrollMaxOverscroll={[32, 48]}
          autoScrollMaxVelocity={750}
          collapseOnPickup={collapseOnPickup}
          collapseSize={COLLAPSE_SIZE}
          customHandle={usesCustomHandle}
          data={cards}
          enableActiveItemSnap={snapEnabled}
          key={usesCustomHandle ? 'handle' : 'card'}
          overDrag={direction}
          renderItem={renderItem}
          scrollableRef={scrollableRef}
          onDragEnd={({ data }) => setCards(data)}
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
  verticalHandle: { position: 'absolute', right: spacing.xs },
  verticalMarker: { height: sizes.md }
});
