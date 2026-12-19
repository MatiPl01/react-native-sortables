import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { SortableGridRenderItem } from 'react-native-sortables';
import Sortable from 'react-native-sortables';

type Card = { height: number; id: string };

const CARDS: Array<Card> = [
  { height: 120, id: 'Notes' },
  { height: 40, id: 'Tasks' },
  { height: 90, id: 'Ideas' }
];

export default function CollapsibleItemsExample() {
  const renderItem = useCallback<SortableGridRenderItem<Card>>(
    ({ item }) => (
      <View style={[styles.card, { height: item.height }]}>
        <Text style={styles.text}>{item.id}</Text>
      </View>
    ),
    []
  );

  return (
    <View style={styles.container}>
      <Sortable.Grid
        // highlight-next-line
        collapseSize={60}
        data={CARDS}
        renderItem={renderItem}
        rowGap={10}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    alignItems: 'center',
    backgroundColor: 'var(--ifm-color-primary)',
    borderRadius: 10,
    // highlight-next-line
    flexShrink: 1,
    justifyContent: 'center'
  },
  container: {
    padding: 10
  },
  text: {
    color: 'white',
    fontWeight: 'bold'
  }
});
