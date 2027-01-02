// Follow actual production Metro edges, including platform-specific resolutions.
// Measure reachability separately from the number of views rendered at runtime.
const assert = require('node:assert/strict');
const path = require('node:path');
const metro = require('metro');
const { configFor, libraryRoot, projectRoot } = require('./metro.cjs');
const entries = Object.entries(
  require(path.join(libraryRoot, 'package.json')).exports
).map(([entry, file]) => [entry, path.join(libraryRoot, file)]);

function localPath(file) {
  return path.relative(libraryRoot, file).split(path.sep).join('/');
}

function visit(graph, start) {
  const reachable = new Set([start]);
  for (const file of reachable) {
    const mod = graph.dependencies.get(file);
    assert.ok(mod, 'Missing dependency ' + file);
    for (const { absolutePath } of mod.dependencies.values()) {
      if (absolutePath) reachable.add(absolutePath);
    }
  }
  return Array.from(reachable);
}

async function inspect(platform) {
  const graph = await metro.buildGraph(configFor(platform), {
    entries: entries.map(([, file]) => file),
    dev: false,
    minify: true,
    platform
  });
  for (const [entry, start] of entries) {
    const files = visit(graph, start);
    const count = part => files.filter(file => file.includes(part)).length;
    const local = files
      .filter(f => f.startsWith(path.join(libraryRoot, 'src') + '/'))
      .map(localPath)
      .sort();
    const flash = count('/@shopify/flash-list/');
    const legend = count('/@legendapp/list/');
    console.log(
      JSON.stringify({
        platform,
        entry,
        modules: local.length,
        flash,
        legend,
        local
      })
    );
    assert.equal(
      flash > 0,
      entry === './flash-list',
      entry + ' FlashList dependency'
    );
    assert.equal(
      legend > 0,
      ['./legend-list', './two-lists'].includes(entry),
      entry + ' LegendList dependency'
    );
    // Match package entry folders, including future adapters. A barrel must
    // never make an unrelated layout or optional engine reachable.
    const adapter = localPath(start).match(
      /^src\/lists\/adapters\/([^/]+)\//
    )?.[1];
    const transfer = entry.includes('transfer') || entry === './two-lists';
    const virtual = !!adapter || (transfer && entry !== './transfer');
    function expectFolder(folder, expected) {
      const loaded = local.some(file => file.startsWith('src/' + folder + '/'));
      assert.equal(loaded, expected, entry + ' imports ' + folder);
    }

    expectFolder('grid', entry === '.');
    expectFolder('lists', !!adapter);
    expectFolder('lists/core', !!adapter);
    expectFolder('virtualization', virtual);
    expectFolder(
      'virtualization/window',
      virtual && entry !== './transfer-list'
    );
    expectFolder('transfer', transfer);
    expectFolder('transfer/core', transfer && entry !== './two-lists');
    expectFolder('transfer/layout', transfer && entry !== './two-lists');
    expectFolder('transfer/passive', entry === './transfer-list');
    expectFolder('transfer/live', entry === './live-transfer-list');
    expectFolder('transfer/pair', entry === './two-lists');
    expectFolder('motion', entry === '.' || entry.includes('transfer'));

    const adapters = local
      .filter(file => file.startsWith('src/lists/adapters/'))
      .map(file => file.split('/')[3]);
    assert.deepEqual([...new Set(adapters)], adapter ? [adapter] : [], entry);
    if (entry === './section-list') {
      assert.ok(local.includes('src/shared/moveBetween.ts'));
    }

    const suffix = platform === 'web' ? '.web' : '';
    assert.deepEqual(
      local.filter(file => file.startsWith('src/lists/core/rowMotion.')),
      adapter ? ['src/lists/core/rowMotion' + suffix + '.ts'] : [],
      entry + ' row motion'
    );
    for (const file of ['LiveRows.tsx', 'geometry.ts', 'motion.ts']) {
      assert.equal(
        local.includes('src/lists/core/' + file),
        !!adapter,
        entry + ' ' + file
      );
    }
    assert.equal(count('/example/lab/app/'), 0);
    assert.equal(count('/example/lab/tests/'), 0);
    assert.equal(count('/react-native-sortables-v1/'), 0);
  }
}

async function main() {
  process.chdir(projectRoot);
  const platforms = process.argv.slice(2);
  for (const name of platforms.length ? platforms : ['web', 'android', 'ios'])
    await inspect(name);
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
