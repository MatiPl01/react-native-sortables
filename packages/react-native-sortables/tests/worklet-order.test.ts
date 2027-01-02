import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

// The Worklets plugin captures callees at module initialization. The TS test
// runner keeps function hoisting, so even a broken rollback can pass there.
function forwardCalls(text: string, filename = 'engine.ts') {
  const file = ts.createSourceFile(filename, text, ts.ScriptTarget.Latest);
  const options = { noLib: true, noResolve: true, types: [] };
  const host = ts.createCompilerHost(options);
  host.getSourceFile = () => file;
  const checker = ts
    .createProgram([file.fileName], options, host)
    .getTypeChecker();
  const worklets = file.statements
    .filter(ts.isFunctionDeclaration)
    .filter(fn => {
      const first = fn.body?.statements[0];
      return (
        first &&
        ts.isExpressionStatement(first) &&
        ts.isStringLiteral(first.expression) &&
        first.expression.text === 'worklet'
      );
    });
  const calls = new Set<string>();
  for (const fn of worklets) {
    function visit(node: ts.Node) {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
        const name = node.expression;
        const target = checker.getSymbolAtLocation(name)?.valueDeclaration;
        if (
          target &&
          ts.isFunctionDeclaration(target) &&
          target.pos > fn.pos &&
          worklets.includes(target)
        ) {
          calls.add(
            `${fn.name?.text} captures ${name.text} before initialization`
          );
        }
      }
      ts.forEachChild(node, visit);
    }
    visit(fn.body!);
  }
  return [...calls];
}

test('worklet guard distinguishes a late rollback from a shadowed name', () => {
  const calls = forwardCalls(`
    export function release() { 'worklet'; cancel(); }
    function move(cancel: () => void) { 'worklet'; cancel(); }
    export function cancel() { 'worklet'; }
  `);
  assert.deepEqual(calls, ['release captures cancel before initialization']);
});

const src = resolve(__dirname, '../src');
const files = readdirSync(src, { recursive: true, encoding: 'utf8' });
for (const name of files.sort()) {
  if (!/\.tsx?$/.test(name) || name.includes('.test.')) continue;
  const text = readFileSync(resolve(src, name), 'utf8');
  if (!/['"]worklet['"]/.test(text)) continue;

  test(`${name} initializes worklets before callers capture them`, () => {
    assert.deepEqual(forwardCalls(text, name), []);
  });
}
