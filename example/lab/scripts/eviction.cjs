const assert = require('node:assert/strict');
const { checkOrder, ids, wait } = require('./checks.cjs');

const n = 100000;
const deep = 50000;
const away = 85000;
const target = 70000;
const names = ['today', 'next'];

// Inspect the actual hit target without scrolling it into view. A retained
// card can be mounted but clipped beyond the edge of its list.
function geometry(page, key, pane) {
  return page.evaluate(
    ({ key, pane }) => {
      const nodes = document.querySelectorAll(
        '[data-testid="card-' + key + '"]'
      );
      const card = nodes[0];
      if (!card) return { count: 0 };
      const box = card.getBoundingClientRect();
      const clip = document
        .querySelector('[data-testid="' + pane + '"]')
        .getBoundingClientRect();
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      return {
        count: nodes.length,
        top: box.top,
        height: box.height,
        bottomRoom: clip.bottom - box.bottom,
        inside:
          x >= clip.left && x < clip.right && y >= clip.top && y < clip.bottom,
        hit: card.contains(document.elementFromPoint(x, y))
      };
    },
    { key, pane }
  );
}

async function eviction(lab, run, scenario, log, page) {
  const { open, read, clear, action, until, rest } = lab;
  const card = id => page.getByTestId('card-' + id);
  const check = id => page.getByTestId('press-' + id);
  const mounted = id => card(id).waitFor({ state: 'visible', timeout: 8000 });
  const actor = async key => (await read({ track: [key] })).tracked[key];

  // Use non-initial slots. FlatList keeps its first render batch mounted.
  for (const [label, source] of [
    ['live', 1],
    ['flat', 0],
    ['legend', 1]
  ]) {
    await scenario('eviction/' + label, async () => {
      const live = label === 'live';
      const dest = 1 - source;
      const data = live ? [ids(4), ids(n, 4)] : [ids(n), ids(n, n)];
      const key = data[source][deep];
      const to = live ? 1 : target;
      await open({ route: live ? 'live' : 'pair', count: n });
      if (!live) {
        await action('scrollTo', to, names[dest]);
        await mounted(data[dest][to]);
      }
      const scrollSource = index =>
        live
          ? action('scrollTo', index)
          : action('scrollTo', index, names[source]);
      await scrollSource(deep);
      await mounted(key);
      await check(key).click({ timeout: 3500 });
      assert.equal(await check(key).getAttribute('aria-checked'), 'true');
      await actor(key); // Opt this distant key into per-item counters before pickup.
      await clear();
      await action('begin', names[source], deep);
      await until(
        s => s.driver.phase === 'dragging' && (live || s.driver.preview),
        'pickup'
      );
      await action('moveTo', names[dest], to);
      await wait(240);
      await scrollSource(away);
      await mounted(data[source][away]);
      await card(key + 1).waitFor({ state: 'detached', timeout: 6000 });
      const held = await read({ track: [key] });
      const pane = held.driver.panes?.[source];
      log('evicted-source', {
        key,
        to: held.driver.toIndex,
        actor: held.tracked[key],
        offset: pane?.offset ?? held.driver.offset,
        retained: pane?.retained
      });
      assert.equal(held.driver.phase, 'dragging');
      assert.equal(held.driver.toIndex, to);
      assert.equal(held.changes.length, 0);
      assert.equal(held.tracked[key].unmount + held.tracked[key].renderItem, 0);
      assert.equal(await card(key).count(), 1);
      if (!live) {
        assert.ok(!pane.mounted.includes(deep) && pane.retained.includes(deep));
        assert.equal(held.driver.preview, true);
      }
      await action('release');
      const result = await rest();
      data[dest].splice(to, 0, ...data[source].splice(deep, 1));
      checkOrder(result, data);
      const body = await actor(key);
      const bounds = await geometry(
        page,
        key,
        live ? 'transfer' : 'transfer-pane-' + names[dest]
      );
      log('evicted-drop', {
        key,
        body,
        bounds,
        pins: result.driver.panes?.map(p => p.retained)
      });
      assert.equal(body.unmount, live ? 0 : 1);
      assert.equal(body.mount, live ? 0 : 1);
      assert.ok(
        bounds.count === 1 && bounds.inside && bounds.hit,
        'receiver unavailable'
      );
      assert.equal(await check(key).getAttribute('aria-checked'), 'true');
      if (!live) {
        assert.equal(result.driver.preview, false);
        for (const p of result.driver.panes) assert.deepEqual(p.retained, []);
      }
    });
  }

  for (const dest of [0, 1]) {
    await scenario(
      'eviction/append-' + (dest ? 'legend' : 'flat'),
      async () => {
        const source = 1 - dest;
        const data = [ids(n), ids(n, n)];
        const key = data[source][1];
        await open({ route: 'pair', count: n, timeout: 4500 });
        await mounted(key);
        await clear();
        // One call, before mounting the preview or adding the receiver's footer.
        await action('drag', names[source], 1, names[dest], n);
        const result = await rest();
        data[dest].push(...data[source].splice(1, 1));
        checkOrder(result, data);
        const bounds = await geometry(
          page,
          key,
          'transfer-pane-' + names[dest]
        );
        const pane = result.driver.panes[dest];
        log('append', {
          key,
          bounds,
          offset: pane.offset,
          retained: pane.retained,
          last: pane.mounted.at(-1)
        });
        assert.ok(
          bounds.count === 1 && bounds.inside && bounds.hit,
          'append landed outside the viewport'
        );
        assert.deepEqual(pane.retained, []);
      }
    );
  }

  await scenario('eviction/live-delay-wheel', async () => {
    await open({ route: 'live', count: n, decision: 'delay', delay: 1500 });
    await action('scrollTo', target);
    await mounted(target + 4);
    await clear();
    await action('drag', 'today', 0, 'next', target);
    const pending = await until(
      s => s.driver.phase === 'pending' && s.changes.length,
      'owner delay'
    );
    const gap = () =>
      page.evaluate(id => {
        const top = key =>
          document
            .querySelector('[data-testid="card-' + key + '"]')
            .getBoundingClientRect().top;
        return top(id) - top(0);
      }, target + 4);
    const before = await gap();
    const neighbor = await card(target + 4).boundingBox();
    await page.mouse.move(
      neighbor.x + neighbor.width / 2,
      neighbor.y + neighbor.height / 2
    );
    await page.mouse.wheel(0, 104);
    await until(
      s => s.driver.offset > pending.driver.offset + 50,
      'wheel while awaiting owner',
      900
    );
    await wait(100);
    const during = await gap();
    const moved = await read();
    const result = await rest();
    const after = await gap();
    log('pending-wheel', {
      before,
      during,
      after,
      phase: moved.driver.phase,
      scroll: moved.driver.offset - pending.driver.offset,
      actor: result.tracked[0]
    });
    const rows = ids(n, 4);
    rows.splice(target, 0, 0);
    checkOrder(result, [[1, 2, 3], rows]);
    assert.equal(moved.driver.phase, 'pending');
    assert.equal(result.tracked[0].unmount, 0);
    assert.ok(Math.abs(after - before) <= 1.1, 'settled gap changed');
    assert.ok(
      Math.abs(during - after) <= 1.1,
      'card jumped on owner acknowledgement'
    );
  });
}

module.exports = { eviction };
