const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { web, serve } = require('./serve.cjs');
const { wait } = require('./checks.cjs');

function headless() {
  const root = path.join(os.homedir(), 'Library/Caches/ms-playwright');
  if (!fs.existsSync(root)) return undefined;
  const candidates = fs
    .readdirSync(root)
    .filter(n => n.startsWith('chromium_headless_shell-'))
    .sort()
    .reverse();
  return candidates
    .map(folder =>
      path.join(
        root,
        folder,
        'chrome-headless-shell-mac-arm64',
        'chrome-headless-shell'
      )
    )
    .find(file => fs.existsSync(file));
}

async function startBrowser(entry, options = {}) {
  const engine = process.env.BROWSER ?? 'chromium';
  const { [engine]: driver } = require('playwright-core');
  if (!driver) throw new Error('Unknown browser engine ' + engine);
  const executablePath =
    engine === 'chromium' ? (process.env.CHROME ?? headless()) : undefined;
  const browser = await driver.launch({ headless: true, executablePath });
  const server = web(entry);
  const close = async () => {
    await browser.close();
    server.close();
    server.closeAllConnections();
  };
  const errors = [];
  const messages = [];
  try {
    const url = await serve(server);
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      ...options
    });
    page.on('pageerror', err => {
      errors.push(err.stack ?? String(err));
      console.error(String(err.stack ?? err).slice(0, 800));
    });
    page.on('console', m => {
      if (!['warning', 'error'].includes(m.type())) return;
      if (messages.length < 120)
        messages.push({ type: m.type(), text: m.text().slice(0, 500) });
      if (messages.length < 6) console.error(m.type(), m.text().slice(0, 400));
    });
    await page.goto(url);
    await wait(180);
    if (errors.length) throw Error(errors[0]);
    if (entry === 'lab')
      await page.waitForFunction(
        () => typeof globalThis.__sortables === 'function',
        undefined,
        { timeout: 5000 }
      );
    const run = command =>
      page.evaluate(cmd => globalThis.__sortables(cmd), command);
    return {
      page,
      run,
      url,
      errors,
      messages,
      close,
      version: browser.version()
    };
  } catch (error) {
    await close();
    throw error;
  }
}
module.exports = { startBrowser };
