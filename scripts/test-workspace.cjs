// Run the current workspace's tests without starting a mobile runtime.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = process.cwd();
const files = ['src', 'tests'].flatMap(dir => {
  const folder = path.join(root, dir);
  return fs.existsSync(folder)
    ? fs
        .readdirSync(folder, { recursive: true })
        .filter(file => /\.test\.(ts|cjs)$/.test(file))
        .map(file => path.join(folder, file))
    : [];
});
if (!files.length) throw new Error('No tests found');
const result = spawnSync(
  process.execPath,
  [
    '--require',
    require.resolve('ts-node/register/transpile-only'),
    '--test',
    '--test-concurrency=1',
    ...files.sort()
  ],
  {
    cwd: root,
    stdio: 'inherit',
    env: {
      ...process.env,
      TS_NODE_SKIP_PROJECT: 'true',
      TS_NODE_COMPILER_OPTIONS: JSON.stringify({
        module: 'commonjs',
        moduleResolution: 'node',
        esModuleInterop: true,
        target: 'es2022',
        jsx: 'react-jsx'
      })
    }
  }
);
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
