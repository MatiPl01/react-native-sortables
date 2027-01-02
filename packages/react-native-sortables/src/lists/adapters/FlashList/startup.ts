// Keep the first layout below FlashList 2.3.3's bounded correction window.
// Its public onLoad fires after real row measurements have seeded the estimate.
export function initialRows<T>(data: readonly T[], measured: boolean) {
  return measured || data.length <= 128 ? data : data.slice(0, 128);
}

export function createStartupQueue() {
  let pending: Array<() => void> | null = [];
  let deadline: ReturnType<typeof setTimeout> | undefined;

  function cancel() {
    clearTimeout(deadline);
    if (pending) pending.length = 0;
  }

  return {
    cancel,

    defer(run: () => void) {
      if (!pending) return run();
      // Discard the whole partial gesture on overflow. Dropping just the
      // oldest command could pair a new release with a stale pickup.
      if (pending.length >= 32) return cancel();
      if (pending.length === 0) deadline = setTimeout(cancel, 1500);
      pending.push(run);
    },

    flush() {
      clearTimeout(deadline);
      const current = pending;
      pending = null;
      current?.forEach(run => run());
    }
  };
}
