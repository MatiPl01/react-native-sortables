import { useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedRef } from 'react-native-reanimated';
import type {
  SortableGridDragEndCallback,
  SortableGridRenderItem
} from 'react-native-sortables';
import Sortable from 'react-native-sortables';

import { Button, GridCard, Screen } from '@/components';
import { sizes, spacing, text } from '@/theme';
import { getItems } from '@/utils';

const ITEMS = getItems(30);
const SECTION_OFFSET = 1200;

const renderItem: SortableGridRenderItem<string> = ({ item }) => (
  <GridCard height={sizes.lg}>{item}</GridCard>
);

export default function LateMountExample() {
  const { height } = useWindowDimensions();
  const scrollableRef = useAnimatedRef<Animated.ScrollView>();
  const offset = useRef(0);
  const drag = useRef<null | { start: number; first?: number }>(null);
  const [mountedAt, setMountedAt] = useState<null | number>(null);
  const [result, setResult] = useState('');

  const handleDragEnd: SortableGridDragEndCallback<string> = ({
    fromIndex,
    toIndex
  }) => {
    const sample = drag.current;
    drag.current = null;
    if (sample?.first === undefined) {
      setResult('No scroll during drag.');
      return;
    }

    const { first, start } = sample;
    const direction = first > start ? 'down' : 'up';
    setResult(
      `First scroll ${direction} from ${start} to ${first}. ` +
        (fromIndex === toIndex
          ? 'Card stayed in place.'
          : `Card ${fromIndex + 1} moved to ${toIndex + 1}.`)
    );
  };

  return (
    <Screen style={styles.container} includeNavBarHeight>
      <Text style={text.body1}>
        {mountedAt === null
          ? 'Scroll down before mounting the grid.'
          : result ||
            `Mounted at ${mountedAt}. Drag Item 4 to the bottom edge.`}
      </Text>
      <Animated.ScrollView
        ref={scrollableRef}
        scrollEventThrottle={16}
        onScroll={({ nativeEvent }) => {
          offset.current = Math.round(nativeEvent.contentOffset.y);
          if (drag.current && offset.current !== drag.current.start) {
            drag.current.first ??= offset.current;
          }
        }}>
        <View style={styles.intro}>
          <Button
            title='Scroll to section'
            onPress={() =>
              scrollableRef.current?.scrollTo({
                animated: false,
                y: SECTION_OFFSET
              })
            }
          />
        </View>
        <View style={{ minHeight: height }}>
          {mountedAt === null ? (
            <Button
              title='Mount grid'
              onPress={() => setMountedAt(offset.current)}
            />
          ) : (
            <Sortable.Grid
              columns={1}
              data={ITEMS}
              renderItem={renderItem}
              rowGap={spacing.xs}
              scrollableRef={scrollableRef}
              onDragEnd={handleDragEnd}
              onDragStart={() => {
                drag.current = { start: offset.current };
              }}
            />
          )}
        </View>
      </Animated.ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    padding: spacing.md
  },
  intro: {
    height: SECTION_OFFSET
  }
});
