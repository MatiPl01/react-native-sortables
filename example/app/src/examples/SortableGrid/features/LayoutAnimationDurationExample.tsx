import { memo, useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SortableGridRenderItem } from 'react-native-sortables';
import Sortable from 'react-native-sortables';

import { Button, GridCard, ScrollScreen, Section } from '@/components';
import { spacing, text } from '@/theme';
import { getItems } from '@/utils';

const ALL_ITEMS = getItems(12);
const INITIAL_ITEMS = ALL_ITEMS.slice(0, 6);
const COLUMNS = 3;

export default function LayoutAnimationDurationExample() {
  const [data, setData] = useState(INITIAL_ITEMS);

  const addItem = useCallback(() => {
    setData(prevData => {
      const nextItem = ALL_ITEMS.find(item => !prevData.includes(item));
      return nextItem ? [...prevData, nextItem] : prevData;
    });
  }, []);

  const removeItem = useCallback(() => {
    setData(prevData => prevData.slice(0, -1));
  }, []);

  const shuffleItems = useCallback(() => {
    setData(prevData => {
      const shuffledData = [...prevData];
      for (let i = shuffledData.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffledData[i], shuffledData[j]] = [
          shuffledData[j]!,
          shuffledData[i]!
        ];
      }
      return shuffledData;
    });
  }, []);

  const resetItems = useCallback(() => setData(INITIAL_ITEMS), []);

  const onItemTap = useCallback((item: string) => {
    setData(prevData => prevData.filter(i => i !== item));
  }, []);

  const renderItem = useCallback<SortableGridRenderItem<string>>(
    ({ item }) => <GridItem item={item} onTap={onItemTap} />,
    [onItemTap]
  );

  return (
    <ScrollScreen contentContainerStyle={styles.container} includeNavBarHeight>
      <View style={styles.intro}>
        <Text style={text.heading2}>layoutAnimationDuration = 50 ms</Text>
        <Text style={text.body1}>
          Add, remove, or reorder items to see the 50 ms layout animation. Tap
          an item to remove it.
        </Text>
      </View>

      <Section title='Controls'>
        <View style={styles.row}>
          <Button
            disabled={data.length >= ALL_ITEMS.length}
            title='Add'
            onPress={addItem}
          />
          <Button
            disabled={data.length === 0}
            title='Remove'
            onPress={removeItem}
          />
          <Button
            disabled={data.length < 2}
            title='Shuffle'
            onPress={shuffleItems}
          />
          <Button title='Reset' onPress={resetItems} />
        </View>
      </Section>

      <Section title='Sortable Grid'>
        <Sortable.Grid
          columnGap={spacing.sm}
          columns={COLUMNS}
          data={data}
          dimensionsAnimationType='worklet'
          layoutAnimationDuration={50}
          renderItem={renderItem}
          rowGap={spacing.sm}
          onDragEnd={({ data: newData }) => setData(newData)}
        />
      </Section>
    </ScrollScreen>
  );
}

type GridItemProps = {
  item: string;
  onTap: (item: string) => void;
};

const GridItem = memo(function GridItem({ item, onTap }: GridItemProps) {
  return (
    <Sortable.Touchable onTap={() => onTap(item)}>
      <GridCard>{item}</GridCard>
    </Sortable.Touchable>
  );
});

const styles = StyleSheet.create({
  container: {
    padding: spacing.md
  },
  intro: {
    gap: spacing.xs
  },
  row: {
    columnGap: spacing.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: spacing.xs
  }
});
