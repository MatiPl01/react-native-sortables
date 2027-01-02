// Cells report indices only. The pool resolves them against the current data,
// so a recycled binding cannot leak the previous item's content.
export function createWindow() {
  const mounted = new Map<number, number>();
  const listeners = new Set<() => void>();
  let pins = new Set<number>();
  let editor: { key: string; index: number } | undefined;
  let version = 0;
  let indices: readonly number[] | undefined;

  const pinned = (index: number) => pins.has(index) || editor?.index === index;
  const detached = (index: number) => !mounted.has(index) && !pins.has(index);

  function publish() {
    version++;
    indices = undefined;
    for (const listener of listeners) listener();
  }

  // An engine may bind a whole viewport in one layout pass. React can compare
  // the revision for each binding and copy the window once at render time.
  function snapshot() {
    if (!indices) {
      const current = Array.from(mounted.keys());
      for (const pin of pins) if (!mounted.has(pin)) current.push(pin);
      if (editor && detached(editor.index)) current.push(editor.index);
      indices = current;
    }
    return indices;
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    revision: () => version,
    snapshot,
    mounted: () => Array.from(mounted.keys()),
    isMounted: (index: number) => mounted.has(index),

    focus(key: string, index: number) {
      if (editor?.key === key) return;
      const release = editor && detached(editor.index);
      editor = { key, index };
      if (release || detached(index)) publish();
    },

    blur(key: string) {
      if (editor?.key !== key) return;
      const release = detached(editor.index);
      editor = undefined;
      if (release) publish();
    },

    // Resolve against incoming props before React reconciles the keyed rows.
    // A drag can move the input to a pinned destination or shift it one row.
    // Only an unrelated data replacement needs the full key search.
    remapFocus<T>(
      count: number,
      itemAt: (index: number) => T,
      keyExtractor: (item: T) => string
    ) {
      const old = editor;
      if (!old) return;
      const { index, key } = old;
      const matches = (i: number) =>
        i >= 0 && i < count && keyExtractor(itemAt(i)) === key;
      if (matches(index)) return;
      let next = [...pins, index - 1, index + 1].find(matches);
      if (next === undefined) {
        for (let i = 0; i < count; i++) {
          if (matches(i)) {
            next = i;
            break;
          }
        }
      }
      const rows = snapshot().filter(i => i !== index || !detached(i));
      if (next !== undefined && detached(next)) rows.push(next);
      return {
        rows,

        commit() {
          // A concurrent render may be discarded, or focus may have moved.
          if (editor !== old) return;
          editor = next === undefined ? undefined : { key, index: next };
          indices = undefined;
        }
      };
    },

    whenMounted(index: number, ready: () => void) {
      let canceled = false;

      function check() {
        if (!mounted.has(index)) return;
        listeners.delete(check);
        // A cell may have bound inside React's layout phase. Let the remaining
        // bindings settle before asking the owner to reorder.
        queueMicrotask(() => {
          if (canceled) return;
          if (mounted.has(index)) ready();
          else listeners.add(check);
        });
      }

      listeners.add(check);
      check();
      return () => {
        canceled = true;
        listeners.delete(check);
      };
    },

    bind(index: number) {
      const previous = mounted.get(index) ?? 0;
      mounted.set(index, previous + 1);
      if (!previous && !pinned(index)) publish();
      else if (!previous) for (const listener of listeners) listener();
      return () => {
        const remaining = (mounted.get(index) ?? 1) - 1;
        if (remaining > 0) mounted.set(index, remaining);
        else {
          mounted.delete(index);
          if (!pinned(index)) publish();
        }
      };
    },

    // The source is allowed to outlive its list cell. Pin the destination
    // during the handoff so a transient gap in recycler bindings is harmless.
    retain(...next: number[]) {
      const changed =
        [...pins].some(
          i => !next.includes(i) && !mounted.has(i) && editor?.index !== i
        ) || next.some(i => !pinned(i) && !mounted.has(i));
      pins = new Set(next);
      if (changed) publish();
    }
  };
}

export type LiveWindow = ReturnType<typeof createWindow>;
