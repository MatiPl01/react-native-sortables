// Optional instrumentation of the disposable host prepared by scripts/prepare-native.cjs.
const fs = require('node:fs');
const path = require('node:path');
const host = path.resolve(__dirname, '../../.build/example/fabric');
const [platform, action, flag, ...rest] = process.argv.slice(2);
if (
  !['ios', 'android'].includes(platform) ||
  !['enable', 'disable'].includes(action) ||
  (flag && flag !== '--dry-run') ||
  rest.length
) {
  throw Error(
    'Usage: node tests/presentation/stage.cjs ios|android enable|disable [--dry-run]'
  );
}

const ios = platform === 'ios';
const file = path.join(
  host,
  ios
    ? 'ios/reactNativeSortableFabric/AppDelegate.swift'
    : 'android/app/src/main/java/com/example/MainActivity.kt'
);
if (fs.realpathSync(file) !== file || fs.statSync(file).nlink !== 1) {
  throw Error('Refusing to edit a linked host file');
}

const hook = ios
  ? [
      '    if ProcessInfo.processInfo.arguments.contains("-sortablesPresentation") {',
      '      _ = PresentationSampler(window)',
      '    }'
    ]
  : [
      '  private var presentationSampler: PresentationSampler? = null',
      '  override fun onCreate(savedInstanceState: android.os.Bundle?) {',
      '    super.onCreate(savedInstanceState)',
      '    if (android.os.Build.VERSION.SDK_INT >= 29 && intent.getBooleanExtra("sortablesPresentation", false)) {',
      '      getExternalFilesDir(null)?.let { presentationSampler = PresentationSampler(window.decorView, it) }',
      '    }',
      '  }',
      '  override fun onDestroy() {',
      '    presentationSampler?.stop()',
      '    super.onDestroy()',
      '  }'
    ];
const anchor = ios
  ? '      launchOptions: nil\n    )\n'
  : 'class MainActivity : ReactActivity() {\n';
const artifact = path.join(
  __dirname,
  'PresentationSampler.' + (ios ? 'swift' : 'kt')
);
const begin = '// BEGIN SORTABLES PRESENTATION LAB\n';
const end = '// END SORTABLES PRESENTATION LAB\n';
const block = content => begin + content.trimEnd() + '\n' + end;

function remove(text) {
  let clean = text;
  while (clean.includes(begin)) {
    const i = clean.indexOf(begin);
    const j = clean.indexOf(end, i);
    if (j < 0 || clean.slice(i + begin.length, j).includes(begin))
      throw Error('Unpaired lab marker');
    clean = clean.slice(0, i) + clean.slice(j + end.length);
  }
  if (clean.includes(end)) throw Error('Unexpected lab marker');
  return clean;
}

const original = fs.readFileSync(file, 'utf8');
const clean = remove(original);
if (clean.split(anchor).length !== 2 || !clean.endsWith('\n'))
  throw Error('Unexpected host template');
const next =
  action === 'disable'
    ? clean
    : clean.replace(anchor, () => anchor + block(hook.join('\n'))) +
      block(fs.readFileSync(artifact, 'utf8'));
if (remove(next) !== clean) throw Error('Non-reversible edit');
if (!flag && next !== original) fs.writeFileSync(file, next);
console.log(
  platform,
  action,
  flag || (next === original ? 'unchanged' : 'updated'),
  file
);
