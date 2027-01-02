const fs = require('node:fs');
const path = require('node:path');
const { documentFor } = require('./serve.cjs');

// Use the demo entry. The separate lab driver only belongs in automated runs.
function writeDemo(destination) {
  const file = path.resolve(__dirname, '../.out/index.web.js');
  const source = fs
    .readFileSync(file, 'utf8')
    .replace(/<\/script/gi, match => '<\\/' + match.slice(2));
  const html = documentFor('index').replace(
    '<script src="/index.web.js"></script>',
    () => '<script>' + source + '</script>'
  );
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.writeFileSync(destination, html);
  console.log(destination);
}
if (require.main === module)
  writeDemo(
    process.argv[2] ?? path.resolve(__dirname, '../.out/Show-day.html')
  );
