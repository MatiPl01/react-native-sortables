const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { startBrowser } = require('./browser.cjs');
const { point, drag } = require('./pointer.cjs');
const { wait } = require('./checks.cjs');

async function main() {
  const target = process.env.RESULTS ?? path.join(__dirname, '../traces');
  fs.mkdirSync(target, { recursive: true });
  const ctx = await startBrowser('index');
  const { page } = ctx;
  const take = async name => {
    await wait(250);
    await page.screenshot({ path: path.join(target, name + '.png') });
    const info = await page.evaluate(() => {
      const r = document
        .querySelector('[data-testid="stage"]')
        ?.getBoundingClientRect();
      const footer = document
        .querySelector('[data-testid="last-change"]')
        ?.getBoundingClientRect();
      return {
        cards: document.querySelectorAll('[data-testid^="card-"]').length,
        stage: r ? [r.left, r.top, r.width, r.height] : null,
        footer: footer?.bottom,
        width: document.body.scrollWidth,
        height: document.body.scrollHeight
      };
    });
    console.log(name, JSON.stringify(info));
    assert.ok(info.cards > 0);
  };
  const choose = async id => {
    await page.getByTestId('choose-' + id).click({ timeout: 3000 });
    await wait(330);
  };
  const jumps = async (base = 0) => {
    for (const [j, key] of [
      [1, 50000],
      [2, 99999],
      [0, 0]
    ]) {
      await page.getByTestId('jump-' + j).click({ timeout: 3000 });
      const card = page.getByTestId('card-' + (key + base));
      await card.waitFor({ state: 'visible', timeout: 4500 });
      await wait(340);
      const box = await card.boundingBox();
      const stage = await page.getByTestId('stage').boundingBox();
      assert.ok(
        box && box.y + box.height > stage.y && box.y < stage.y + stage.height,
        'destination not in viewport ' + JSON.stringify({ j, key, box, stage })
      );
    }
  };
  try {
    if (process.env.STANDALONE) {
      await page.context().setOffline(true);
      await page.goto(pathToFileURL(process.env.STANDALONE).href);
      await page.getByTestId('card-0').waitFor({ state: 'visible' });
    }
    await take('grid');
    await drag(page, await point(page, 'card-0'), await point(page, 'card-4'));
    await wait(500);
    await take('grid-after');
    await choose('flat');
    await take('flat');
    await choose('100000');
    await jumps();
    for (const route of ['section', 'legend', 'flash']) {
      await choose(route);
      await jumps();
      await take(route);
    }
    await take('flash-100k');
    await choose('board');
    await take('board');
    await choose('pair');
    await choose('100000');
    await jumps();
    await take('pair');
    await choose('live');
    await choose('100000');
    await jumps(4);
    await take('live');
    await page.setViewportSize({ width: 320, height: 568 });
    await take('mixed-small');
    await choose('grid');
    await take('grid-small');
    await page.setViewportSize({ width: 1024, height: 740 });
    await take('grid-wide');
    assert.deepEqual(ctx.errors, []);
  } finally {
    await ctx.close();
  }
}
main().catch(e => {
  console.error(e);
  process.exitCode = 1;
});
