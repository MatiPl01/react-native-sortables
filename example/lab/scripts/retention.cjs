const assert = require('node:assert/strict');
const { checkOrder, ids, wait } = require('./checks.cjs');

// The destination slot can disappear while the app decides. A transient pin
// is fine. Check that revisiting the row or picking up a new card releases it.
async function retention(lab, scenario, log, page) {
  const { open, read, clear, action, until, rest } = lab;
  const count = 100000;
  const destination = 35000;
  const away = 85000;
  const card = id => page.getByTestId('card-' + id);
  const mounted = id => card(id).waitFor({ state: 'attached', timeout: 5000 });
  const gone = id => card(id).waitFor({ state: 'detached', timeout: 5000 });
  for (const reset of ['return', 'pickup']) {
    await scenario('retention/' + reset, async () => {
      await open({
        route: 'live',
        count,
        decision: 'delay',
        delay: 1700,
        timeout: 4500
      });
      await action('scrollTo', destination);
      await mounted(destination + 4);
      await clear();
      await action('drag', 'today', 0, 'next', destination);
      await until(
        s => s.driver.phase === 'pending' && s.changes.length === 1,
        'app delay'
      );
      await action('scrollTo', away);
      await mounted(away + 4);
      await gone(destination + 5);
      const pending = await read();
      assert.equal(pending.driver.phase, 'pending');
      const end = await rest();
      const rows = ids(count, 4);
      rows.splice(destination, 0, 0);
      checkOrder(end, [[1, 2, 3], rows]);
      const retained = await card(0).count();
      assert.equal(retained, 0, 'distant row stayed pinned');
      const before = end.tracked[0];
      if (reset === 'return') {
        await action('scrollTo', destination);
        await mounted(destination + 4);
        await mounted(0);
        await wait(300);
        const box = await card(0).boundingBox();
        assert.ok(box && box.y > 170 && box.y < 580);
        await action('scrollTo', away);
        await mounted(away + 3);
      } else {
        await action('begin', 'today', 0);
        await until(s => s.driver.phase === 'dragging', 'next drag');
      }
      await gone(0);
      if (reset === 'pickup') {
        await action('cancel');
        await until(s => s.driver.phase === 'idle', 'cancel');
      }
      const after = await read({ track: [0], verify: true });
      log('offscreen-acceptance', {
        reset,
        retained,
        before,
        after: after.tracked[0],
        peak: after.peak
      });
      assert.equal(after.changes.length, 1);
      checkOrder(after, [[1, 2, 3], rows]);
    });
  }
}
module.exports = { retention };
