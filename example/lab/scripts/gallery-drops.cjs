const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const { startBrowser } = require('./browser.cjs');
const { point, drag } = require('./pointer.cjs');
const { wait } = require('./checks.cjs');

const card = (page, n) => point(page, 'card-' + n, 0.35);
const last = page => page.getByTestId('last-change').textContent();

async function firstToLast(page, route) {
  const stage = await page.getByTestId('stage').boundingBox();
  const from = await card(page, 0);
  const to = { x: from.x, y: stage.y + stage.height - 13 };
  await drag(page, from, to, 30, async () => {
    await page.waitForFunction(
      () =>
        [...document.querySelectorAll('[data-testid="list"] *')].some(
          el =>
            el.scrollTop > 1000 &&
            el.scrollTop + el.clientHeight >= el.scrollHeight - 1
        ),
      null,
      { timeout: 14000 }
    );
    await wait(240);
    // Compare the actual viewport across the owner commit. The correct
    // order and a visible card before pointerup alone missed the one-row jump.
    await page.evaluate(() => {
      const stage = document.querySelector('[data-testid="stage"]');
      const list = [...stage.querySelectorAll('*')].find(
        el => el.scrollTop > 1000
      );
      const original = stage.querySelector('[data-testid="card-0"]');
      const frames = [];
      const read = () => {
        const [node, duplicate] = stage.querySelectorAll(
          '[data-testid="card-0"]'
        );
        const rect = node?.getBoundingClientRect();
        const hit =
          rect &&
          document.elementFromPoint(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2
          );
        frames.push({
          scroll: list.scrollTop,
          top: rect?.y,
          visible:
            !duplicate &&
            node === original &&
            node.contains(hit) &&
            rect.bottom <= stage.getBoundingClientRect().bottom + 1
        });
      };
      window.dropTrace = new Promise(resolve => {
        const start = performance.now();
        function frame() {
          read();
          if (performance.now() - start > 700) resolve(frames);
          else requestAnimationFrame(frame);
        }
        frame();
      });
    });
  });
  const frames = await page.evaluate(() => window.dropTrace);
  const maxDelta = key =>
    Math.max(...frames.map(f => Math.abs(f[key] - frames[0][key])));
  const status = await last(page);
  console.log(route, {
    status,
    frames: frames.length,
    offset: frames[0].scroll,
    scrollDelta: maxDelta('scroll'),
    cardDelta: maxDelta('top')
  });
  assert.match(status, route === 'section' ? /today 1 → next 25/ : /1 → +48/);
  assert.ok(
    frames.length > 3 && frames.every(f => f.visible),
    'lost the last card'
  );
  assert.ok(
    maxDelta('scroll') <= 1 && maxDelta('top') <= 1,
    'jump during drop'
  );
  const end = await card(page, 0);
  await drag(page, end, await card(page, 45));
  await wait(480);
  assert.match(
    await last(page),
    /^Task #1 .*?(?:next 25|48) →/,
    'last card cannot be picked up again'
  );
}

async function sourceReflow(page, route) {
  const header =
    route === 'board' ? 'transfer-header-later' : 'transfer-header-next';
  const next = route === 'board' ? 7 : 5;
  const top = async () => (await point(page, header)).y;
  const before = await top();
  const origin = await card(page, 0);
  const pitch = (await card(page, 2)).y - origin.y;
  const height = async () =>
    (await page.getByTestId('transfer').boundingBox()).height;
  const initialHeight = await height();
  await drag(page, origin, await card(page, next));
  await wait(430);
  assert.match(await last(page), /today 1 → next /);
  assert.equal(await top(), before, 'three items still need two grid rows');
  const firstDrop = await last(page);
  await drag(
    page,
    await card(page, 1),
    await card(page, next),
    260,
    async () => {
      const shift = before - (await top());
      console.log(
        route,
        'source collapsed during hover',
        shift,
        'expected',
        pitch
      );
      assert.ok(Math.abs(shift - pitch) < 1, 'source kept an empty grid row');
      assert.deepEqual(await card(page, 2), origin);
      assert.equal(
        await last(page),
        firstDrop,
        'premature change during hover'
      );
      if (route === 'live') assert.equal(await height(), initialHeight);
      const gap = await point(page, 'transfer-header-next');
      await page.mouse.move(gap.x, gap.y);
      await wait(200);
      assert.ok(
        Math.abs(before - (await top()) - pitch) < 1,
        'source reopened in gap'
      );
    }
  );
  await wait(430);
  assert.match(await last(page), /Task #2 .*today 1 → next /);
  assert.ok(
    Math.abs(before - (await top()) - pitch) < 1,
    'header moved on release'
  );
}

async function transfers(page, route) {
  const origin = await card(page, 0);
  const target = await card(page, { board: 7, live: 5, pair: 49 }[route]);
  const heading = await point(page, 'transfer-header-today');
  const board = await page.getByTestId('transfer').boundingBox();
  const left = { x: board.x - 6, y: target.y };
  const stage = await page.getByTestId('stage').boundingBox();
  const below = { x: target.x, y: stage.y + stage.height + 12 };
  const baseline = await last(page);
  const cases = { same: origin, left, below, heading };
  // Deliver an actual pointerup beyond the last move, with no intermediate move.
  const cdp =
    (process.env.BROWSER ?? 'chromium') === 'chromium'
      ? await page.context().newCDPSession(page)
      : null;
  if (cdp) cases.upOnly = left;
  for (const [name, end] of Object.entries(cases)) {
    await drag(page, origin, target, 220, async () => {
      if (name === 'below') {
        const area = await page
          .getByTestId(route === 'board' ? 'board-window' : 'transfer')
          .boundingBox();
        assert.ok(below.y > area.y + area.height);
      }
      const held =
        route === 'pair'
          ? await point(page, 'transfer-preview', 0.35)
          : await card(page, 0);
      assert.ok(
        Math.hypot(held.x - target.x, held.y - target.y) < 12,
        route +
          ' failed pickup before ' +
          name +
          JSON.stringify({ origin, held, target })
      );
      if (name === 'upOnly') {
        await cdp.send('Input.dispatchMouseEvent', {
          type: 'mouseReleased',
          button: 'left',
          buttons: 0,
          clickCount: 1,
          ...end
        });
      } else {
        await page.mouse.move(end.x, end.y);
      }
    });
    await wait(410);
    assert.equal(
      await page.evaluate(() => String(window.getSelection())),
      '',
      'selected text outside the drag surface'
    );
    assert.equal(await last(page), baseline, route + ' accepted ' + name);
    assert.deepEqual(
      await card(page, 0),
      origin,
      route + ' failed to return after ' + name
    );
    console.log(route, name, 'returned');
  }
  await cdp?.detach();
  const checkbox = page.getByTestId('press-0');
  await checkbox.click({ timeout: 1800 });
  await wait(100);
  assert.equal(await checkbox.getAttribute('aria-checked'), 'true');
  await drag(page, origin, target, 220, async () => {
    // Leave the second slot in one move. The divider must preserve that
    // slot even when the pointer is now closer to a different row.
    const gap =
      route === 'pair'
        ? { x: board.x + board.width / 2, y: target.y + 32 }
        : await point(page, 'transfer-header-next', 0.4, -0.1);
    await page.mouse.move(gap.x, gap.y);
    await wait(220);
    assert.deepEqual(
      await card(page, 1),
      origin,
      'first remaining item did not close the gap'
    );
  });
  await wait(450);
  assert.match(
    await last(page),
    /today 1 → next 2\b/,
    route + ' lost the last slot in the gap'
  );
  console.log(route, 'gap retained next 2');
  if (route === 'board' && process.env.COMPACT) {
    // The preview grows past the footer. After a valid transfer, scroll the
    // new last row into view and drop at a point below the old clip.
    const scroll = page.getByTestId('board-window');
    const offset = await scroll.evaluate(el => {
      el.scrollTop = el.scrollHeight;
      return el.scrollTop;
    });
    assert.ok(offset > 10, 'expected a board taller than the viewport');
    await wait(220);
    await drag(page, await card(page, 0), {
      x: target.x,
      y: stage.y + stage.height - 9
    });
    await wait(430);
    assert.match(
      await last(page),
      /next 2 → next 3/,
      'visible last row after scroll'
    );
    console.log(route, 'accepted visible row after scrolling', offset);
  }
  const back = await card(page, 1);
  const scroller = page.getByTestId('board-window');
  const checkScroll = route === 'board' && process.env.COMPACT;
  const scrollTop = () => scroller.evaluate(el => el.scrollTop);
  const before = checkScroll && (await scrollTop());
  await drag(page, await card(page, 0), back, 220, async () => {
    if (!checkScroll) return;
    const during = await scrollTop();
    console.log(route, 'source scroll during return', { before, during });
    assert.equal(
      during,
      before,
      'source reflow moved the board under the pointer'
    );
    assert.ok(Math.abs((await card(page, 0)).y - back.y) < 1);
  });
  await wait(450);
  assert.match(await last(page), /next \d+ → today 1/, 'drag after valid drop');
  assert.equal(await checkbox.getAttribute('aria-checked'), 'true');
  await checkbox.click({ timeout: 1800 });
  await wait(100);
  assert.equal(await checkbox.getAttribute('aria-checked'), 'false');
  console.log(
    route,
    'transferred both ways, checkbox preserved and responsive'
  );
  if (route === 'live' && process.env.COMPACT) {
    // At 320 by 568 three grid rows fit above the queue.
    for (const id of [4, 5]) {
      await drag(page, await card(page, id), origin);
      await wait(430);
      assert.match(
        await last(page),
        new RegExp('Task #' + (id + 1) + ' .*next 1 → today 1')
      );
    }
    const full = await last(page);
    await drag(page, await card(page, 6), origin);
    await wait(430);
    assert.equal(await last(page), full, 'grid grew over the queue');
    const area = await page.getByTestId('transfer').boundingBox();
    assert.ok(area.height <= stage.height);
    await drag(page, await card(page, 5), await card(page, 6));
    await wait(430);
    assert.match(
      await last(page),
      /today 1 → next /,
      'return to the queue after reaching capacity'
    );
    console.log(route, 'queue remains usable at grid capacity');
  }
}

async function main() {
  const ctx = await startBrowser('index', {
    viewport: process.env.COMPACT
      ? { width: 320, height: 568 }
      : { width: 1000, height: 900 }
  });
  const { page } = ctx;
  try {
    if (process.env.STANDALONE) {
      await page.context().setOffline(true);
      await page.goto(pathToFileURL(process.env.STANDALONE).href);
    }
    const choose = async route => {
      await page
        .getByTestId('choose-' + route)
        .last()
        .click({ timeout: 3000 });
      await wait(320);
    };
    const routes = process.env.ROUTES?.split(' ') ?? [
      'flat',
      'section',
      'flash',
      'legend',
      'board',
      'live',
      'pair'
    ];
    for (const route of routes) {
      const transfer = ['board', 'live', 'pair'].includes(route);
      const group = transfer ? 'board' : 'flat';
      await choose(group);
      if (route !== group) await choose(route);
      if (!process.env.REFLOW_ONLY)
        await (transfer ? transfers : firstToLast)(page, route);
      if ((route === 'board' || route === 'live') && !process.env.COMPACT)
        await sourceReflow(page, route);
      assert.deepEqual(ctx.errors, []);
    }
  } finally {
    await ctx.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
