# Native travel probe

This optional diagnostic lives outside the library and demo. It uses only the disposable Fabric host under `example/lab/.build`. Run commands from `example/lab`, once per selected platform. Set `platform` to `android` or `ios`.

```sh
node scripts/prepare-native.cjs
node tests/presentation/stage.cjs "$platform" enable --dry-run
node tests/presentation/stage.cjs "$platform" enable
ENTRY=lab REBUILD=1 bash scripts/native.sh "$platform"
```

Install the resulting lab build on a dedicated test emulator or simulator. The sampler runs only with a fresh opt-in launch. It looks for `grid > grid-0 > card-0`, which also matches an ordinary grid containing ID 0. Use a single travel case per launch to isolate the red marker. The 30-second capture starts at launch. Wait at least half a second after the last motion before pulling the trace.

## Android 10 or later

```sh
adb -s "$serial" reverse tcp:18761 tcp:18761
adb -s "$serial" shell am start -S -n dev.sortables.prototype/com.example.MainActivity --ez sortablesPresentation true
node scripts/run.cjs android '^travel/standard$'
sleep 1
adb -s "$serial" pull /sdcard/Android/data/dev.sortables.prototype/files/presentation.tsv .out/android.tsv
node tests/presentation/check.cjs .out/android.tsv
```

## iOS Simulator

```sh
xcrun simctl launch --terminate-running-process "$udid" dev.sortables.prototype -sortablesPresentation
node scripts/run.cjs ios '^travel/standard$'
sleep 1
container=$(xcrun simctl get_app_container "$udid" dev.sortables.prototype data)
cp "$container/Documents/presentation.tsv" .out/ios.tsv
node tests/presentation/check.cjs .out/ios.tsv
```

## Interpreting samples

- `draw` records Android draw submissions through `OnDrawListener`, after layout. Idle intervals may have no draws. `present` records the iOS Core Animation presentation tree on display-link ticks. Neither confirms final pixel output or detects every missed frame. Keep video evidence and benchmark uninstrumented builds separately.
- `ms` is a platform monotonic frame timestamp. `x,y` are the marker's screen coordinates and `gridX,gridY` are the grid's origin, all in dp or points. Multiply by `scale` for pixels. `rawX,rawY` are the host's layout origin relative to its immediate parent. `tx,ty` are its model translation. `modelX,modelY` are the projected model position, which may lead iOS presentation during motion. A Yoga mask can be inferred from geometry but its React flag is unavailable.
- The checker assumes a full-bleed card with no scaled or rotated ancestors. It compares direction, line deviation, expected endpoint visits, host/card identity, alpha, model position versus raw origin plus transform, and the final untransformed origin. It flags missing or unavailable samples during travel. Identity hashes are per-process diagnostics.
- The default route alternates ten times between grid-relative points (0, 0) and (228, 200). Pass `startX startY targetX targetY trips` after the filename for a different route, for example `228 0 0 200 10` for RTL. Run `node --test tests/presentation/check.test.cjs` for synthetic checks.

## Remove

Launch without the opt-in flag to skip sampling. For a clean binary, run `node tests/presentation/stage.cjs "$platform" disable` and rebuild with `REBUILD=1` before using the cached host again. Staging preserves the normal example and does not change application IDs, manifests or Xcode project files.
