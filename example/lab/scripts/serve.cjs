const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { build } = require('./bundle.cjs');

function documentFor(entry) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"/>
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <title>Sortables v2 · Show day</title>
    <style>body,html,#root{margin:0;width:100%;height:100%;min-height:100%;background:#F7F9F6}#root{display:flex;flex-direction:column}body{-webkit-font-smoothing:antialiased}</style>
    </head><body><main id="root"></main><script>window.global=window;window.process={env:{NODE_ENV:"production"}}</script>
    <script src="/${entry}.web.js"></script></body></html>`;
}
function web(entry = 'index') {
  const bundle = path.resolve(__dirname, '../.out', entry + '.web.js');
  if (!fs.existsSync(bundle)) throw new Error('Build the selected entry first');
  return http.createServer((req, res) => {
    const pathname = req.url.split('?')[0];
    res.setHeader('Cache-Control', 'no-store');
    if (pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html;charset=utf-8' });
      return res.end(documentFor(entry));
    }
    if (pathname === '/' + entry + '.web.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript;charset=utf-8' });
      return fs.createReadStream(bundle).pipe(res);
    }
    res.writeHead(pathname === '/favicon.ico' ? 204 : 404);
    res.end();
  });
}
async function serve(server, port = 0) {
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(port, '127.0.0.1', ok);
  });
  return 'http://127.0.0.1:' + server.address().port;
}
module.exports = { documentFor, web, serve };
if (require.main === module) {
  const entry = process.env.ENTRY ?? 'index';
  (async () => {
    if (!process.argv.includes('--reuse')) await build('web', entry);
    console.log(await serve(web(entry), Number(process.env.PORT ?? 18760)));
  })().catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
