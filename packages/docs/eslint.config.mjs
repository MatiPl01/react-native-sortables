import * as mdx from 'eslint-plugin-mdx';

import rootConfig from '../../eslint.config.mjs';

export default [
  ...rootConfig,
  { ignores: ['build/**', '.docusaurus/**'] },
  {
    rules: {
      'import/no-unresolved': 'off'
    }
  },
  {
    ...mdx.flat,
    files: ['*.md', '*.mdx']
  }
];
