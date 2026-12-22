import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Sortable, { useItemState } from 'react-native-sortables';

function FruitCard({ name }: { name: string }) {
  const [localVotes, setLocalVotes] = useState(0);
  const [itemVotes, setItemVotes] = useItemState('votes', 0);

  function vote() {
    setLocalVotes(count => count + 1);
    setItemVotes(count => count + 1);
  }

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Sortable.Handle style={styles.handle}>
          <Text style={styles.name}>⠿ {name}</Text>
        </Sortable.Handle>
        <Pressable
          accessibilityLabel={`Vote for ${name}`}
          accessibilityRole='button'
          style={styles.button}
          onPress={vote}>
          <Text style={styles.buttonText}>+1 vote</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        <Counter label='useState' value={localVotes} />
        <Counter label='useItemState' value={itemVotes} />
      </View>
    </View>
  );
}

function Counter({ label, value }: { label: string; value: number }) {
  return (
    <View style={styles.counter}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

const FRUITS = ['Apple', 'Mango', 'Pear'];

export default function ItemStateExample() {
  return (
    <View style={styles.container}>
      <Sortable.PortalProvider>
        <Sortable.Grid
          activeItemScale={1.02}
          columns={1}
          data={FRUITS}
          enableActiveItemSnap={false}
          overDrag='none'
          renderItem={({ item }) => <FruitCard name={item} />}
          rowGap={12}
          customHandle
        />
      </Sortable.PortalProvider>
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    backgroundColor: 'var(--ifm-color-primary-dark)',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 9
  },
  buttonText: {
    color: 'var(--ifm-background-surface-color)',
    fontWeight: 'bold'
  },
  card: {
    backgroundColor: 'var(--ifm-color-emphasis-100)',
    borderRadius: 12,
    gap: 6,
    padding: 10
  },
  container: { padding: 12 },
  counter: {
    alignItems: 'center',
    backgroundColor: 'var(--ifm-background-surface-color)',
    borderRadius: 8,
    flex: 1,
    paddingVertical: 6
  },
  handle: { flex: 1, justifyContent: 'center', paddingLeft: 4 },
  label: { color: 'var(--ifm-color-emphasis-700)', fontSize: 13 },
  name: { color: 'var(--ifm-color-content)', fontSize: 16, fontWeight: 'bold' },
  row: { flexDirection: 'row', gap: 8 },
  value: { color: 'var(--ifm-color-content)', fontSize: 22, fontWeight: 'bold' }
});
