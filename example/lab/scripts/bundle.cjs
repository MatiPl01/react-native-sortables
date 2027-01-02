const fs = require('node:fs');
const path = require('node:path');
const metro = require('metro');
const { configFor, projectRoot } = require('./metro.cjs');

async function build(platform, entry = 'index') {
  if (!['ios', 'android', 'web'].includes(platform))
    throw new Error('Unknown platform ' + platform);
  if (!/^[a-z-]+$/.test(entry)) throw new Error('Invalid entry');
  process.chdir(projectRoot);
  const config = configFor(platform);
  const output = path.join(projectRoot, '.out');
  fs.mkdirSync(output, { recursive: true });
  const result = await metro.runBuild(config, {
    entry: path.join(projectRoot, entry + '.js'),
    dev: false,
    platform,
    sourceMap: false,
    minify: true
  });
  const file = path.join(output, entry + '.' + platform + '.js');
  fs.writeFileSync(file, result.code);
  console.log(file, Buffer.byteLength(result.code), 'bytes');
}
module.exports = { build };
if (require.main === module) {
  const platforms = process.argv.slice(2);
  (async () => {
    for (const platform of platforms.length ? platforms : ['web']) {
      await build(platform, process.env.ENTRY);
    }
  })().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
