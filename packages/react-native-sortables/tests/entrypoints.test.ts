import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import ts from 'typescript';

const root = resolve(__dirname, '..');
const { exports: entries } = JSON.parse(
  readFileSync(resolve(root, 'package.json'), 'utf8')
);

// Check value imports only. TS erases handles and view types at compile time.
function deps(entry: string, platform: string) {
  const files = new Set<string>();
  const packages = new Set<string>();
  const active = new Set<string>();

  function visit(file: string) {
    if (active.has(file)) {
      const path = [...active, file].map(f => relative(root, f)).join(' → ');
      assert.fail('Circular import through ' + path);
    }
    if (files.has(file)) return;
    files.add(file);
    active.add(file);
    const source = ts.createSourceFile(
      file,
      readFileSync(file, 'utf8'),
      ts.ScriptTarget.Latest
    );
    for (const stmt of source.statements) {
      if (ts.isImportDeclaration(stmt)) {
        const clause = stmt.importClause;
        if (clause?.isTypeOnly) continue;
        const names = clause?.namedBindings;
        if (
          !clause?.name &&
          names &&
          ts.isNamedImports(names) &&
          names.elements.length &&
          names.elements.every(e => e.isTypeOnly)
        )
          continue;
      } else if (ts.isExportDeclaration(stmt)) {
        if (stmt.isTypeOnly) continue;
        const names = stmt.exportClause;
        if (
          names &&
          ts.isNamedExports(names) &&
          names.elements.length &&
          names.elements.every(e => e.isTypeOnly)
        )
          continue;
      } else continue;
      const dep = stmt.moduleSpecifier;
      if (!dep || !ts.isStringLiteral(dep)) continue;
      const name = dep.text;
      if (!name.startsWith('.')) {
        packages.add(name);
        continue;
      }
      const base = resolve(dirname(file), name);
      const next = /\.tsx?$/.test(base)
        ? base
        : [
            '.' + platform + '.tsx',
            '.' + platform + '.ts',
            '.ts',
            '.tsx',
            '/index.' + platform + '.tsx',
            '/index.' + platform + '.ts',
            '/index.ts',
            '/index.tsx'
          ]
            .map(ext => base + ext)
            .find(existsSync);
      assert.ok(next, 'unresolved ' + name + ' from ' + file);
      visit(next);
    }
    active.delete(file);
  }
  visit(resolve(root, entries[entry]));
  return { files: [...files], packages: [...packages] };
}

for (const platform of ['web', 'native']) {
  test(
    'entry points have no import cycles or unrelated list engines on ' +
      platform,
    () => {
      for (const entry of Object.keys(entries)) {
        const { files, packages } = deps(entry, platform);
        const engines = packages.filter(
          m => m.startsWith('@legendapp/') || m.startsWith('@shopify/')
        );
        const expected =
          entry === './flash-list'
            ? ['@shopify/flash-list']
            : entry === './legend-list' || entry === './two-lists'
              ? ['@legendapp/list/react-native']
              : [];
        assert.deepEqual(engines, expected, entry);
        if (entry === '.')
          assert.ok(
            files.every(
              f => !f.includes('/lists/') && !f.includes('/transfer/')
            )
          );
        if (entry === './transfer')
          assert.ok(files.every(f => !f.includes('/lists/')));
        assert.ok(files.every(f => !f.includes('/app/')));
      }
    }
  );
}
