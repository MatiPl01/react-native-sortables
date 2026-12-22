import { act, fireEvent, render } from '@testing-library/react-native';
import { type ComponentProps, Profiler } from 'react';
import { Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import { HIDDEN_X_OFFSET } from '../../../constants';
import Sortable, {
  useIsInPortalOutlet,
  useItemContext,
  useItemState
} from '../../../index';
import { Teleport, usePortalContext } from '../../../providers';
import * as ActiveItemPortal from './ActiveItemPortal';
import ItemCell, { type ItemCellProps } from './ItemCell';

const mockContainer = { pageX: 20, pageY: 400 };

jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual<object>('react-native-reanimated'),
  __esModule: true,
  measure: () => ({ ...mockContainer })
}));

type Root = ReturnType<typeof render>['UNSAFE_root'];

// runOnJS(setTeleported) resolves on the microtask queue, which fake timers don't
// advance; the teleport chains a few nested ticks, so drain several in sequence.
const flushMicrotasks = async () => {
  for (let i = 0; i < 5; i++) {
    // eslint-disable-next-line no-await-in-loop
    await Promise.resolve();
  }
};

function renderGridWithPortal() {
  return render(
    <GestureHandlerRootView>
      <Sortable.PortalProvider>
        <Sortable.Grid
          columns={3}
          data={['a', 'b', 'c']}
          renderItem={({ item }) => (
            <View style={{ height: 50, width: 50 }}>
              <Text>{item}</Text>
            </View>
          )}
        />
      </Sortable.PortalProvider>
    </GestureHandlerRootView>
  );
}

function getActivationProgress(root: Root, index = 0): SharedValue<number> {
  const progress = root.findAllByType(ActiveItemPortal.default)[index]?.props
    .activationAnimationProgress as SharedValue<number> | undefined;
  if (!progress) {
    throw new Error('ActiveItemPortal activationAnimationProgress not found');
  }
  return progress;
}

// Source cells carry a boolean `hidden` prop; the teleported copy never does.
function getSourceCells(root: Root) {
  return root
    .findAllByType(ItemCell)
    .filter(node => typeof node.props.hidden === 'boolean');
}

function getTeleportedCell(root: Root, source?: Root) {
  return root.find(
    node =>
      node.type === ItemCell &&
      node.props.hidden === undefined &&
      (!source || node.props.itemKey === source.props.itemKey)
  );
}

async function setProgress(progress: SharedValue<number>, value: number) {
  await act(async () => {
    progress.value = value;
    jest.runAllTimers();
    await flushMicrotasks();
  });
}

// The reaction teleports only on an increase from a non-null previous, so seed a
// low progress before raising it to 1.
async function activateTeleport(root: Root, index = 0) {
  const progress = getActivationProgress(root, index);
  await setProgress(progress, 0.01);
  await setProgress(progress, 1);
  await act(async () => {
    jest.runAllTimers();
    await flushMicrotasks();
  });
}

// The hidden source's inner view always carries opacity:0 (plus a left offset
// on Paper); collect that style to assert how it is hidden.
function getHiddenSourceOpacityStyles(root: Root): Array<unknown> {
  const hiddenSource = getSourceCells(root).find(c => c.props.hidden === true);
  if (!hiddenSource) return [];
  return hiddenSource
    .findAll(
      node =>
        !!node.props?.style &&
        JSON.stringify(node.props.style).includes('"opacity":0')
    )
    .map(node => node.props.style as unknown);
}

type FabricGlobal = { nativeFabricUIManager?: unknown };

async function withFabric<T>(value: boolean, fn: () => Promise<T>): Promise<T> {
  const prev = (globalThis as FabricGlobal).nativeFabricUIManager;
  (globalThis as FabricGlobal).nativeFabricUIManager = value ? {} : undefined;
  try {
    return await fn();
  } finally {
    (globalThis as FabricGlobal).nativeFabricUIManager = prev;
  }
}

it('follows the source cell when the list scrolls during a portal drop', async () => {
  const { UNSAFE_root: root } = renderGridWithPortal();
  const first = root.findAllByType(ActiveItemPortal.default)[0]!;
  const { commonValuesContext, itemKey, position } =
    first.props as ComponentProps<typeof ActiveItemPortal.default>;
  act(() => {
    commonValuesContext.activeItemKey.value = itemKey;
    position.value = { x: 10, y: 30 };
  });
  await activateTeleport(root);

  const copy = getTeleportedCell(root).props as ItemCellProps;
  act(() => {
    commonValuesContext.activeItemKey.value = null;
    position.value = { x: 40, y: 60 };
    jest.runAllTimers();
  });
  expect(copy.layoutStyleValue.value.transform).toEqual([
    { translateX: 40 },
    { translateY: 60 }
  ]);

  mockContainer.pageY = 300;
  act(() => {
    position.value = { x: 80, y: 75 };
    jest.runAllTimers();
  });
  expect(copy.layoutStyleValue.value.transform).toEqual([
    { translateX: 80 },
    { translateY: -25 }
  ]);
  mockContainer.pageY = 400;
});

it('matches the measured Flex item even when its style is removed mid-drag', async () => {
  let portal: ReturnType<typeof usePortalContext>;
  function Row() {
    portal = usePortalContext();
    const { itemKey } = useItemContext();
    return <Text>{itemKey}</Text>;
  }

  const itemStyle = { maxWidth: '75%', padding: 5, width: '100%' } as const;
  const flex = (constrained: boolean) => (
    <GestureHandlerRootView>
      <Sortable.PortalProvider>
        <Sortable.Flex
          itemStyle={constrained ? itemStyle : undefined}
          width='fill'>
          <Row key='a' />
        </Sortable.Flex>
      </Sortable.PortalProvider>
    </GestureHandlerRootView>
  );

  const { rerender, UNSAFE_root: root } = render(flex(true));
  const source = getSourceCells(root)[0]!;
  const measure = (width: number, height: number) => {
    fireEvent(source, 'layout', { nativeEvent: { layout: { height, width } } });
    act(() => {
      jest.runAllTimers();
    });
  };

  measure(240, 50);
  await activateTeleport(root);

  act(() => {
    portal!.portalOutletMeasurements.value = {
      height: 800,
      pageX: 0,
      pageY: 0,
      width: 640,
      x: 0,
      y: 0
    };
    portal!.activeItemAbsolutePosition.value = { x: 10, y: 50 };
    jest.runAllTimers();
  });
  const expectCopySize = (width: number, height: number) => {
    const copy = getTeleportedCell(root);
    const { baseStyle, layoutStyleValue } = copy.props as ItemCellProps;
    expect(copy.findByType(Text).props.children).toBe(source.props.itemKey);
    expect(baseStyle?.cell).toBeUndefined();
    expect(baseStyle?.content).toBe(
      (source.props as ItemCellProps).baseStyle?.content
    );
    expect(layoutStyleValue.value).toMatchObject({ height, width });
  };

  expectCopySize(240, 50);
  rerender(flex(false));
  measure(300, 60);
  expectCopySize(300, 60);
});

it('updates item content without re-rendering the portal', async () => {
  const renderPortal = jest.spyOn(ActiveItemPortal, 'default');
  const list = (label: string) => (
    <GestureHandlerRootView>
      <Sortable.PortalProvider>
        <Sortable.Flex>
          <Text key='a'>{label}</Text>
        </Sortable.Flex>
      </Sortable.PortalProvider>
    </GestureHandlerRootView>
  );
  const { getAllByText, rerender, UNSAFE_root: root } = render(list('First'));
  renderPortal.mockClear();
  rerender(list('Second'));
  expect(renderPortal).not.toHaveBeenCalled();

  await activateTeleport(root);
  renderPortal.mockClear();
  rerender(list('Third'));
  expect(getAllByText('Third', { includeHiddenElements: true })).toHaveLength(
    2
  );
  expect(renderPortal).not.toHaveBeenCalled();
  renderPortal.mockRestore();
});

function renderCounters(...initialValues: Array<number>) {
  const initialize = jest.fn((value: number) => value);
  const renders = jest.fn();
  const visibleValues: Array<number> = [];
  let sources: Array<Root> = [];

  function Counter({ initial }: { initial: number }) {
    const [count, setCount] = useItemState('count', () => initialize(initial));
    renders(useIsInPortalOutlet(), count);
    return <Text onPress={() => setCount(n => n + 1)}>{count}</Text>;
  }

  const recordCommit = () => {
    for (const cell of sources) {
      if (!cell.props.hidden) {
        visibleValues.push(cell.findByType(Text).props.children as number);
      }
    }
  };

  const items = initialValues.map(initial => (
    <Counter initial={initial} key={initial} />
  ));
  const list = (enabled: boolean) => (
    <Profiler id='portal' onRender={recordCommit}>
      <GestureHandlerRootView>
        <Sortable.PortalProvider enabled={enabled}>
          <Sortable.Flex>{items}</Sortable.Flex>
        </Sortable.PortalProvider>
      </GestureHandlerRootView>
    </Profiler>
  );
  const { rerender, UNSAFE_root: root } = render(list(true));
  sources = getSourceCells(root);

  return {
    disablePortal: () => rerender(list(false)),
    initialize,
    portal: (index = 0) =>
      getTeleportedCell(root, sources[index]).findByType(Text),
    renders,
    root,
    sources,
    visibleValues
  };
}

it.each(['drop', 'disable'])(
  'reveals portal edits in the first visible commit on %s',
  async action => {
    const { disablePortal, portal, renders, root, sources, visibleValues } =
      renderCounters(0);
    await activateTeleport(root);
    visibleValues.length = 0;
    renders.mockClear();

    fireEvent.press(portal());
    // Gestures can still reach the hidden original. Its updater must see 1.
    fireEvent.press(sources[0]!.findByType(Text));
    expect(renders.mock.calls).toEqual([
      [true, 1],
      [true, 2]
    ]);

    const progress = getActivationProgress(root);
    const drop = () => setProgress(progress, 0);
    if (action === 'drop') await drop();
    else disablePortal();

    expect(visibleValues).toEqual([2]);
    expect(renders.mock.calls.slice(2)).toEqual([[false, 2]]);

    if (action === 'drop') {
      await activateTeleport(root);
      renders.mockClear();
      await drop();
      expect(renders).not.toHaveBeenCalled();
    }

    const original = sources[0]!.findByType(Text);
    fireEvent.press(original);
    expect(original.props.children).toBe(3);
  }
);

it('keeps edits with each item when the next pickup overlaps the previous drop', async () => {
  const { initialize, portal, renders, root, sources, visibleValues } =
    renderCounters(10, 20);
  const progressA = getActivationProgress(root);
  const progressB = getActivationProgress(root, 1);

  fireEvent.press(sources[1]!.findByType(Text));
  await activateTeleport(root);
  fireEvent.press(portal(0));
  await setProgress(progressA, 0.5);
  await activateTeleport(root, 1);
  expect(portal(0).props.children).toBe(11);
  expect(portal(1).props.children).toBe(21);
  renders.mockClear();
  fireEvent.press(portal(1));
  expect(renders.mock.calls).toEqual([[true, 22]]);

  visibleValues.length = 0;
  await setProgress(progressA, 0);
  expect(new Set(visibleValues)).toEqual(new Set([11]));
  expect(portal(1).props.children).toBe(22);
  expect(sources[1]!.findByType(Text).props.children).toBe(21);
  await setProgress(progressB, 0);
  expect(new Set(visibleValues)).toEqual(new Set([11, 22]));

  await activateTeleport(root);
  expect(portal(0).props.children).toBe(11);
  expect(initialize).toHaveBeenCalledTimes(2);
});

it('does not expose partial edits when a field unmounts inside the portal', async () => {
  const renders = jest.fn();

  function Detail({ close }: { close: () => void }) {
    const [label, setLabel] = useItemState('label', 'Open');
    renders(useIsInPortalOutlet(), label);
    return (
      <Text
        onPress={() => {
          setLabel('Cleared');
          close();
        }}>
        {label}
      </Text>
    );
  }

  function Row() {
    const [open, setOpen] = useItemState('open', true);
    return open ? <Detail close={() => setOpen(false)} /> : <Text>Closed</Text>;
  }

  const { UNSAFE_root: root } = render(
    <GestureHandlerRootView>
      <Sortable.PortalProvider>
        <Sortable.Flex>
          <Row key='a' />
        </Sortable.Flex>
      </Sortable.PortalProvider>
    </GestureHandlerRootView>
  );
  await activateTeleport(root);
  renders.mockClear();
  fireEvent.press(getTeleportedCell(root).findByType(Text));
  expect(getTeleportedCell(root).findByType(Text).props.children).toBe(
    'Closed'
  );
  await setProgress(getActivationProgress(root), 0);
  expect(renders).not.toHaveBeenCalledWith(false, 'Cleared');
  expect(getSourceCells(root)[0]!.findByType(Text).props.children).toBe(
    'Closed'
  );
});

it('updates a field in a nested list rendered in the portal', () => {
  function Row() {
    const [label, setLabel] = useItemState('label', 'Open');
    return <Text onPress={() => setLabel('Closed')}>{label}</Text>;
  }

  const { UNSAFE_root: root } = render(
    <GestureHandlerRootView>
      <Sortable.PortalProvider enabled>
        <Teleport id='outer'>
          <Sortable.Flex>
            <Row key='inner' />
          </Sortable.Flex>
        </Teleport>
      </Sortable.PortalProvider>
    </GestureHandlerRootView>
  );

  const label = root.findByType(Text);
  fireEvent.press(label);
  expect(label.props.children).toBe('Closed');
});

it('teleports exactly one copy and hides the in-grid source', async () => {
  const tree = renderGridWithPortal();
  const root = tree.UNSAFE_root;

  expect(root.findAllByType(ItemCell)).toHaveLength(3);
  expect(getSourceCells(root)).toHaveLength(3);
  expect(getSourceCells(root).some(c => c.props.hidden === true)).toBe(false);

  await activateTeleport(root);

  const allCells = root.findAllByType(ItemCell);
  const sourceCells = getSourceCells(root);
  const teleportedCount = allCells.length - sourceCells.length;

  expect(allCells).toHaveLength(4);
  expect(teleportedCount).toBe(1);
  const copy = getTeleportedCell(root);
  expect(copy.props.baseStyle).toBe(sourceCells[0]!.props.baseStyle);
  expect(sourceCells.filter(c => c.props.hidden === true)).toHaveLength(1);

  tree.unmount();
});

it('hides the teleported source with opacity only (no off-screen offset) on Fabric', async () => {
  await withFabric(true, async () => {
    const tree = renderGridWithPortal();
    const root = tree.UNSAFE_root;

    await activateTeleport(root);

    const opacityStyles = getHiddenSourceOpacityStyles(root);
    expect(opacityStyles.length).toBeGreaterThan(0);

    const flat = JSON.stringify(opacityStyles);
    expect(flat).toContain('"opacity":0');
    // No off-screen offset, so the source keeps its hit-test frame and its
    // Sortable.Touchable Tap/LongPress are not cancelled while teleported.
    expect(flat).not.toContain(`"left":${HIDDEN_X_OFFSET}`);

    tree.unmount();
  });
});

it('hides the teleported source with the off-screen offset on Paper', async () => {
  await withFabric(false, async () => {
    const tree = renderGridWithPortal();
    const root = tree.UNSAFE_root;

    await activateTeleport(root);

    const opacityStyles = getHiddenSourceOpacityStyles(root);
    expect(opacityStyles.length).toBeGreaterThan(0);

    // Paper keeps the off-screen offset as its reliable hide.
    expect(JSON.stringify(opacityStyles)).toContain(
      `"left":${HIDDEN_X_OFFSET}`
    );

    tree.unmount();
  });
});
