const fs = require('node:fs');
const path = require('node:path');
const { checks, wait } = require('./checks.cjs');
const { startBrowser } = require('./browser.cjs');
const { bridge } = require('./bridge.cjs');
const [platform = 'web', pattern = 'smoke'] = process.argv.slice(2);
const directory = process.env.RESULTS ?? path.join(__dirname, '../traces');
fs.mkdirSync(directory, { recursive: true });
const file = path.join(
  directory,
  process.env.RUN ?? platform + '-' + Date.now() + '.jsonl'
);
let current = '';
function log(type, info) {
  fs.appendFileSync(
    file,
    JSON.stringify({
      platform,
      type,
      case: current,
      time: Date.now(),
      ...info
    }) + '\n'
  );
}
const failures = [];
let passed = 0;
async function scenario(id, fn) {
  if (!new RegExp(pattern).test(id)) return;
  current = id;
  const t = Date.now();
  console.log('RUN', id);
  try {
    await fn();
    passed++;
    console.log('PASS', id, Date.now() - t);
    log('pass', { ms: Date.now() - t });
  } catch (error) {
    failures.push(id);
    console.error('FAIL', id, String(error).slice(0, 500));
    log('fail', { error: String(error.stack ?? error).slice(0, 2600) });
    if (process.env.STOP_ON_FAIL === '1') throw error;
  }
}
async function suite(run, page) {
  const lab = checks(run, log);
  const engines = ['flat', 'section', 'flash', 'legend'];
  const routes = [
    [0, 1],
    [1, 8],
    [9, 0],
    [4, 2],
    [8, 11],
    [11, 8]
  ];
  await scenario('smoke/grid', () =>
    lab.grid({ count: 12 }, routes.slice(0, 2))
  );
  await scenario('grid/rtl', () => lab.grid({ count: 12, rtl: true }, routes));
  await scenario('grid/index', () =>
    lab.grid({ count: 12, indexed: true }, routes)
  );
  await scenario('grid/large', () =>
    lab.grid({ count: 100 }, [
      [0, 99],
      [99, 0],
      [13, 14],
      [14, 43],
      [45, 3]
    ])
  );
  await scenario('grid/dense', () =>
    lab.grid({ count: 400 }, [
      [17, 18],
      [0, 399],
      [399, 2]
    ])
  );
  await scenario('grid/zero', () =>
    lab.grid({ count: 12, duration: 0 }, [
      [0, 1],
      [1, 11],
      [4, 4]
    ])
  );
  for (const kind of ['cancel', 'delay', 'ignore', 'replace', 'external']) {
    await scenario('recovery/' + kind, () => lab.interruption(kind));
  }
  for (const engine of engines) {
    await scenario('smoke/' + engine, () => lab.list(engine, 48));
    await scenario('long/' + engine, () => lab.list(engine, 10000, true));
    await scenario('stress/' + engine, () => lab.list(engine, 100000, true));
    for (const direction of [1, -1]) {
      await scenario('edge/' + engine + '/' + direction, () =>
        lab.edges(engine, direction)
      );
    }
  }
  await scenario('sections/empty', () => lab.section());
  await scenario('smoke/board', () => lab.transfer(false));
  await scenario('smoke/mixed', () => lab.transfer(true));
  await scenario('smoke/live', () => lab.transfer(true, true));
  if (pattern.includes('focusstage')) {
    await require('./focus-stage.cjs').focusStage(lab, run, scenario, log);
  }
  if (pattern.includes('focuspin/')) {
    await require('./focus-pin.cjs').focusPin(lab, run, scenario, log, page);
  }
  if (page && pattern.includes('touch')) {
    await require('./touch.cjs').touchTests(page, lab, scenario, log);
  }
  if (/profile|threshold/.test(pattern)) {
    await require('./sustained.cjs').sustained(lab, run, scenario, log);
  }
  if (pattern.includes('sweep/')) {
    await require('./sweep.cjs').sweep(lab, run, scenario, log);
  }
  if (pattern.includes('pair')) {
    await require('./pair.cjs').pair(lab, run, scenario, log, page);
  }
  if (page && pattern.includes('eviction/')) {
    await require('./eviction.cjs').eviction(lab, run, scenario, log, page);
  }
  if (page && pattern.includes('retention/')) {
    await require('./retention.cjs').retention(lab, scenario, log, page);
  }
  if (pattern.includes('travel')) {
    await require('./travel.cjs').travel(lab, run, scenario, log, page);
  }
  if (/focus|hold|rollback|external/.test(pattern)) {
    await require('./resilience.cjs').resilience(lab, run, scenario, log, page);
  }
  if (page && /pointer|all/.test(pattern)) {
    const { pointerTests } = require('./pointer.cjs');
    await pointerTests(page, lab, scenario, log);
  }
  if (page && pattern.includes('interaction')) {
    await require('./interaction.cjs').interactions(page, lab, scenario, log);
  }
  if (page && pattern.includes('gesture/')) {
    await require('./gestures.cjs').gestures(page, lab, scenario, log);
  }
  if (page && pattern.includes('shortdrop/')) {
    await require('./drop-input.cjs').dropInput(page, lab, scenario, log);
  }
  if (page && pattern.includes('continuous')) {
    await require('./scrolling.cjs').scrolling(page, lab, scenario, log);
  }
  if (page && pattern.includes('tracking/')) {
    await require('./tracking.cjs').tracking(page, lab, scenario, log);
  }
  if (pattern.includes('soak')) {
    const { soak } = require('./soak.cjs');
    await soak(lab, run, scenario, log, page);
  }
}
async function main() {
  console.log('Writing results to', file);
  let device, browser;
  try {
    if (platform === 'web') {
      browser = await startBrowser(
        'lab',
        pattern.includes('touch') ? { isMobile: true, hasTouch: true } : {}
      );
      log('version', {
        engine: process.env.BROWSER ?? 'chromium',
        version: browser.version
      });
      await suite(browser.run, browser.page);
      await wait(180);
      if (browser.errors.length) failures.push('pageerror');
      log('console', { errors: browser.errors, messages: browser.messages });
    } else {
      if (!['ios', 'android'].includes(platform))
        throw Error('Unsupported device');
      device = await bridge();
      await suite(device.command(platform));
    }
    if (!passed && !failures.length) throw new Error('No matching tests');
    console.log({ passed, failures });
    log('summary', { passed, failures });
    if (failures.length) process.exitCode = 1;
  } finally {
    if (browser) await browser.close();
    device?.stop();
  }
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
