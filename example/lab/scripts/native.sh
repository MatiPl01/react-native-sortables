#!/usr/bin/env bash
# Builds and packages the local Fabric simulator/emulator app. Does not install.
set -euo pipefail

cd "$(dirname "$0")/.."
root=$PWD
host="$root/.build/example/fabric"
output="$root/.out"
platform=${1:?Pass ios or android}
entry=${ENTRY:-index}
jobs=${JOBS:-2}
app=reactNativeSortableFabric
case "$platform" in ios|android) ;; *) echo 'Expected ios or android' >&2; exit 1 ;; esac
node scripts/prepare-native.cjs "$platform"
mkdir -p "$output"
if [ "${SKIP_METRO:-0}" != 1 ]; then
  node scripts/bundle.cjs "$platform"
fi
js="$output/$entry.$platform.js"
hermes="$root/../../node_modules/hermes-compiler/hermesc/osx-bin/hermesc"
if [ "$platform" = ios ]; then
  cd "$host"
  export RBENV_VERSION=${RBENV_VERSION:-3.3.7}
  export BUNDLE_PATH="$host/vendor/bundle"
  export RCT_USE_PREBUILT_RNCORE=1 RCT_USE_RN_DEP=1
  derived="$root/.build/ios"
  product="$derived/Build/Products/Release-iphonesimulator/$app.app"
  localProduct="$host/ios/Build/Products/Release-iphonesimulator/$app.app"
  if [ -x "$localProduct/$app" ]; then product="$localProduct"; fi
  if [ ! -x "$product/$app" ] || [ ! -f "$derived/complete" ] || [ "${REBUILD:-0}" = 1 ]; then
    bundle check || bundle install --jobs "$jobs"
    cd ios
    if [ ! -f Pods/Manifest.lock ] || ! cmp -s Pods/Manifest.lock Podfile.lock || [ "${UPDATE_PODS:-0}" = 1 ]; then
      bundle exec pod install
    fi
    SKIP_BUNDLING=1 xcodebuild -workspace "$app.xcworkspace" -scheme "$app" \
      -configuration Release -destination 'generic/platform=iOS Simulator' \
      -derivedDataPath "$derived" -jobs "$jobs" ARCHS=arm64 ONLY_ACTIVE_ARCH=YES \
      CODE_SIGNING_ALLOWED=NO SKIP_BUNDLING=1 build
    if [ -x "$localProduct/$app" ]; then product="$localProduct"; fi
    test -x "$product/$app"
    touch "$derived/complete"
  fi
  test "$(plutil -extract CFBundleIdentifier raw "$product/Info.plist")" = "dev.sortables.prototype"
  dest="$output/$entry.app"
  ditto "$product" "$dest"
  "$hermes" -w -O -emit-binary -out "$dest/main.jsbundle" "$js"
  echo "$dest"
else
  cd "$host/android"
  export CMAKE_BUILD_PARALLEL_LEVEL="$jobs"
  export JAVA_TOOL_OPTIONS="${JAVA_TOOL_OPTIONS:-} -XX:ActiveProcessorCount=$jobs"
  mkdir -p app/src/main/assets
  "$hermes" -w -O -emit-binary -out app/src/main/assets/index.android.bundle "$js"
  ./gradlew :app:assembleRelease \
    -PreactNativeArchitectures="${ABI:-arm64-v8a}" --max-workers "$jobs" --no-daemon
  cp app/build/outputs/apk/release/app-release.apk "$output/$entry.apk"
  echo "$output/$entry.apk"
fi
