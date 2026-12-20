import { useCallback, useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import type { SortableGridRenderItem } from 'react-native-sortables';
import Sortable from 'react-native-sortables';

type Card = { height: number; id: string };

const CARDS: Array<Card> = [
  { height: 120, id: 'Notes' },
  { height: 40, id: 'Tasks' },
  { height: 90, id: 'Ideas' }
];

export default function CollapsibleItemsExample() {
  const [collapseOnPickup, setCollapseOnPickup] = useState(false);
  const [animate, setAnimate] = useState(true);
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
      <View style={styles.controls}>
        <Text style={styles.label}>Animate resize</Text>
        <Switch
          accessibilityLabel='Animate resize'
          value={animate}
          onValueChange={setAnimate}
        />
      </View>
      <View style={styles.controls}>
        <Text style={styles.label}>Collapse on pickup</Text>
        <Switch
          accessibilityLabel='Collapse on pickup'
          value={collapseOnPickup}
          onValueChange={setCollapseOnPickup}
        />
      </View>
      <Sortable.Grid
        // highlight-start
        collapseAnimationDuration={animate ? 300 : 0}
        collapseOnPickup={collapseOnPickup}
        collapseSize={60}
        // highlight-end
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
  controls: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 12
  },
  label: {
    color: 'var(--ifm-color-content)'
  },
  text: {
    color: 'white',
    fontWeight: 'bold'
  }
});
