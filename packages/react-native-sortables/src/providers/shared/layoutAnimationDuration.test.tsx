import { render } from '@testing-library/react-native';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import Sortable, { useCommonValuesContext } from '../../index';

let duration: null | SharedValue<number> = null;

function ProbeItem() {
  duration = useCommonValuesContext().layoutAnimationDuration;
  return <View style={styles.item} />;
}

function Grid(props: { layoutAnimationDuration?: number }) {
  return (
    <GestureHandlerRootView>
      <Sortable.Grid
        {...props}
        columns={1}
        data={['a', 'b']}
        keyExtractor={item => item}
        renderItem={() => <ProbeItem />}
      />
    </GestureHandlerRootView>
  );
}

function Flex(props: { layoutAnimationDuration?: number }) {
  return (
    <GestureHandlerRootView>
      <Sortable.Flex {...props} gap={0}>
        <View key='a' style={styles.item}>
          <ProbeItem />
        </View>
        <View key='b' style={styles.item}>
          <ProbeItem />
        </View>
      </Sortable.Flex>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  item: {
    height: 50,
    width: 300
  }
});

describe('layoutAnimationDuration', () => {
  beforeEach(() => {
    duration = null;
  });

  it('defaults to the library default on a grid', () => {
    render(<Grid />);
    expect(duration?.value).toBe(300);
  });

  it('is exposed on a grid with the configured value', () => {
    render(<Grid layoutAnimationDuration={150} />);
    expect(duration?.value).toBe(150);
  });

  it('is exposed on a flex with the configured value', () => {
    render(<Flex layoutAnimationDuration={150} />);
    expect(duration?.value).toBe(150);
  });
});
