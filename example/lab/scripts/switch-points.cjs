const assert = require('node:assert/strict');
const { startBrowser } = require('./browser.cjs');
const { checks, wait } = require('./checks.cjs');
const { drag, point } = require('./pointer.cjs');

async function firstSlot(page, lab, route, advance) {
  const { open, action, clear, read, rest } = lab;
  await open({ route, count: 10000 });
  // The next removal will take the two-column grid from two rows to one.
  await action('drag', 'today', 0, 'next', 1);
  await rest();
  await clear();
  const section = route === 'board' ? 'later' : 'next';
  const header = () => point(page, 'transfer-header-' + section, 0.2, 1);
  const start = await point(page, 'card-1', 0.35);
  const before = await header();
  const entry = { x: before.x, y: before.y + 4 };
  const slots = [];
  const crossings = [];
  async function sample() {
    const { driver, changes } = await read();
    assert.equal(driver.phase, 'dragging');
    assert.equal(changes.length, 0);
    slots.push([driver.toSection, driver.toIndex]);
  }
  let shift;
  await drag(page, start, entry, 230, async () => {
    await sample();
    shift = before.y - (await header()).y;
    // Keep using screen coordinates. The section, not the finger, moved a row.
    for (const dy of [1, 3, 2]) {
      await page.mouse.move(entry.x, entry.y + dy);
      await wait(30);
      await sample();
    }
    await wait(220);
    await sample();
    if (!advance) return;
    // Visit slot two, reverse into slot one, then deliberately drop in two.
    // Exercise a different axis in the wrapping section and the queue.
    const top = await header();
    const first = { x: top.x, y: top.y + 21 };
    const second =
      route === 'board'
        ? { x: top.x + 140, y: first.y }
        : { x: first.x, y: top.y + 80 };
    for (const end of [first, second, first, second]) {
      await page.mouse.move(end.x, end.y, { steps: 10 });
      await wait(190);
      const { driver, changes } = await read();
      assert.equal(changes.length, 0);
      assert.equal(driver.toSection, section);
      crossings.push(driver.toIndex);
    }
  });
  const end = await rest();
  const [{ toSection, toIndex }] = end.changes;
  const head = end.sections[1].head;
  console.log(
    route,
    JSON.stringify({ shift, slots, crossings, toSection, toIndex, head })
  );
  assert.ok(Math.abs(shift - 60) < 1, 'source did not collapse during hover');
  assert.equal(end.valid, true);
  const expected = advance ? 1 : 0;
  assert.deepEqual(
    [toSection, toIndex, head[expected]],
    [section, expected, 1]
  );
  if (advance) assert.deepEqual(crossings, [0, 1, 0, 1]);
  for (const slot of slots) assert.deepEqual(slot, [section, 0]);
}

async function fastEntry(page, lab) {
  await lab.open({ route: 'board', count: 10000 });
  await lab.action('drag', 'today', 0, 'next', 1);
  await lab.rest();
  await lab.clear();
  const header = () => point(page, 'transfer-header-later', 0.2, 1);
  const start = await point(page, 'card-1', 0.35);
  const { x, y } = await header();
  const slots = [];
  async function move(top) {
    await page.mouse.move(x, top);
    await wait(190);
    const { driver, changes } = await lab.read();
    assert.equal(changes.length, 0);
    assert.equal(driver.toSection, 'later');
    slots.push(driver.toIndex);
  }
  // Cross the heading in one event. The entry ends below the center of
  // the second row once the grid has collapsed.
  await drag(page, start, { x, y: y - 8 }, 100, async () => {
    await move(y + 24);
    await move(y + 25);
    const top = (await header()).y;
    await move(top + 21);
    await move(top + 68);
  });
  const end = await lab.rest();
  console.log('fast entry', slots, end.sections[1].head);
  assert.deepEqual(slots, [0, 0, 0, 2]);
  assert.deepEqual(end.sections[1].head, [4, 5, 1]);
}

async function main() {
  const browser = await startBrowser('lab');
  const lab = checks(browser.run, () => {});
  try {
    for (const route of ['board', 'live']) {
      try {
        await firstSlot(browser.page, lab, route, false);
        await firstSlot(browser.page, lab, route, true);
      } catch (error) {
        process.exitCode = 1;
        console.error(route, error.message);
      }
    }
    await fastEntry(browser.page, lab);
    assert.deepEqual(browser.errors, []);
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
