# Sortables v2 · Show day

The [library](../../packages/react-native-sortables/src) is the v2 implementation on `main`. This folder holds the gallery, test fixtures and benchmark drivers. The Fabric, Expo and web examples use the same [App](app/App.tsx).

See [measurements and remaining risks](RESULTS.md). The gallery has no connection to the test driver or a backend.

## Readiness

This is a working pre-alpha. The grid, four list adapters, SectionList moves and coordinated boards are useful for trying the interaction model. The nine exports are private experiments. The lab includes diagnostic controls and comparison paths.

A first public alpha needs a defined API and support matrix, installation and migration examples, and a packaged consumer test for every supported engine. Decide whether same-position drops should call `onDragEnd` consistently. Finish native validation for interrupted drops, instant motion, focus, selection, nested controls, recycling and scrolling on real devices.

The larger v2 scope still includes example parity with v1, general Flex, manual spans and resizing, masonry through an adapter, custom outlets, haptics, and the documentation and agent examples. Treat independent editable cross-list transfers as experimental. See the [limits by component](#what-to-evaluate).

## Source layout

Each [package entry](../../packages/react-native-sortables/package.json) points to a feature's `index.ts`. Import a feature through that index. Inside the folder, import siblings directly to avoid cycles. Use named exports and `export type` for props, handles and event types. Keep optional list engines in separate entries so a Grid consumer never loads them.

| Folder                                                                     | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                           |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [grid](../../packages/react-native-sortables/src/grid)                     | The Grid component, [cell and snapshot views](../../packages/react-native-sortables/src/grid/components), and the [drag and geometry engine](../../packages/react-native-sortables/src/grid/engine).                                                                                                                                                                                                                     |
| [lists/core](../../packages/react-native-sortables/src/lists/core)         | Row motion, slot geometry, focus retention and the controlled drop shared by list adapters.                                                                                                                                                                                                                                                                                                                              |
| [lists/adapters](../../packages/react-native-sortables/src/lists/adapters) | Each list's renderer, measurement rules, initialization and scrolling API.                                                                                                                                                                                                                                                                                                                                               |
| [transfer](../../packages/react-native-sortables/src/transfer)             | The board, [drag lifecycle](../../packages/react-native-sortables/src/transfer/core) and [predicted layouts](../../packages/react-native-sortables/src/transfer/layout). [Live](../../packages/react-native-sortables/src/transfer/live), [passive](../../packages/react-native-sortables/src/transfer/passive) and [two-pane](../../packages/react-native-sortables/src/transfer/pair) boards have independent entries. |
| [virtualization](../../packages/react-native-sortables/src/virtualization) | Scroll surfaces and edge scrolling for lists and boards. Only consumers tracking mounted rows import [window](../../packages/react-native-sortables/src/virtualization/window).                                                                                                                                                                                                                                          |
| [motion](../../packages/react-native-sortables/src/motion)                 | Grid and board placement, including the handoff to the final React layout.                                                                                                                                                                                                                                                                                                                                               |
| [shared](../../packages/react-native-sortables/src/shared)                 | Item rendering, gesture surface and common types. Pure helpers such as [moveBetween](../../packages/react-native-sortables/src/shared/moveBetween.ts) can be imported directly without loading a view.                                                                                                                                                                                                                   |

Group related functions by behavior, as in [interactionUtils](../../packages/react-native-sortables/src/shared/interactionUtils.ts). Keep platform differences in adjacent `.web.ts` or `.web.tsx` files. Separate multiline hooks with blank lines. The per-frame tween loops use indexed arrays. The optional preview clock visits a `Map` with `forEach`. See the [loop measurements](RESULTS.md#readability-and-loop-checks-on-2-january-2027).

### Add a list adapter

Start with the [test-only VirtualizedList](tests/adapters/VirtualizedList.tsx). Run `node example/lab/tests/adapters/check.cjs` from the repository root to exercise it in the browser lab without adding a package export.

1. Create a folder under [lists/adapters](../../packages/react-native-sortables/src/lists/adapters). For vertical, fixed-height rows use `PlainList` from [lists/core](../../packages/react-native-sortables/src/lists/core/index.ts). Pass its slot renderer to the engine, use `renderScrollComponent` and `tapPolicy`, and forward the stable keys and scroll callback.
2. Keep engine-specific rules in that folder. [FlashList](../../packages/react-native-sortables/src/lists/adapters/FlashList/SortableFlashList.tsx) supplies `isMeasurement` for sizing passes and a `ListController` for index jumps and queued startup commands. [SectionList](../../packages/react-native-sortables/src/lists/adapters/SectionList/SortableSectionList.tsx) uses `ListFrame` directly to map sections and headers to slots.
3. Export the component and its types through the folder's `index.ts`. Add one package subpath. Check the [entry tests](../../packages/react-native-sortables/tests/entrypoints.test.ts) and [Metro checks](scripts/imports.cjs) for the new dependency. Exercise first-to-last moves, recycling, cancellation and both scroll edges.

### Add a layout

Keep the geometry and drop decisions testable without mounting React. See [grid geometry](../../packages/react-native-sortables/src/grid/engine/geometry.ts) for the uniform case. Give a new layout its own entry and reuse the motion host when the predicted positions match the final relative layout. Check that agreement for moves, reversals, cancellation, RTL and fractional dimensions.

Cross-container moves also need [transfer geometry](../../packages/react-native-sortables/src/transfer/layout/geometry.ts) and [insertion rules](../../packages/react-native-sortables/src/transfer/layout/insertion.ts) for the new footprint. Test the source closing its gap, destination reflow under a stationary pointer and release between sections. Variable-height lists and masonry still need their own geometry.

## Try it

Run from the repository root with Node 22 and Yarn 4.

```sh
yarn install --immutable
yarn example:lab web
```

For the previous example gallery, run `SORTABLES_EXAMPLE=v1 yarn example:web start`. This uses the published 1.11.1 package as a fixed comparison. The [v1 branch](https://github.com/MatiPl01/react-native-sortables/tree/v1) contains the maintained 1.x source.

Open [the demo](http://127.0.0.1:18760). For an offline copy, run `yarn example:lab standalone` after building the web entry and open `example/lab/.out/Show-day.html`. The demo and automated test application have separate entries.

- **Grid**. Tick a checkbox. Hold a card for 140 ms, move it across several rows, release and check the same box. Try 100 items.
- **Lists**. Choose an engine, select 100,000 rows, then jump to the middle or the end. Drag close to the top or bottom edge to scroll. Each engine controls its own scroll surface and recycled window.
- **Transfers**. Move one task out of the four-card grid. Drag a second one out and hold it over another section. The remaining two cards now fit in a single row. The next heading moves up before release, and Grid + list gives the space to the queue. Empty sections keep their configured minimum drop area. Pause in a divider to stop auto-scroll and keep the last slot. Returning to the source reopens the row. Releasing above the first section or outside the visible board cancels.
- **Switch points**. Enter the first slot just below the next heading. When the section rises, move a few pixels and release. The card should stay first. Try again and move deliberately to the next slot, back to first and then to second. Board uses the predicted positions of the held card as other cards wrap. Grid + list uses row spacing and the current scroll offset.
- **Two lists**. Scroll each pane independently. Each can hold 100,000 rows. Move a checked task from FlatList into LegendList. Releasing in the gap between panes keeps the last row you hovered. This example stores completed task IDs outside the two scroll parents. The [pane implementation](../../packages/react-native-sortables/src/transfer/pair/Pane.tsx) chooses FlatList on the left and LegendList on the right. FlashList has a standalone adapter but has not been integrated into the two-pane example.

## What to evaluate

Use immutable data and a stable renderer. Use one unique item key across all sections and panes, independent of position and section. Keep `keyExtractor` stable when the key rule is unchanged. The two-pane board reuses key validation across resizes when both data arrays and the extractor keep their identities. Replace the array when editing its items.

The default `renderItem` receives only the item. A changed item, renderer, context or local state should still update. These APIs are experimental.

```tsx
import { Grid } from 'react-native-sortables';

const keyExtractor = (task: Task) => task.id;
const renderItem = ({ item }: { item: Task }) => <TaskCard task={item} />;

function Tasks({ initial }: { initial: Task[] }) {
  const [tasks, setTasks] = useState(initial);
  return (
    <Grid
      data={tasks}
      keyExtractor={keyExtractor}
      columns={3}
      itemWidth={104}
      itemHeight={90}
      gap={8}
      renderItem={renderItem}
      onDragEnd={({ data }) => setTasks(data)}
    />
  );
}
```

For Grid, the standalone lists and regular Board, use `renderItemWithIndex={({ item, index }) => …}` if the card displays its position. The live mixed board and two-pane example require item-only content. [Examples.tsx](app/Examples.tsx) shows the adapters. Each adapter has a separate [entry point](../../packages/react-native-sortables/package.json). Importing Grid does not import either third-party list. The gallery deliberately includes all the demos.

| Path                                                                                                                                                                                                                                                                                                                                                                                                                             | How it works                                                                                                                                                     | Limits                                                                                                                                                                       |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Grid](../../packages/react-native-sortables/src/grid/Grid.tsx)                                                                                                                                                                                                                                                                                                                                                                  | Relative, wrapping layout with persistent keyed children. Motion stays on the UI runtime until the drop settles. One controlled proposal supplies the new array. | Uniform dimensions. Handling an exact acceptance differs from cancellation, delayed replacements or a changed layout.                                                        |
| [FlatList](../../packages/react-native-sortables/src/lists/adapters/FlatList/SortableFlatList.tsx), [SectionList](../../packages/react-native-sortables/src/lists/adapters/SectionList/SortableSectionList.tsx), [FlashList](../../packages/react-native-sortables/src/lists/adapters/FlashList/SortableFlashList.tsx), [LegendList](../../packages/react-native-sortables/src/lists/adapters/LegendList/SortableLegendList.tsx) | The actual engines mount layout slots. A keyed layer inside the same scroll view renders the visible items and pins the active key.                              | Fixed-height vertical rows. Section headers are nonsticky. No general pass-through for every engine prop.                                                                    |
| [Board](../../packages/react-native-sortables/src/transfer/TransferBoard.tsx)                                                                                                                                                                                                                                                                                                                                                    | A single parent owns the cards across grid, wrapping and single-column regions. Projected width and height follow the destination.                               | Regions are coordinated. They cannot be arbitrarily nested independent React parents.                                                                                        |
| [Grid + list](../../packages/react-native-sortables/src/transfer/live/LiveTransferBoardWithList.tsx)                                                                                                                                                                                                                                                                                                                             | A common keyed layer keeps the real card while the grid stays above a scrolling FlatList.                                                                        | One virtual section at the end. This mode excludes wrapping. Cards can change size. Arbitrary style interpolation remains open.                                              |
| [Two lists](../../packages/react-native-sortables/src/transfer/pair/PairTransferBoard.tsx)                                                                                                                                                                                                                                                                                                                                       | A FlatList and a LegendList keep their own scroll surfaces. The real source stays pinned and hidden while a decorative preview crosses between them.             | The preview is untappable, including during settlement. A cross-parent move remounts the receiving card. Lift state by key. Native focus and selection are lost on transfer. |
| [Passive preview](../../packages/react-native-sortables/src/transfer/passive/TransferBoardWithList.tsx)                                                                                                                                                                                                                                                                                                                          | A comparison in the automated lab with a separate preview for the virtual section.                                                                               | Can remount the transferred body. Avoid this path for local form state.                                                                                                      |

### Drag work

The [switch calculation](../../packages/react-native-sortables/src/motion/utils.ts) uses the current slot to resist small reversals. In a wrapping board, the [insertion worklet](../../packages/react-native-sortables/src/transfer/layout/insertion.ts) predicts the possible landings at pickup and searches those positions during movement. A disappearing row cannot move a stationary pointer into another section. When the bottom of the board rises above the finger, move back over the visible board to complete the drop. Releasing below it cancels.

Uniform board reorders reuse geometry within the same destination. Before the first transfer, only siblings in the range crossed during this drag need motion reads. Retaining the whole crossed range allows interrupted siblings to finish when the finger reverses. Full transfers and wrapped changes still check every mounted cell.

Use immutable section data and a stable, pure key extractor. The [board model](../../packages/react-native-sortables/src/transfer/layout/model.ts) reuses validated keys on viewport changes while every section has the same data array and the same extractor. Replace arrays when changing their contents. For wrapping, keep `getItemWidth` pure and stable. When the sizing rule changes, pass a new function so that a pending drop can detect the changed geometry. A stable function reading mutable external state can return different widths for the same item.

### Commit and cancellation

Sort thresholds do not publish React order updates. Accept the returned data or sections unchanged in one owner state update. During settlement another drag is blocked. A new owner revision can invalidate the pending drag. The timeout rolls back the preview. The app must cancel any outstanding asynchronous writes of its own. Virtualized lists still render newly visible rows and the engine may run internal updates.

- A standalone list waits for the destination binding inside its 1.5 s default decision deadline. A very late binding can cancel the gesture before delivery to `onDragEnd`. A viewport height change, including some keyboard resizes, cancels the gesture.
- FlashList 2.3.3 starts with at most 128 rows until `onLoad` supplies measurements. It discards queued startup commands after 1.5 s or if a 33rd arrives before the queue flushes.
- In Grid + list, a delayed acceptance releases a distant destination for normal recycling. The adapter allows one viewport of slack for an incoming binding. In Two lists, a clipped append cancels if the receiver stays out of view for a second after settlement.
- On the web, moving a pressed node can suppress a browser click. Grid checks the dragged card, and the standalone lists and shared boards check their root for an active press. They defer publication until after release, cancellation or loss of window focus, with a one-second limit. This can delay the callback. An app that accepts asynchronously can still move the node during a later press.

**Placement.** The grid uses a private relative wrapper. On Fabric it stages displacement with `end` and `insetBlock`, and alternates a higher-priority `start` and `top` mask on the changed slots. The committed order places the real items. A guarded cleanup returns the dynamic values to zero. This uses frame ordering assumptions that need validation on each supported native configuration. On web exact acceptance clears the preview in the same commit. External revisions can capture pre-mutation DOM rectangles for recovery. The virtual layers use positioned children inside scroll content. No custom native component, teleport dependency or reparenting is used by the library.

### Text editing

Set `protectFocus` from the first render on editable grids, standalone lists and the shared board. Keep it stable. On native a focused host stays higher than moving siblings so a temporary native detach is less likely. This can put the editor above the dragged card during overlap. Lists pin the focused key independently of the drag until blur or removal. A controlled reorder searches the new slot and neighbors first. Arbitrary external data replacement can scan all keys.

The web grid blocks pickup while a field within it has focus. Browser focus tests use the controller to move an already focused item. The native gesture handlers and standalone list adapters do not specifically exclude text selection. Long pressing a field can still compete with sorting. The two independent panes do not preserve a live editor during transfer.

**What stays out of this experiment.** Full v1 compatibility, masonry, custom outlets, variable-height virtual cells, span editing, arbitrary nested scroll views, haptics integration, assistive interaction parity and production packaging still need separate work. Do not use the stress fixture as a persistent task store. Offscreen rows may be recycled normally after a gesture. Persist durable form values in item data.

## Repeat the checks

```sh
yarn test
yarn typecheck
yarn lint
yarn lib knip
yarn lib circular-dependency-check
yarn build
node example/lab/scripts/imports.cjs
node example/lab/tests/adapters/check.cjs
bash packages/react-native-sortables/tests/yoga/run.sh
ENTRY=index yarn example:lab bundle web
yarn example:lab standalone
STANDALONE=example/lab/.out/Show-day.html node example/lab/scripts/gallery-drops.cjs
COMPACT=1 ROUTES='board live pair' node example/lab/scripts/gallery-drops.cjs
ENTRY=lab yarn example:lab bundle web
node example/lab/scripts/switch-points.cjs
node example/lab/scripts/run.cjs web 'smoke/|grid/|long/|stress/|recovery/|sections/|edge/'
node example/lab/scripts/run.cjs web 'pointer/|interaction/|continuous/|focus/|pair/|shortdrop/'
node example/lab/scripts/run.cjs web 'focusstage/|focuspin/|eviction/|retention/|gesture/|tracking/'
node example/lab/scripts/run.cjs web touch
CROSSINGS=120 node example/lab/scripts/run.cjs web 'threshold/|profile/'
CLOCK=both PASSES=2 node example/lab/scripts/run.cjs web 'sweep/'
node example/lab/scripts/run.cjs web 'hold/|rollback/|external/|travel/'
ITEMS=100000 ROUNDS=100 node example/lab/scripts/run.cjs web 'soak/'
ROUNDS=6 SIZES=16,100,400 node example/lab/scripts/compare.cjs
node example/lab/scripts/summarize.cjs example/lab/traces/*.jsonl
```

The browser runner uses Playwright Core. Supply installed Playwright browser binaries or set `CHROME` to your Chromium executable. Run with `BROWSER=webkit` or `BROWSER=firefox` to change engines. The compare runner alternates the published 1.11.1 grid and this prototype using real pointer input and the same cards. Round zero warms up each size. Timings include the host browser and cannot establish native frame rates.

The runner writes JSON lines to `example/lab/traces` or `RESULTS`. For small arrays it checks every ID directly. For long fixtures it checks count per section, exact ID domain, no duplicates, first and last six items and an independently calculated order fingerprint. The scripted controller and real gestures share movement and release logic. Keep scripted results separate from real touch and recorded presentation.

For manual input tests run `node example/lab/scripts/interactive.cjs ios` or replace `ios` with `android`. Send one JSON object per line. Type digits with the device keyboard at the two points indicated below. Use `exit` when done. To test a moving sibling, change the drag to `[0,4]`.

```jsonl
{"op":"open","fixture":{"route":"grid","count":12,"editable":true}}
{"op":"editor","action":"focus"}
{"op":"editor","action":"select","start":0,"end":12}
```

Type `1234`. Check the draft, select its middle two digits, then move the card.

```jsonl
{"op":"status"}
{"op":"editor","action":"select","start":1,"end":3}
{"op":"clear"}
{"op":"action","name":"drag","args":[1,4]}
{"op":"status"}
```

When the operation is idle, type `9`, then `8`, without refocusing or tapping the field. Read status after each digit. Expected values are `194` and `1984`. Send `{"op":"editor","action":"blur"}` and check that `ended` equals `1984`. Browser tests use an independent filled-input check.

### Local native fixtures

From the repository root, run `JOBS=1 bash example/lab/scripts/native.sh ios` or `JOBS=1 bash example/lab/scripts/native.sh android` on macOS with the Fabric example's normal dependencies. The build stages the tracked example host in `example/lab/.build` with its own bundle identifier, `dev.sortables.prototype`. It targets Apple silicon simulators and arm64 Android by default. Output lives under `example/lab/.out`. Rebuild after native dependency changes with `UPDATE_PODS=1 REBUILD=1`.

Use `ENTRY=lab` with the build commands for the private automated test host. It polls only the local runner on loopback port 18761. Use a dedicated test emulator with `adb reverse` for that port. Launch the lab and replace `web` with `ios` or `android` in the runner command. Pointer and browser DOM tests require web. The [optional native probe](tests/presentation/README.md) records presentation or draw samples in the staged test app. It has no role in the sorting implementation.

Use the following commands with the lab foregrounded on the dedicated Android emulator. Set `ANDROID_SERIAL` to its actual serial. To repeat the first command on the simulator, change the platform to `ios`.

```sh
ITEMS=100000 ROUNDS=10 CROSSINGS=120 node example/lab/scripts/run.cjs android 'soak/|threshold/|profile/'
GFX=1 CLOCK=both PASSES=3 node example/lab/scripts/run.cjs android 'sweep/'
GFX=1 CLOCK=reverse PASSES=3 node example/lab/scripts/run.cjs android 'sweep/'
PAIRED_TRACE=example/lab/.out/pair.jsonl node example/lab/scripts/interactive.cjs android
```

In the interactive session, send `{"op":"prepare","count":400,"round":1,"legacy":false}`. Wait for the ready response, then send `{"op":"frames","active":true}`. In a second terminal use the centers of the reported origin and target, converted to physical screen pixels using the device density. Account for the app window origin. Confirm that the starting card is visible before dragging.

```sh
adb -s "$ANDROID_SERIAL" shell dumpsys gfxinfo dev.sortables.prototype reset
adb -s "$ANDROID_SERIAL" shell input draganddrop "$x0" "$y0" "$x1" "$y1" 690
sleep 1
adb -s "$ANDROID_SERIAL" shell dumpsys gfxinfo dev.sortables.prototype
```

Send `{"op":"finish"}` in the interactive session. Check for one event, valid order, no failure reason and the resting error. Repeat with `"legacy":true` in the prepare command, alternating the starting implementation across pairs. The Android counters and the callback trace measure different stages of frame production.
