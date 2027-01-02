const parser = require('@typescript-eslint/parser');
const react = require('eslint-plugin-react');
const perf = require('eslint-plugin-react-perf');
const native = require('eslint-plugin-react-native');
const hooks = require('eslint-plugin-react-hooks');

module.exports = [
  { ignores: ['.build/**', '.out/**', '**/node_modules/**', '**/*.test.ts'] },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser,
      parserOptions: {
        ecmaVersion: 2022,
        sourceType: 'module',
        ecmaFeatures: { jsx: true }
      }
    },
    plugins: {
      react,
      'react-native': native,
      'react-perf': perf,
      'react-hooks': hooks
    },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'react/no-array-index-key': 'error',
      'react/jsx-no-bind': 'warn',
      'react/jsx-no-constructed-context-values': 'warn',
      'react/no-unstable-nested-components': 'warn',
      'react-native/no-inline-styles': 'warn',
      'react-perf/jsx-no-new-array-as-prop': 'warn',
      'react-perf/jsx-no-new-object-as-prop': 'warn',
      'react-perf/jsx-no-new-function-as-prop': 'warn',
      'react-perf/jsx-no-jsx-as-prop': 'warn',
      'no-console': 'warn'
    },
    settings: { react: { version: 'detect' } }
  }
];
