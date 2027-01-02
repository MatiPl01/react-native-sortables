const assert = require('node:assert/strict');
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const ids = (n, start = 0) => Array.from({ length: n }, (_, i) => start + i);
const reorder = (data, a, b) => {
  const next = data.slice();
  next.splice(b, 0, ...next.splice(a, 1));
  return next;
};
function fingerprint(sections) {
  let hash = 2166136261;
  for (const rows of sections) {
    for (const id of rows) hash = Math.imul(hash ^ id, 16777619) >>> 0;
    hash = Math.imul(hash ^ 0xffffffff, 16777619) >>> 0;
  }
  return hash;
}
function checkOrder(state, expected) {
  assert.equal(state.valid, true, 'missing or duplicate keys');
  assert.deepEqual(
    state.sections.map(s => s.count),
    expected.map(s => s.length)
  );
  assert.equal(state.fingerprint, fingerprint(expected), 'unexpected order');
  for (let i = 0; i < expected.length; i++) {
    const { data, head, tail } = state.sections[i];
    if (data) assert.deepEqual(data, expected[i]);
    assert.deepEqual(head, expected[i].slice(0, 6));
    assert.deepEqual(tail, expected[i].slice(-6));
  }
}

function checks(execute, log) {
  const read = (options = {}) => execute({ op: 'read', ...options });
  const action = (name, ...args) => execute({ op: 'action', name, args });
  const clear = () => execute({ op: 'clear' });
  async function until(predicate, why, timeout = 4400) {
    const t = Date.now();
    let last;
    do {
      await wait(55);
      last = await read();
      if (predicate(last)) return last;
    } while (Date.now() - t < timeout);
    throw new Error(
      why +
        ' after ' +
        (Date.now() - t) +
        'ms ' +
        JSON.stringify({
          phase: last.driver?.phase,
          live: last.live,
          events: last.changes,
          scroll: last.driver?.scrollOffset,
          visible: last.driver?.visible,
          revision: last.revision
        }).slice(0, 460)
    );
  }
  async function open(fixture) {
    await execute({ op: 'open', fixture });
    const first = await until(
      s => s.live > 0 && (!s.driver?.visible || s.driver.visible.length > 0),
      'first layout',
      8500
    );
    await wait(180);
    log('mounted', { fixture, first: first.elapsed, ...stats(await read()) });
  }
  async function rest(count = 1) {
    await until(
      s =>
        s.changes.length >= count &&
        (!s.driver?.phase || s.driver.phase === 'idle'),
      'settling',
      6000
    );
    await wait(130);
    const result = await read({ verify: true, detail: true, track: [0, 1, 2] });
    assert.equal(result.changes.length, count, 'callbacks per drag');
    return result;
  }
  async function scroll(i) {
    await action('scrollToIndex', i);
    const s = await until(
      s => s.driver.visible.includes(i),
      'scroll to ' + i,
      8500
    );
    await wait(180);
    return s;
  }
  function stats(s) {
    const d = s.driver;
    return {
      live: s.live,
      peak: s.peak,
      counts: s.totals,
      revision: s.revision,
      events: s.changes,
      phase: d?.phase,
      offset: d?.scrollOffset,
      visible: d?.visible,
      mounted: d?.mounted?.length,
      retained: d?.retained
    };
  }
  function checkGrid(snapshot, before) {
    assert.ok(snapshot.driver.cells?.length);
    let worst = 0,
      measured = 0;
    const origins = before.driver.cells.map(c => c.rect);
    for (const [index, c] of snapshot.driver.cells.entries()) {
      assert.equal(c.tx, 0, 'resting tx');
      assert.equal(c.ty, 0, 'resting ty');
      assert.equal(c.x, 0, 'resting x');
      assert.equal(c.y, 0, 'resting y');
      assert.equal(c.z, 0, 'resting z');
      if (c.rect && origins[index]) {
        assert.ok(c.rect.width > 0 && c.rect.height > 0);
        worst = Math.max(
          worst,
          Math.abs(c.rect.x - origins[index].x),
          Math.abs(c.rect.y - origins[index].y)
        );
        measured++;
      }
    }
    assert.equal(
      measured,
      origins.length,
      'every mounted grid cell must report geometry'
    );
    assert.ok(worst < 1.01, 'resting grid error ' + worst);
    return { worst, measured };
  }
  async function grid(fixture, moves) {
    await open({ route: 'grid', ...fixture });
    let data = ids(fixture.count);
    const initial = await read({ detail: true });
    for (const [from, to] of moves) {
      await clear();
      await action('begin', from);
      await wait(48);
      await action('moveTo', to);
      await wait(90);
      const mid = await read();
      assert.equal(mid.changes.length, 0);
      assert.equal(mid.driver.phase, 'dragging');
      assert.equal(mid.totals.renderItem, 0);
      assert.equal(mid.driver.toIndex, to);
      await action('release');
      const result = await rest();
      data = reorder(data, from, to);
      const geometry = checkGrid(result, initial);
      log('grid', { from, to, ...stats(result), ...geometry });
      checkOrder(result, [data]);
      assert.equal(result.totals.mount + result.totals.unmount, 0);
      const changed = from === to ? 0 : Math.abs(to - from) + 1;
      assert.equal(result.totals.renderItem, fixture.indexed ? changed : 0);
      assert.equal(result.totals.body, fixture.indexed ? changed : 0);
    }
  }
  async function interruption(decision) {
    await open({ route: 'grid', count: 12, decision });
    const before = await read({ detail: true });
    await clear();
    await action('begin', 0);
    await wait(70);
    await action('moveTo', 8);
    await wait(60);
    if (decision === 'cancel') await action('cancel');
    else if (decision === 'external')
      await execute({ op: 'replace', data: reorder(ids(12), 6, 9) });
    else await action('release');
    await wait(100);
    const result = await rest(
      ['cancel', 'external'].includes(decision) ? 0 : 1
    );
    const expected =
      {
        delay: reorder(ids(12), 0, 8),
        replace: reorder(ids(12), 0, 1),
        external: reorder(ids(12), 6, 9)
      }[decision] ?? ids(12);
    checkOrder(result, [expected]);
    log('recovery', {
      decision,
      ...stats(result),
      ...checkGrid(result, before)
    });
    await clear();
    await action('begin', 2);
    await wait(80);
    assert.equal((await read()).driver.phase, 'dragging');
    await action('cancel');
    await rest(0);
  }
  async function list(route, count, long = false) {
    await open({ route, count, motionMode: process.env.MOTION });
    const split = Math.ceil(count / 2);
    let expected =
      route === 'section'
        ? [ids(split), [], ids(count - split, split)]
        : [ids(count)];
    const first = await read({ verify: true });
    checkOrder(first, expected);
    await clear();
    await action('drag', 1, 4);
    const adjacent = await rest();
    expected[0] = reorder(expected[0], 1, 4);
    log('local', { route, count, ...stats(adjacent) });
    checkOrder(adjacent, expected);
    assert.equal(adjacent.tracked[1].unmount, 0, 'dragged item remounted');
    const from = 1,
      to = count - 3;
    const key = expected[0][from];
    await clear();
    await action('begin', from);
    await until(s => s.driver.phase === 'dragging', 'list pickup');
    await action('moveTo', to);
    await until(s => s.driver.visible.includes(to), 'far target ' + to, 9500);
    await wait(190);
    const held = await read({ track: [key] });
    log('held', {
      route,
      count,
      ...stats(held),
      active: held.tracked[key],
      top: held.driver.activeTop
    });
    assert.equal(held.changes.length, 0);
    assert.equal(held.driver.toIndex, to);
    assert.equal(
      held.tracked[key].unmount,
      0,
      'recycled active item during gesture'
    );
    await action('release');
    const far = await rest();
    if (route === 'section') {
      const moved = expected[0].splice(from, 1)[0];
      expected[2].splice(to - split + 1, 0, moved);
    } else expected[0] = reorder(expected[0], from, to);
    log('far', {
      route,
      count,
      ...stats(far),
      key,
      actualEnd: far.sections.at(-1).tail
    });
    checkOrder(far, expected);
    assert.equal(far.tracked[key].unmount, 0, 'lost owner on long drop');
    assert.ok(far.peak < 512, 'mounted content should stay bounded');
    if (long) {
      for (const i of [count - 1, Math.floor(count / 2), 0, count - 8, 20, 0]) {
        const visible = await scroll(i);
        log('scroll', { route, count, i, ...stats(visible) });
      }
      const after = await read({ verify: true });
      checkOrder(after, expected);
      assert.ok(after.peak < 512);
      assert.equal(after.driver.retained.length, 0);
    }
  }
  async function section() {
    await open({ route: 'section', count: 12, motionMode: process.env.MOTION });
    await clear();
    await action('begin', 1);
    await wait(100);
    await action('moveToSection', 1, 0);
    await wait(200);
    await action('release');
    const result = await rest();
    log('empty-section', stats(result));
    checkOrder(result, [[0, 2, 3, 4, 5], [1], [6, 7, 8, 9, 10, 11]]);
  }
  async function edges(route, direction) {
    await open({ route, count: 10000, motionMode: process.env.MOTION });
    const i = direction === 1 ? 2 : 5000;
    if (i > 10) await scroll(i);
    await clear();
    await action('begin', i);
    await wait(90);
    const start = await read();
    await action('moveBy', direction * 480);
    await wait(1200);
    const held = await read();
    log('edge', {
      route,
      direction,
      start: start.driver.scrollOffset,
      ...stats(held)
    });
    await action('cancel');
    await wait(350);
    const stop = await rest(0);
    assert.ok(
      direction * (held.driver.scrollOffset - start.driver.scrollOffset) > 80,
      'edge did not scroll'
    );
    assert.equal(stop.driver.retained.length, 0);
    const after = await read();
    assert.ok(
      Math.abs(after.driver.scrollOffset - stop.driver.scrollOffset) < 1.1,
      'runaway scroll'
    );
  }
  async function transfer(mixed, live = false) {
    const route = live ? 'live' : mixed ? 'mixed' : 'board';
    await open({ route, count: 10000 });
    const groups = mixed ? ['today', 'next'] : ['today', 'later', 'next'];
    const expected = mixed ? [ids(4), ids(10000, 4)] : [ids(4), [4, 5], [6, 7]];
    const moves = mixed
      ? [
          [0, 0, 1, 1],
          [1, 1, 0, 1]
        ]
      : [
          [0, 0, 2, 1],
          [2, 1, 1, 2],
          [1, 0, 0, 0],
          [1, 0, 0, 1],
          [1, 0, 0, 2],
          [0, 2, 1, 0]
        ];
    for (const [src, a, dst, b] of moves) {
      await clear();
      await action('drag', groups[src], a, groups[dst], b);
      const result = await rest();
      const key = expected[src].splice(a, 1)[0];
      expected[dst].splice(b, 0, key);
      log('transfer', { route, key, ...stats(result) });
      checkOrder(result, expected);
      if (live) {
        assert.equal(result.tracked[key].mount, 0, 'active body remounted');
        assert.equal(result.tracked[key].unmount, 0, 'active body unmounted');
      }
      if (!mixed) {
        assert.equal(
          result.totals.mount + result.totals.unmount,
          0,
          'changed body identity'
        );
        assert.equal(result.totals.renderItem, 0, 'unexpected invocation');
      }
    }
  }
  return {
    grid,
    interruption,
    list,
    section,
    edges,
    transfer,
    read,
    action,
    open,
    until,
    clear,
    rest,
    scroll,
    stats
  };
}
module.exports = { checks, wait, ids, reorder, checkOrder, fingerprint };
