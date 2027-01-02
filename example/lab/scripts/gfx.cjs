const { execFileSync } = require('node:child_process');

// Opt-in Android counter, scoped to this disposable APK. Reset between groups.
// Android deadline misses and JS/UI callback intervals have different meanings.
function gfx(reset = false) {
  const serial = process.env.ANDROID_SERIAL;
  if (!serial || !/^emulator-\d+$/.test(serial))
    throw Error('Choose a dedicated emulator with ANDROID_SERIAL');
  const result = execFileSync(
    'adb',
    [
      '-s',
      serial,
      'shell',
      'dumpsys',
      'gfxinfo',
      'dev.sortables.prototype',
      ...(reset ? ['reset'] : [])
    ],
    { encoding: 'utf8', timeout: 15000 }
  );
  if (reset) return;
  function read(label) {
    const value = result
      .split('\n')
      .find(l => l.startsWith(label + ':'))
      ?.split(':')[1];
    if (!value) throw Error('Missing Android frame metric ' + label);
    return parseInt(value, 10);
  }
  return {
    drawn: read('Total frames rendered'),
    janky: read('Janky frames'),
    p50: read('50th percentile'),
    p95: read('95th percentile'),
    p99: read('99th percentile'),
    slowUI: read('Number Slow UI thread'),
    slowDraw: read('Number Slow issue draw commands'),
    missed: read('Number Missed Vsync'),
    gpu95: read('95th gpu percentile')
  };
}
module.exports = { gfx };
