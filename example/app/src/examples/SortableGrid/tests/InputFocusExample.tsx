import { useRef } from 'react';
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput as NativeTextInput,
  View
} from 'react-native';
import { TextInput } from 'react-native-gesture-handler';
import type { SortableGridRenderItem } from 'react-native-sortables';
import Sortable, { useItemState } from 'react-native-sortables';

import { Screen } from '@/components';
import { IS_ANDROID, IS_IOS } from '@/constants';
import { colors, radius, sizes, spacing, text } from '@/theme';

const DATA = Array.from({ length: 20 }, (_, index) => ({
  id: index,
  name: `Exercise ${index + 1}`
}));

function ExerciseInput({ name }: { name: string }) {
  const [value, setValue] = useItemState('value', '');

  return (
    <View style={styles.card}>
      <Text style={styles.label}>{name}</Text>
      <TextInput
        keyboardType='numeric'
        placeholder={`Enter value for ${name}`}
        placeholderTextColor={colors.foreground3}
        style={styles.input}
        value={value}
        onChangeText={setValue}
      />
    </View>
  );
}

const renderExerciseItem: SortableGridRenderItem<(typeof DATA)[number]> = ({
  item
}) => <ExerciseInput name={item.name} />;

export default function InputFocusExample() {
  const scrollRef = useRef<ScrollView>(null);

  function revealFocusedInput() {
    const viewport = scrollRef.current?.getNativeScrollRef();
    const input = NativeTextInput.State.currentlyFocusedInput();
    if (!viewport || !input || !viewport.contains(input)) return;

    const overflow =
      input.getBoundingClientRect().bottom +
      spacing.md -
      viewport.getBoundingClientRect().bottom;
    if (overflow > 0) {
      scrollRef.current?.scrollTo({ y: viewport.scrollTop + overflow });
    }
  }

  return (
    <Screen includeNavBarHeight noPadding>
      <ScrollView
        automaticallyAdjustKeyboardInsets={IS_IOS}
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps='handled'
        ref={scrollRef}
        removeClippedSubviews={false}
        onLayout={IS_ANDROID ? revealFocusedInput : undefined}>
        <Sortable.Grid
          activeItemScale={1.02}
          columnGap={spacing.md}
          columns={1}
          data={DATA}
          enableActiveItemSnap={false}
          overDrag='vertical'
          renderItem={renderExerciseItem}
          rowGap={spacing.sm}
          onDragStart={() => Keyboard.dismiss()}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.background2,
    borderRadius: radius.md,
    height: sizes.xl,
    padding: spacing.md
  },
  container: {
    padding: spacing.md
  },
  input: {
    backgroundColor: colors.background1,
    borderColor: colors.background3,
    borderRadius: radius.sm,
    borderWidth: 1,
    color: colors.foreground1,
    flex: 1,
    marginTop: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    ...text.body2
  },
  label: {
    color: colors.foreground2,
    ...text.label1
  }
});
