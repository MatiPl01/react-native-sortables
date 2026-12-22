import { act, fireEvent, render } from '@testing-library/react-native';
import { Profiler } from 'react';
import { Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { SharedValue } from 'react-native-reanimated';

import { HIDDEN_X_OFFSET } from '../../../constants';
import Sortable, {
  useIsInPortalOutlet,
  useItemContext,
  useItemState
} from '../../../index';
import { usePortalContext } from '../../../providers';
import * as ActiveItemPortal from './ActiveItemPortal';
import ItemCell, { type ItemCellProps } from './ItemCell';

// The teleport calls reanimated measure(), a no-op that warns under jest - silence it.
const originalWarn = console.warn.bind(console);
jest.spyOn(console, 'warn').mockImplementation((...args: Array<unknown>) => {
  if (typeof args[0] === 'string' && args[0].includes('measure()')) return;
  originalWarn(...(args as Parameters<typeof console.warn>));
});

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

function getActivationProgress(root: Root): SharedValue<number> {
  const progress = root.findAllByType(ActiveItemPortal.default)[0]?.props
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

function getTeleportedCell(root: Root) {
  return root.find(
    node => node.type === ItemCell && node.props.hidden === undefined
  );
}

// The reaction teleports only on an increase from a non-null previous, so seed a
// low progress before raising it to 1.
async function activateTeleport(root: Root) {
  const progress = getActivationProgress(root);
  await act(async () => {
    progress.value = 0.01;
    jest.runAllTimers();
    await flushMicrotasks();
  });
  await act(async () => {
    progress.value = 1;
    jest.runAllTimers();
    await flushMicrotasks();
  });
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

it.each(['drop', 'disable'])(
  'reveals portal edits in the first visible commit on %s',
  async action => {
    const renders = jest.fn();
    const visibleValues: Array<number> = [];
    let source: null | Root = null;

    function Counter() {
      const [count, setCount] = useItemState('count', 0);
      renders(useIsInPortalOutlet(), count);
      return <Text onPress={() => setCount(n => n + 1)}>{count}</Text>;
    }

    const recordCommit = () => {
      if (source && !source.props.hidden) {
        visibleValues.push(source.findByType(Text).props.children as number);
      }
    };

    const item = <Counter key='a' />;
    const list = (enabled: boolean) => (
      <Profiler id='portal' onRender={recordCommit}>
        <GestureHandlerRootView>
          <Sortable.PortalProvider enabled={enabled}>
            <Sortable.Flex>{item}</Sortable.Flex>
          </Sortable.PortalProvider>
        </GestureHandlerRootView>
      </Profiler>
    );
    const { rerender, UNSAFE_root: root } = render(list(true));
    await activateTeleport(root);
    source = getSourceCells(root)[0]!;
    renders.mockClear();

    const counter = getTeleportedCell(root).findByType(Text);
    fireEvent.press(counter);
    fireEvent.press(counter);
    expect(renders.mock.calls).toEqual([
      [true, 1],
      [true, 2]
    ]);

    const progress = getActivationProgress(root);
    const drop = async () => {
      await act(async () => {
        progress.value = 0;
        jest.runAllTimers();
        await flushMicrotasks();
      });
    };
    if (action === 'drop') await drop();
    else rerender(list(false));

    expect(visibleValues).toEqual([2]);
    expect(renders.mock.calls.slice(2)).toEqual([[false, 2]]);

    if (action === 'drop') {
      await activateTeleport(root);
      renders.mockClear();
      await drop();
      expect(renders).not.toHaveBeenCalled();
    }

    fireEvent.press(source.findByType(Text));
    expect(source.findByType(Text).props.children).toBe(3);
  }
);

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
