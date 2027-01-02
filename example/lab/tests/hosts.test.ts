import assert from 'node:assert/strict';
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

// Expo reads the host's compiler paths before looking at package exports.
// A v1 alias here can leave the v2 gallery with an undefined Grid at runtime.
const examples = resolve(__dirname, '../..');
const library = resolve(examples, '../packages/react-native-sortables');
const entry = realpathSync(resolve(library, 'src/grid/index.ts'));
for (const host of ['expo', 'web', 'fabric']) {
  test(`${host} resolves the gallery's Grid to the v2 workspace`, () => {
    const config = ts.getParsedCommandLineOfConfigFile(
      resolve(examples, host, 'tsconfig.json'),
      {},
      {
        ...ts.sys,
        onUnRecoverableConfigFileDiagnostic: d =>
          assert.fail(String(d.messageText))
      }
    );
    assert.ok(config);
    const { resolvedModule } = ts.resolveModuleName(
      'react-native-sortables',
      resolve(examples, 'lab/app/Examples.tsx'),
      config.options,
      ts.sys
    );
    assert.ok(resolvedModule);
    assert.equal(realpathSync(resolvedModule.resolvedFileName), entry);
  });
}
