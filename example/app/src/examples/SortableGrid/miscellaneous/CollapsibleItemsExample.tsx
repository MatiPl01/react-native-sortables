import { faGripVertical } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-native-fontawesome';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import type { SortableGridRenderItem } from 'react-native-sortables';
import Sortable from 'react-native-sortables';

import {
  CheckBox,
  GridCard,
  Group,
  Screen,
  Section,
  SelectListDropdown
} from '@/components';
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

const DURATIONS = [0, 300, 700].map(value => ({ label: `${value} ms`, value }));

export default function CollapsibleItemsExample() {
  const [collapseOnPickup, setCollapseOnPickup] = useState(true);
  const [usesCustomHandle, setUsesCustomHandle] = useState(false);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [duration, setDuration] = useState(300);

  const settings = {
    collapseOnPickup,
    duration,
    snapEnabled,
    usesCustomHandle
  };

  return (
    <Screen includeNavBarHeight>
      <Group style={styles.options}>
        <CheckBox
          label='Collapse on pickup'
          selected={collapseOnPickup}
          onChange={setCollapseOnPickup}
        />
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
        <View style={styles.resize}>
          <Text style={text.label3}>Resize</Text>
          <SelectListDropdown
            options={DURATIONS}
            selected={duration}
            onSelect={setDuration}
          />
        </View>
      </Group>
      <Example {...settings} direction='vertical' />
      <Example {...settings} direction='horizontal' />
    </Screen>
  );
}

type ExampleProps = {
  collapseOnPickup: boolean;
  direction: 'horizontal' | 'vertical';
  duration: number;
  snapEnabled: boolean;
  usesCustomHandle: boolean;
};

function Example({
  collapseOnPickup,
  direction,
  duration,
  snapEnabled,
  usesCustomHandle
}: ExampleProps) {
  const isHorizontal = direction === 'horizontal';
  const [cards, setCards] = useState(INITIAL_CARDS);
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
      title={isHorizontal ? 'Horizontal' : 'Vertical'}>
      <Animated.ScrollView
        contentContainerStyle={[styles.container, IS_WEB && style.webContent]}
        horizontal={isHorizontal}
        ref={scrollableRef}>
        <Group style={markerStyle} withMargin={false} bordered center>
          <Text style={text.label2}>Start</Text>
        </Group>

        <Sortable.Grid
          {...gridLayout}
          activeItemScale={usesCustomHandle ? 1 : 1.03}
          autoScrollDirection={direction}
          autoScrollMaxOverscroll={[32, 48]}
          autoScrollMaxVelocity={750}
          collapseAnimationDuration={duration}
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
  options: {
    alignItems: 'center',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'center'
  },
  resize: { alignItems: 'center', flexDirection: 'row', gap: spacing.xs },
  verticalHandle: { position: 'absolute', right: spacing.xs },
  verticalMarker: { height: sizes.md }
});
