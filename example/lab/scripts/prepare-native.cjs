// Stage the checked-in Fabric example under a different app identifier.
// No platform files in the original app are changed.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../../..');
const target = path.resolve(__dirname, '../.build');
const files = execFileSync(
  'git',
  [
    'ls-files',
    '-z',
    '--',
    'example/fabric',
    'example/app/scripts',
    'example/app/package.json'
  ],
  { cwd: root, encoding: 'utf8' }
)
  .split('\0')
  .filter(Boolean);
for (const file of files) {
  const dest = path.join(target, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const src = path.join(root, file);
  if (fs.existsSync(dest)) continue;
  fs.copyFileSync(src, dest);
}
for (const dir of [
  'node_modules',
  'example/app/node_modules',
  'example/fabric/node_modules'
]) {
  const src = path.join(root, dir);
  const dest = path.join(target, dir);
  if (fs.existsSync(src) && !fs.existsSync(dest))
    fs.symlinkSync(src, dest, 'dir');
}
function change(name, before, after) {
  const file = path.join(target, 'example/fabric', name);
  const src = fs.readFileSync(file, 'utf8');
  if (src.includes(after)) return;
  if (!src.includes(before))
    throw new Error('Review the current host file ' + name);
  fs.writeFileSync(file, src.replaceAll(before, after));
}
change(
  'android/app/build.gradle',
  'applicationId "com.example"',
  'applicationId "dev.sortables.prototype"'
);
// The build script supplies a precompiled lab or demo bundle. Prevent the RN
// plugin from registering its own bundle task and generated resource providers.
// The Android release build type and BuildConfig.DEBUG flag stay unchanged.
change(
  'android/app/build.gradle',
  '// debuggableVariants = ["liteDebug", "prodDebug"]',
  'debuggableVariants = ["debug", "release"]'
);
// Only the automated Android lab needs an HTTP connection to loopback.
// Always rebuild this attribute from the tracked template so alternating
// the demo and the lab cannot accidentally leave the demo opted in.
if (process.argv[2] !== 'ios') {
  const manifest = 'example/fabric/android/app/src/main/AndroidManifest.xml';
  const original = fs.readFileSync(path.join(root, manifest), 'utf8');
  const next = original.replace(
    'android:usesCleartextTraffic="${usesCleartextTraffic}"',
    process.env.ENTRY === 'lab'
      ? 'android:usesCleartextTraffic="true"'
      : 'android:usesCleartextTraffic="false"'
  );
  if (original === next) throw Error('Review the Fabric host network settings');
  const output = path.join(target, manifest);
  if (fs.readFileSync(output, 'utf8') !== next) fs.writeFileSync(output, next);
}
change(
  'ios/reactNativeSortableFabric.xcodeproj/project.pbxproj',
  '"org.reactjs.native.reactNativeSortableFabric.--PRODUCT-NAME-rfc1034identifier-.mateusz"',
  'dev.sortables.prototype'
);
change(
  'android/app/src/main/res/values/strings.xml',
  '<string name="app_name">react-native-sortables-fabric</string>',
  '<string name="app_name">Sortables lab</string>'
);
console.log(target);
