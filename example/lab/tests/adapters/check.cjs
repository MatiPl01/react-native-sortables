// Exercise a new adapter with the real app and the regular list assertions.
// Redirect only the demo's FlatList import. The package stays unchanged.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const metro = require('metro');
const { startBrowser } = require('../../scripts/browser.cjs');
const { checks } = require('../../scripts/checks.cjs');
const {
  configFor,
  projectRoot,
  libraryRoot
} = require('../../scripts/metro.cjs');

async function buildFixture() {
  const config = configFor('web');
  const resolve = config.resolver.resolveRequest;
  const fixture = path.join(__dirname, 'VirtualizedList.tsx');
  const example = path.join(projectRoot, 'app/Examples.tsx');
  const adapter = path.join(libraryRoot, 'src/lists/adapters/FlatList');
  let usedFixture = false;

  config.resolver.resolveRequest = (context, name, platform) => {
    const result = resolve(context, name, platform);
    if (
      context.originModulePath === example &&
      result.filePath === path.join(adapter, 'index.ts')
    ) {
      usedFixture = true;
      return { type: 'sourceFile', filePath: fixture };
    }
    return result;
  };

  const result = await metro.runBuild(config, {
    entry: path.join(projectRoot, 'lab.js'),
    dev: false,
    minify: true,
    platform: 'web'
  });
  assert.ok(usedFixture, 'The lab did not import the test adapter');
  const out = path.join(projectRoot, '.out');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'adaptercheck.web.js'), result.code);
}

async function main() {
  process.chdir(projectRoot);
  await buildFixture();
  const browser = await startBrowser('adaptercheck');
  try {
    await browser.page.waitForFunction(
      () => typeof globalThis.__sortables === 'function'
    );
    const lab = checks(browser.run, () => {});
    await lab.list('flat', 48);
    await lab.list('flat', 100_000, true);
    for (const direction of [-1, 1]) await lab.edges('flat', direction);
    assert.deepEqual(browser.errors, []);
    console.log(
      'VirtualizedList passed local and distant reorders and both scroll directions.'
    );
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
