# Sortables v2 prototype measurements

Local runs began on 27 December 2026 in an isolated worktree based on `3024afcf`. The most recent checks appear first. The app uses Fabric and the web entry uses React Native Web. These measurements predate the move into `packages/react-native-sortables`. The current lab compares against the published 1.11.1 package.

The local dependency versions were React 19.3.1, React Native 0.89.1, React Native Web 0.22.0, Reanimated 4.8.1, Worklets 0.14.1, Gesture Handler 3.5.1, FlashList 2.3.3 and LegendList 3.10.0.

## Feature directories and entry points on 2 January 2027

The grouped prototype below is the baseline. All nine package import paths stayed the same. The source grew from 73 to 89 non-test TypeScript files, including 2 and 18 `index.ts` files respectively. After matching renamed files, the 27 production Metro graphs reached the same implementation modules and optional dependencies. Each entry gained four to six re-export modules.

The table gives the increase in minified JavaScript bytes summed across reachable prototype modules. It excludes dependencies and packaging overhead. iOS and Android had the same changes. Entries share modules, so adding the rows would double-count them.

| Entry                 | Native bytes added | Web bytes added |
| --------------------- | -----------------: | --------------: |
| Grid                  |              2,360 |           2,420 |
| FlatList              |              2,446 |           2,446 |
| SectionList           |              2,451 |           2,451 |
| FlashList             |              2,512 |           2,512 |
| LegendList            |              2,450 |           2,450 |
| Board                 |              2,449 |           2,499 |
| Passive transfer list |              3,231 |           3,281 |
| Live grid and list    |              3,255 |           3,305 |
| Two lists             |              1,551 |           1,515 |

A separate esbuild web consumer importing all nine entries went from 111,688 to 111,746 minified bytes and from 38,275 to 38,446 gzipped bytes with external dependencies excluded. These measurements describe bundle size only.

The [test-only VirtualizedList adapter](tests/adapters/VirtualizedList.tsx) used the same list core as the four shipped in the prototype. The [fixture](tests/adapters/check.cjs) substituted it for the demo's FlatList import. It passed local and distant reorders with 48 and 100,000 rows and auto-scroll in both directions in Chromium. FlashList now owns its measurement predicate. The generic list frame only needs to know whether a slot represents a visible row.

- A replay across 360 boards and 26,689 states matched all 1,431,076 cell position and size comparisons. The Yoga fixture found zero errors in 95,040 positions. Its early-reset control found 12,240.
- Both versions created zero fixed-grid elements and rendered zero fixed item bodies over 100 scroll window shifts. Five resizes of two 100,000-item panes caused zero new key extractions after validation in either version.
- Both TypeScript configurations, lint, formatting, 156 source tests and three presentation trace checks passed. The source suite now discovers worklet files recursively and checks entry imports for cycles. A separate consumer resolved all nine web entries and type-checked their public imports.
- All 109 Chromium lab cases and 18 simulated touch cases passed. The lab included a 100,000-row stress case for each of the four list engines. The offline consumer passed transfer checks in Chromium, Firefox and WebKit and first-to-last moves with all four lists in Chromium.
- Both native lab bundles compiled to Hermes bytecode. This pass did not rerun native UI or hardware timing tests.

## Grouping related helpers on 2 January 2027

The previous readability pass is the baseline. Grouping helpers reduced the number of non-test TypeScript files in `src` from 82 to 73. The number under 25 lines fell from 21 to 8. The remaining small files are platform-specific implementations, entry points and the shared slot view.

The following changes measure the sum of minified JavaScript bytes in reachable prototype modules from production Metro graphs. They exclude third-party libraries, the app and packaging overhead. The native columns apply to both iOS and Android. Negative values mean fewer bytes. These measurements do not establish a change in frame rate.

| Entry                           | Native modules | Web modules | Native byte change | Web byte change |
| ------------------------------- | -------------: | ----------: | -----------------: | --------------: |
| Grid                            |        18 → 16 |     16 → 14 |                 +3 |            +186 |
| FlatList and LegendList, each   |        18 → 15 |     18 → 15 |               −654 |            −521 |
| SectionList and FlashList, each |        19 → 16 |     19 → 16 |               −654 |            −521 |
| Board                           |        24 → 20 |     21 → 18 |               −245 |            −120 |
| Passive transfer list           |        30 → 25 |     27 → 23 |             −5,452 |          −3,011 |
| Live grid and list              |        34 → 28 |     33 → 28 |             −5,594 |          −3,026 |
| Two lists                       |        21 → 18 |     20 → 18 |             −5,269 |          −2,411 |

Most of the savings came from separating shared scrolling calculations from standalone list geometry. The grid gained a small amount of code from grouping platform and interaction helpers. All 27 platform and entry combinations retained their optional dependency boundaries. The Metro checks now also verify that standalone row motion and geometry stay out of transfer boards.

The shared transfer check matched both previous implementations on 746,496 combinations of source, destination, count, capacity and disabled state. A separate replay of 360 boards matched all 1,431,076 sampled cell positions and sizes. The Yoga fixture checked 95,040 positions with zero errors. Its early-reset control detected 12,240 errors.

All 132 source tests, three trace checks, 54 Chromium lab checks and 18 simulated touch checks passed. Both TypeScript configurations, lint and formatting passed. The sample consumer resolved all nine web entries. Its offline gallery passed board, grid-to-list and two-list transfer checks in Chromium, Firefox and WebKit. The native lab bundles compiled to Hermes bytecode. This pass did not rerun native UI or hardware timing tests.

## Readability and loop checks on 2 January 2027

The baseline here is the optimized local prototype described in the next section. This pass kept all nine entry points and their targets. The native grid loads 18 local modules, down from 19 after inlining its focus helper. The web grid still loads 16. After accounting for the helper and renamed files, the reachable modules and optional list dependencies matched across all 27 entry and platform combinations.

The source under `src` went from 83 to 82 non-test TypeScript files. The line count rose from 8,617 to 8,940, including 292 additional blank lines. An AST check found spacing around all 152 multiline hooks it identified across the implementation and app.

### Work avoided

| Operation                                                      |    Before | After |
| -------------------------------------------------------------- | --------: | ----: |
| Motion reads per adjacent wrapped reorder, 400 cards           |       405 |     2 |
| Fixed grid elements created while scrolling a list by 100 rows |    40,000 |     0 |
| Fixed grid item body renders over the same scroll              |         0 |     0 |
| Key extractions over five resizes of two 100,000-item panes    | 1,000,000 |     0 |

The wrapped board moved between adjacent slots near the start, middle and end. Updates follow changed positions until the packing agrees again. A height change or transfer requires checking the wider layout. Geometry prediction and a scan of mounted cells still take work. A separate seeded comparison of 360 boards found identical positions across 26,689 sampled states and 1,431,076 cell comparisons, including reversals and cancellations.

The React test used the real live layer with simulated platform views and motion values. It kept 400 fixed cards, 100,000 queue items and 24 mounted rows. Both versions created 2,400 virtual row elements and rendered 100 new row bodies. Replacing a fixed item still updated the content. The two-pane test used the real controller with synchronous scheduling. Both versions validated 200,000 keys on the first observation. Replacing data with duplicate keys still failed validation.

### Loop measurements

The table gives median CPU microseconds per update with 400 moving items. Each variant used the production Worklets transform. The indexed version matched the emitted worklet text in both native lab bundles. The experiment ran three times per engine, rotating loop order, warming up for five batches and taking the median of nine batches per run.

| Engine and function     | `for...of` | Indexed `for` | `forEach` |
| ----------------------- | ---------: | ------------: | --------: |
| Desktop Hermes grid     |     26.001 |        24.958 |    31.738 |
| Desktop Hermes transfer |     38.208 |        38.549 |    47.665 |
| Node V8 grid            |      6.675 |         4.525 |     6.500 |
| Node V8 transfer        |      4.450 |         4.325 |     4.125 |

At 24 moving items the two plain loops were within 0.14 µs of each other on desktop Hermes. An earlier test of the transfer function before the Worklets transform favored indexed iteration by about 5% at 400 items. That lead disappeared with the generated code. Both per-frame array loops now use indexed iteration for consistency. The one-time immediate grid release still uses `for...of`.

The following before and after comparisons used the source functions bundled for desktop runners. Values are median CPU microseconds over four runs per version. The wrapped reorder uses zero animation duration and counts reads of instrumented motion values. The optional grid clock updates a map of active slides with simulated frame callbacks.

| Operation                                    | Hermes before | Hermes after | V8 before | V8 after |
| -------------------------------------------- | ------------: | -----------: | --------: | -------: |
| Adjacent wrapped reorder at index 201 of 400 |       252.790 |       34.716 |    28.343 |    9.526 |
| Optional grid preview, 24 slides             |         5.925 |        3.710 |     0.712 |    0.750 |
| Optional grid preview, 400 slides            |        94.965 |       56.755 |    10.575 |   11.175 |

Using `Map.forEach` for preview skips unpacking iterator entries. It saved about 38 µs at 400 slides on desktop Hermes and cost 0.6 µs on V8. The runtime and collection both matter.

The desktop runners used Node 22.23.2 and macOS Hermes 250829098.0.17 with bytecode version 98. The app compiler emits version 99. In-memory motion values omit the cost of Reanimated scheduling, Fabric, drawing and user input. These numbers measure CPU work in isolation. They do not predict device FPS.

### Verification

All 128 source tests and three trace checks passed, along with native and web type checks, lint, formatting and the Metro checks. The browser lab passed 48 gesture and tracking checks, 18 simulated touch checks and 48 additional interaction, focus and recovery checks. A 100,000-row Chromium FlatList had zero item renders during repeated threshold crossings in both movement modes. The live board committed the previewed row at starting offsets of 0, 1,040 and 364,000.

The offline gallery passed in Chromium, Firefox, WebKit and a compact Chromium viewport. The iOS and Android lab bundles compiled to Hermes bytecode. This pass did not exercise either native UI. Device gestures, focus, recycling and frame timing remain open.

## Optimization checks on 2 January 2027

Baseline is the previous local switch-point prototype. The stable package is unchanged. The counts measure individual operations and do not establish an equivalent change in frame rate.

| Work measured                                                               |  Before | After |
| --------------------------------------------------------------------------- | ------: | ----: |
| Chromium FlatList style assignments, top mode                               |   1,610 | 64–68 |
| Chromium FlatList style assignments, transform mode                         |   1,608 | 64–67 |
| Candidate row array accesses for the last of 1,000 full-width wrapped cards |   2,999 |    19 |
| Motion reads per adjacent uniform reorder beside 400 wrapped cards          |     406 |     2 |
| Motion reads per adjacent reorder inside 400 wrapped cards                  |     406 |   406 |
| Key extractions per viewport resize, four grid cards and 100,000 rows       | 100,004 |     0 |

The browser check counted writes to `top`, `transform` and `zIndex` during 20 back-and-forth crossings between adjacent rows of a 100,000-item FlatList with 24 mounted rows. Both modes had zero item renders during the measured interval. Ranges cover four runs during the optimization pass. The final run recorded 66 and 67 writes, respectively, and zero repeats of the current CSS value. Animation frame counts can vary. The wrapped lookup count uses a proxy around the predicted row array. It excludes the one-time layout prediction at pickup. The motion check used the actual selection and transfer functions in Node with zero duration and instrumented motion values. The range shortcut still checks cell membership. For the resize comparison, the same immutable data and extractor went through 24 viewport changes. The first preparation still validates every key.

### Code and build size

The private prototype grew from 8,445 lines across 78 source files to 8,617 lines across 83 files. This counts all physical lines in TypeScript and TSX under `src`, including comments, excluding tests. It includes both platforms and every experimental adapter. The added code includes selection guards and separates shared geometry from platform-specific gesture handling.

The standalone browser gallery grew from 1,943,508 to 1,945,289 bytes. The Metro web lab went from 2,294,657 to 2,252,790 bytes. These are different applications, each compared with its own previous build. Neither number is the incremental download size of a single adapter.

### Regression coverage

- The [Chromium release checks](scripts/pointer.cjs) send the last move over index 2 and release over index 4. In the baseline, Grid and all four list engines committed index 2. They now read the final release position.
- An alternating 48 and 50 point displacement around a 49 point grid boundary switched on every sample in the baseline. Both axes in LTR and RTL now hold until the deliberate crossing, then allow reversal.
- The [transfer tests](../../packages/react-native-sortables/src/transfer/core/drag.test.ts) exercise a wrapped row disappearing on local and incoming moves, reversal past a narrow neighbor, displaced disabled and full sections, final-row column selection and retargeting while siblings are moving.
- A deterministic replay across 800 generated three-section boards repeated the same pointer event after each valid selection inside the projected board. Before clamping the target row ahead of column selection, 50 of 59,645 samples changed slots. Afterward none did. This count excludes coordinates beyond the shorter board, which have separate cancellation tests. Another regression case covers the last wrapped section temporarily growing beyond its initial height and then losing a row. A repeated event there holds the last preview. Releasing below the shorter layout cancels, and moving back into it commits.
- A reflow after a grid removal left one reset bound in viewport coordinates. At offset 1,040, the same movement that advanced from index 0 to 1 at the top stayed at 20 instead of advancing to 21. The [regression test](../../packages/react-native-sortables/src/transfer/core/drag.test.ts) reproduced this before the fix. With a 200-point source row a longer move also stayed at 20 instead of reaching 22. Both cases passed at offsets 0 and 1,040 after the correction. In a Chromium lab with 10,000 rows, controller moves at the same three screen heights now previewed 0 → 0 → 1, 20 → 20 → 21 and 7,000 → 7,000 → 7,001. All three releases committed once at the last previewed index. Offsets stayed at 0, 1,040 and 364,000 during the moves.
- The source suite passed 123 tests, three trace-validation tests, native and web TypeScript checks, lint, formatting and all 27 production Metro entry checks. The browser package test resolves all nine entries through their browser condition.
- The final web lab passed 48 browser interaction checks and 18 simulated touch checks. Switch-point and offline gallery checks passed in Chromium, Firefox and WebKit. The gallery also passed in a compact Chromium viewport. A second seeded replay including coordinates outside the projected board recorded zero changes across 61,410 repeated valid selections. This checks preview stability. A stable preview can still be cancelled on release outside the drop area.
- The iOS simulator passed four switch-point checks and 39 lab scenarios on an intermediate build, before the platform split, last-row guard and scroll-offset correction. These tests drove the controller through the test bridge. The final iOS and Android lab bundles built successfully. Physical-device gesture and frame timing checks remain open.

The eligibility test checks that the wrapped source starts at its capacity of three items. It permits a local reorder there and skips a full foreign target. The repeated-event tests for both incoming and local wrapped reorders also check the request count. Hover emits nothing. Every accepted release must produce exactly one new request, even when its destination repeats the previous result.

### Transfer CPU time

Wall-clock timings were mixed under competing CPU load. A second check measured the calling thread with Node 22.23.2 on this Mac, in microseconds per adjacent crossing. Each cell is the median of four runs. Each run takes the median of nine batches after two warmup batches. The order was baseline, candidate, candidate, baseline, repeated twice.

| Simulated operation                            | Before (µs) | After (µs) |
| ---------------------------------------------- | ----------: | ---------: |
| Uniform grid crossing beside 400 wrapped cards |       21.04 |       2.65 |
| Crossing within 400 uniform rows               |       17.32 |       2.47 |
| Crossing within 400 wrapped cards              |       23.53 |      24.25 |
| Crossing within 2,000 wrapped cards            |      106.05 |     109.99 |
| Virtual queue near the end of 100,000 rows     |        0.47 |       0.41 |

These are V8 controller measurements with in-memory signals and animation duration zero. They exclude React rendering, native layout, other threads and screen presentation. The virtual case measures queue geometry. The browser check above mounts an actual list. For 400 wrapped cards, selecting the slot alone went from 0.40 to 0.07 µs. A complete wrapped reorder can move every card and still visits all mounted motion values. Its slightly higher medians overlap the baseline range. Retest on quiet devices before making a frame-rate claim.

## Drop regressions checked on 2 January 2027

### Selecting a slot as the section moves

The [switch-point test](scripts/switch-points.cjs) entered the first slot 4 px below the heading. The grid lost a row, moving the destination up 60 px. In the previous Chromium build, another 1 px of pointer travel changed the preview and final drop to third on Board and second on Grid + list.

In Chromium, WebKit and Firefox, both demos now kept first place through offsets of 1, 3 and 2 px, a 220 ms pause and release. Deliberate moves selected first, second, first and second. Both drops committed in second. A separate fast entry 24 px into Backstage held first, then reached the first card on the next line after moving back up and down.

In a separate Chromium run I sampled card 4 on each animation frame, starting after the 60 px collapse and before the small pointer movements, through 180 ms after settlement. Its maximum displacement on Board fell from 129 px to 0 px. On Grid + list it fell from 52 px to 0 px. Each demo had 54 samples before and 53 after. Each sample found one instance of the original DOM node.

The [selection worklet](../../packages/react-native-sortables/src/transfer/layout/insertion.ts) adapts the v1 Flex switch calculation to fixed-height rows. It compares possible landings of the dragged card, accounts for the grab point and allows up to 5 points on each side of the midpoint before switching. When a section rises, the first forward switch uses both the old and projected row positions. Returning over the selected row restores the usual midpoint. Wrapped sections predict each landing from its preceding cards at pickup. The virtual list uses arithmetic independent of its row count.

The [geometry tests](../../packages/react-native-sortables/src/transfer/layout/layout.test.ts) compare projected and committed layouts for 99 moves. Across 68,684 sampled points, every valid selection survived a second evaluation at the same board coordinates after reflow. These checks cover slot selection and final order. They do not measure native frame timing.

### Source layout during transfers

The [source reflow check](scripts/gallery-drops.cjs) transfers one task out of a two-column grid and holds a second over another section. Previously the next heading stayed in place until release. In Board and Grid + list it now rises 60 px during the drag, stays there over the divider and remains there after release. The queue uses the freed space. The order callback still waits for release.

In the Chromium lab, the next heading moved from y = 250 to 190 px during hover and returned to 250 px when the task re-entered the grid. The same check on Board, Grid + list and the passive list comparison recorded zero item renders, mounts, unmounts and order changes over the hover, return and cancellation. The virtual fixtures used 10,000 rows.

On the 320 by 568 board, shrinking the bottom section initially clamped the parent scroll offset from 30 px to 0 during the return drag. Preserving the visible bottom while dragging kept the offset at 30 px. The transient space is excluded from drop targets and closes during settlement.

With 100,000 rows, the [two-pane test](scripts/pair.cjs) checks the source at the end of its scroll range. During hover the preceding row moved down 58 px to occupy the final slot. Cancellation restored its position and the original offset. The [live queue test](scripts/scrolling.cjs) checks the equivalent return trip through a successful drop. These are browser geometry checks. This change still needs native device verification.

### Virtualized list drops and section boundaries

The original tests checked visibility during the drag and order after it. They missed the browser moving the viewport during the commit. In the 48-task offline example, moving the first task to the end left the correct data in both built-in lists. Chromium then reduced FlatList's offset from 2,438 to 2,376 px and SectionList's from 2,540 to 2,478 px. The task was one row below the visible window. Disabling scroll anchoring on the sortable scroll view kept both offsets stable.

The table compares the last held offset with the settled offset for 100 long-distance moves per engine, each with 100,000 rows. The December column comes from rechecking the saved Chromium traces. The January run used the same route sequence and added an assertion for differences over one pixel.

| List        | December jumps | January jumps | Largest January change |
| ----------- | -------------: | ------------: | ---------------------: |
| FlatList    |             49 |             0 |                   0 px |
| SectionList |             48 |             0 |                   0 px |
| FlashList   |              0 |             0 |                   0 px |
| LegendList  |              0 |             0 |                   0 px |

The [offline regression test](scripts/gallery-drops.cjs) samples the viewport offset, rendered position, identity and center hit of the first card through release and re-grabs it. The [continuous scroll test](scripts/scrolling.cjs) also compares the actual offset at pointer release with the settled result. Browser frame callbacks sample DOM geometry and cannot establish every compositor frame.

The minified worklet for a same-slot or outside release captured an uninitialized cancellation function. A thrown exception interrupted gesture cleanup. The functions now initialize in dependency order. A source guard checks the three engines, and the gallery exercises the actual transformed bundle. A separate WebKit failure arose when dragging through footer text created a text selection. The next press initiated browser text dragging. The surface now prevents that mouse selection while leaving controls and editors alone.

The [offline transfer tests](scripts/gallery-drops.cjs) reproduced a return to the source on all three original demos after hovering the second slot in Run of show, then pausing between sections for 220 ms. Board, Grid + list and Two lists now keep that slot through release in Chromium, Firefox and WebKit. Each test drags the same checked card back and toggles its checkbox. A release outside the board, over the top heading or at the starting slot still cancels. Chromium also delivered a release outside the board without a preceding move there.

At 390 by 844, Backstage wraps onto another row during hover. The [pointer test](scripts/pointer.cjs) recorded a release at y = 379.6 px inside the displaced Run of show heading (363–391 px). The task landed in the third slot in Backstage, exactly where the preview had been. A separate drag continuing into the Run of show rows landed there. At 320 by 568 the ordinary board grew 30 px beyond the visible area. The demo scrolls and tests both the clipped release and the revealed last row. The mixed demo reserves at least 76 px for its queue. At this size its grid holds six tasks.

The 400-drop stress run preceded the WebKit selection guard and the compact board changes. The follow-up included 42 targeted cases per browser engine. After the compact changes, the final Chromium checks passed 13 cases including 40 more long-distance moves and four continuous edge scrolls, all with zero offset change after release. Chromium touch emulation passed 15 cases. Also passed were 93 logic and React tests, 3 trace checker tests and 27 Metro entry checks.

Board and Grid + list still block starting a second drag while the first is settling. In the demo a pickup 40 ms after release was ignored and a pickup at 220 ms worked on both routes. The native binaries and device measurements below are from December. The January interaction fixes were tested in browsers only.

## December coverage

| Target                         | Selected run                                  |    Result |
| ------------------------------ | --------------------------------------------- | --------: |
| iOS 27, iPhone 17 simulator    | Scripted core and follow-up checks            | 124 / 124 |
| Android API 36, arm64 emulator | Scripted core and follow-up checks            | 124 / 124 |
| Chromium 159.0.8154.6          | Desktop suite                                 | 167 / 167 |
| WebKit 27.2                    | Desktop suite                                 | 167 / 167 |
| Firefox 162.0.1                | Desktop suite                                 | 167 / 167 |
| Chromium, WebKit and Firefox   | Final focused checks per engine               |   20 / 20 |
| Chromium touch emulation       | Touch drag, scroll, transfer and cancellation |   15 / 15 |
| Logic, React and import tests  | Node 22                                       |   84 / 84 |
| Native trace checker           | Synthetic traces                              |     3 / 3 |

Each native count uses distinct named cases across successive prototype revisions. The iOS runs passed 98, 29 and 12 checks with repeats. Android passed 120 and 12 with repeats. Counts exclude separate sampler launches, keyboard checks and touch comparisons. The desktop suite combined controller, pointer, focus, recovery and geometry cases. Later tests are described separately. TypeScript, source lint, formatting and the 27 Metro entry checks passed.

The final focused checks repeated eight cases and added twelve per desktop engine, bringing each to 179 distinct passing scenarios. An extra Chromium editor pass repeated six existing cases. All 15 touch-emulation checks passed both before and after the final changes. The measurement archive keeps earlier failures separately.

The native runs preceded a memoization change in the optional editor clip, a browser press guard and the final distant-row recycling change. The 167-case browser suites and the performance trials preceded the latter two changes. The final gallery was rebuilt for all three platforms. Final interaction follow-ups used browsers only. The gallery uses non-editable cards. Only the lab contains the automated editor scenarios.

## What the tests establish

The ordinary grid keeps keyed children, uses relative layout, and commits the proposed data in the owning component. A changed item position updates its wrapper. The default item renderer receives only the item. Existing card content can stay mounted if the item, renderer and context stay stable. An index-dependent renderer can render when its index changes.

The four virtualized adapters use the actual scroll surfaces and windows. A second keyed layer inside each scroll surface owns the living cards. The adapters use fixed row sizes. They can render new items as the window changes. No claim here extends to arbitrary cell layouts, nonstandard sticky headers, nested scroll views or the whole list library API.

Board keeps the same keyed card across a grid, wrapping rows and a regular single-column region. Grid + list keeps it between a grid and a terminal FlatList. Wrapping and virtualization are separate fixtures. The two-pane FlatList and LegendList fixture uses separate React parents. It hides the pinned source during a drag and shows an inert preview. Neither can receive a press while settling. A successful transfer remounts the receiving card. Checked state is lifted by ID. An uncontrolled input, selection, nested gesture or playing media cannot be assumed to survive that cross-parent move.

The [Metro dependency check](scripts/imports.cjs) traversed nine entry points on three platforms in production mode. Neither Grid nor Board reached the list adapters. FlashList was reachable only from its own adapter. LegendList was reachable from its adapter and Two lists. SectionList shares one pure array helper with the board. The counts measure reachable prototype files, excluding framework modules. They do not measure memory or frame cost.

| Entry                      | iOS | Android | Web |
| -------------------------- | --: | ------: | --: |
| Grid                       |  16 |      16 |  13 |
| FlatList                   |  16 |      16 |  16 |
| SectionList                |  17 |      17 |  17 |
| FlashList                  |  17 |      17 |  17 |
| LegendList                 |  16 |      16 |  16 |
| Board                      |  20 |      20 |  18 |
| Grid + list                |  29 |      29 |  30 |
| Two lists                  |  21 |      21 |  23 |
| Passive preview comparison |  24 |      24 |  22 |

## Native layout handoff

The Fabric wrapper stages its offset on lower-priority relative edges, then a change to the higher-priority edges consumes the offset in the same commit that changes the wrapper's slot. A guarded cleanup clears animated translations and offsets. The grid never switches to absolute positioning. This technique depends on renderer behavior and the timing of the staged update. One animation-frame callback alone cannot establish that the platform displayed a particular state.

The disposable host's [native sampler](tests/presentation/README.md) tracked the moving marker's native card, wrapper, geometry, alpha and resting transform. The controller moved card 0 between slots 0 and 8 ten times in a 12-item grid. It held the stationary case for 400 ms and stalled JS for 330 ms in the busy case. The path tolerance was 1.25 dp or points. Each cell below shows Android submitted draws or iOS presentation-tree samples, followed by samples flagged.

| Travel case           | Android API 36 | iOS 27 simulator |
| --------------------- | -------------: | ---------------: |
| Standard              |        176 / 0 |          479 / 0 |
| Stationary hold       |        186 / 0 |          613 / 0 |
| RTL                   |        176 / 0 |          482 / 0 |
| Zero duration         |         21 / 0 |          311 / 0 |
| Busy JS               |        176 / 0 |          575 / 0 |
| Uncompensated control |       181 / 10 |          478 / 1 |

The 100 compensated moves produced 3,195 samples with no flags. Each launch kept one host identity and one card identity, with zero final translation and a resting position error below 0.00001 dp or points. The controls deliberately omitted compensation. The iOS control reached (456, 400) for a target at (228, 200).

Separate screen recordings covered ten moves per platform. The [pixel checker](scripts/analyze_travel.py) found no marker anomaly in 378 iOS frames and 177 Android frames. Recordings include the lead-in and may miss intermediate displays. Neither check covers all sibling paths, real finger motion, every compositor frame, physical devices or other renderer versions.

The separate [Yoga test](../../packages/react-native-sortables/tests/yoga/run.sh) drove the installed renderer through 120 configurations, 2,880 moves and 95,040 position checks. The worst staged and committed errors were 0.875 physical pixels and the cleared error was zero. No nested-grid height changed. Early clearing produced 12,240 position errors in the control. A separate root-only diagnostic reported 320 fractional root height differences on cached layout passes. This remains a limitation of that setup.

## List stress and focus

The native stress runs used ten complete long-distance drops per engine on 100,000 fixed 62-unit rows. SectionList used three sections including an empty middle one. The controller jumped to three windows per drop, waited for visibility and then waited 100 ms before measuring. All 120 sampled stops per native platform had one active card at the driver position. The test stalled JS for 100 ms before every third release, starting with the first. Another Chromium run used 100 drops per engine and hit-tested the center of the active card at 1,200 stops. All hits reached that card.

The high-water marks count rendered card bodies, excluding the list engine's own slots and measurement views. These measurements do not show every intervening frame. Pinning the source and initiating edge scrolling also use JS. Extremely tall scroll surfaces and many small sections remain untested.

| Engine      | Peak cards on Android | Peak cards on iOS | Peak cards in the Chromium soak |
| ----------- | --------------------: | ----------------: | ------------------------------: |
| FlatList    |                    52 |                52 |                              52 |
| SectionList |                    53 |                53 |                              53 |
| FlashList   |                    26 |                26 |                              26 |
| LegendList  |                    26 |                26 |                              26 |

At a fixed viewport, the 100-card grid and each 100,000-row list completed 120 repeated reorder crossings per native run with zero item body calls, item mounts or item unmounts while hovering. The Android and iOS auto-scroll comparisons ran three times per engine per positioning mode. Both top positioning and translation reached zero measured final error. Counts cover instrumented item calls. Window work, owner array copies, changed wrappers and framework work on acceptance still cost time.

The two positioning modes each had a 16.67 ms p95 animation callback interval across 12 auto-scroll trials per native platform. The largest measured hold displacement was 0.0834 dp on Android and under 0.00005 points on iOS. Neither measure establishes a frame-time advantage. The default virtual row uses `top`.

### Browser tracking

An actual pointer dragged a checked item to the edge of each 100,000-row list and stayed there for 5.5 seconds. Each animation callback checked the same DOM node, a hit at the pointer and the distance from the card center to the pointer. The second fixture used a controller pickup, eight wheel events and seven jumps, adding the two directions of the shared grid and list. Each fixture checked for missing, replaced, duplicated or obstructed content. All 6,812 browser samples had one visible, hittable owner. There were zero active body rerenders during these holds.

| Engine   | Edge samples | Max drift, CSS px | Wheel and jump samples | Max drift, CSS px | Max error at stress stops, CSS px |
| -------- | -----------: | ----------------: | ---------------------: | ----------------: | --------------------------------: |
| Chromium |        1,324 |                 0 |                    981 |                 0 |                                 0 |
| WebKit   |        1,324 |                 0 |                    934 |                 0 |                                 0 |
| Firefox  |        1,324 |                 0 |                    925 |              0.40 |                              0.47 |

The desktop suites used 20 long-distance drops per engine and 180 crossings in Chromium, and ten drops per engine and 120 crossings in WebKit and Firefox. The 100-drop Chromium stress test above was a separate run. These figures measure browser callbacks and sampled hit tests. They do not sample the compositor directly.

### Editing and input

Initial iOS testing found a native blur in 10 of 14 cases with no React remount. A focused card could blur at acceptance and a sibling could blur at pickup. The opt-in focus guard keeps the editor above moving native siblings. It can cover the dragged card briefly. All 14 staged checks subsequently passed on both native platforms. A separate key pin protected active and sibling inputs during eight deep-scroll checks per platform with a source near 35,000 and target 85,000.

**Typing.** On both simulated devices the keyboard test selected the middle two digits of `1234`, moved the edited card with the controller and typed `9`, then `8`, without refocusing. Grid and Grid + list both produced `194`, then `1984`. A separate iOS FlashList test moved the sibling of the editor and got the same result. These checks do not establish native text selection and gesture arbitration when a long press begins inside the field.

**Taps.** During a deliberately extended 16-second settlement on Grid and FlatList, a tap on the moving item produced one Pressable press and one nested Gesture Handler tap on each native platform. The grid's 160 ms default and the standalone lists' 150 ms default are much smaller input windows. The independent panes use an untappable preview.

**Short browser drops.** After the web fix, all 30 cases produced one press and one nested tap without replacing the card. The test moved a checkbox seven CSS pixels from its landing position and set a 160 ms animation. It used the grid and all four lists in each browser. Fifteen presses ended during motion. The other fifteen began about 92–105 ms after release of the original drag and ended about 203–217 ms afterward. The controlled owner waited for those presses to finish. Both delayed acceptance checks also passed on each engine, with zero retained copies of the distant row after acceptance.

**Touch transfers.** On iOS a checked item kept its mounted body on a round trip between a grid and a 100,000-row FlatList. Android input moved a checked item between two independently scrolling lists of 100,000 rows each and back. The receiving card remounted once on each crossing. Its checked state survived because the app owns it.

## Performance comparisons

The Android emulator ran API 36 at 480 dpi on two virtual cores. The iPhone 17 simulator and the emulator were used separately. These comparisons used release builds with test counters, the same card content and dimensions. [The 1.11.1 fixture](app/Legacy.tsx) adds a sizing View around its card. The two implementations also offer different feature coverage. These numbers compare the fixtures as built. Only the diagnostic app uses native sampler code. Presentation logging was off during performance runs.

**Real Android input.** Each 400-card trial used a long press followed by a 690 ms diagonal drag from index 0 to 399. Android's `dumpsys gfxinfo` statistics were reset for this app before each gesture. Both builds completed the same permutation with zero measured resting error. The test switched the starting implementation between pairs. Different frame counts and three pairs limit what can be inferred.

| Metric                          |              1.11.1 |        Prototype |
| ------------------------------- | ------------------: | ---------------: |
| Item calls per accepted move    |                 400 |                0 |
| Android p95 per trial           |       81, 81, 81 ms |    32, 32, 32 ms |
| Android janky frames per trial  | 14/38, 15/38, 16/37 | 3/30, 2/29, 3/30 |
| Android missed vsyncs per trial |             4, 4, 2 |          0, 0, 0 |

With 100 cards, one pair had two janky frames in each build. Rendering less content alone does not establish a faster frame. The iOS simulator touch comparison also observed 100 and 400 fewer card calls at those sizes. Its 400-card pair still included a 167 ms interval on the prototype and a 239 ms interval on v1. The iOS gesture harness reads accessibility information and captures a screen after input. Its callback intervals include test overhead.

**Chromium pointer comparison.** Six measured pairs per size followed one warm-up pair. The starting implementation alternated. Values pool intervals between animation callbacks, including the post-drop window. Each measured trial ended in the correct order with zero position error.

| Cards | Implementation | Item calls per accepted move | p95, ms | p99, ms | Intervals over 25 ms |
| ----: | -------------- | ---------------------------: | ------: | ------: | -------------------: |
|    16 | 1.11.1         |                           16 |    16.7 |    16.8 |              0 / 549 |
|    16 | Prototype      |                            0 |    16.7 |    16.8 |              0 / 522 |
|   100 | 1.11.1         |                          100 |    16.8 |    16.8 |              0 / 533 |
|   100 | Prototype      |                            0 |    16.7 |    16.8 |              1 / 523 |
|   400 | 1.11.1         |                          400 |    16.8 |    33.3 |             14 / 590 |
|   400 | Prototype      |                            0 |    16.8 |    16.8 |              0 / 558 |

The largest difference was in the slowest callbacks at 400 cards. The smaller grids showed little timing difference. The recorded time to find the last card includes Playwright polling, so it is unsuitable as a precise mount benchmark.

**Sibling animation experiment.** Both the normal timing implementation and the experimental `previewClock` batch implementation use the UI runtime. The latter allocates a queue only when enabled at mount. Two sets of Android controller sweeps ran in opposite four-block orders. Each cell below aggregates 24 drops, with Android frame statistics measured between blocks after the initial mount.

| Cards | Existing timing, late frames | Batched clock, late frames |
| ----: | ---------------------------: | -------------------------: |
|    16 |               96/758 (12.7%) |              77/828 (9.3%) |
|   100 |              48/1,045 (4.6%) |            48/1,069 (4.5%) |
|   400 |              78/1,383 (5.6%) |            82/1,413 (5.8%) |

The small grid benefited in this experiment. The larger cases did not establish a consistent win. Keep normal timing as the default. The first 400-card Android sweep had 181 of 721 animation callbacks over 25 ms. A later warm run showed zero such intervals on both paths, even though Android's separate frame counters found late frames in the follow-up. Callback intervals alone are not a measure of delivered frame rate.

## Regressions found by measuring geometry

- Two immediate appends to independent 100,000-row panes landed below the viewport. The receiver now rechecks the final offset after the footer appears. Both tests measured two pixels of bottom room and a successful hit at the card center.
- Scrolling 104 pixels while waiting for an asynchronous grid-to-list acceptance used to change the gap to the following card from 52 to −52 pixels. The active card now follows the destination scroll content after release. The measured gap stayed at 52 before, during and after the scroll.
- A 400-card accepted permutation made 800 wrapper layout reads on web. An exact correlated acceptance now measured zero. External data replacements still use pre-mutation geometry when needed.
- A delayed grid-to-list acceptance after jumping from row 35,000 to row 85,000 could keep the transferred card mounted at the distant destination even after the next grid pickup. The UI runtime now reports whether the destination lies more than a viewport away at acceptance. A distant unfocused card can recycle immediately. A visible card waiting for a replacement slot still has a pin.
- In Chromium and WebKit a checkbox pressed during a 160 ms drop could miss the browser click if React reordered the DOM before release. Both pointer events hit the same button and Gesture Handler still registered a tap. The five overlapping cases failed in each of these engines and passed in Firefox. Web delivery now waits briefly for an active press to finish and rechecks the proposal. This guard cannot control a subsequent asynchronous parent update or a second press after a proposal has been sent.

See the [run instructions](README.md) for reproduction. Frame callbacks, submitted draws, screen recordings, model checks and device touches answer different questions. The machine was shared. Simulator and emulator timings should be treated as local comparisons only.
