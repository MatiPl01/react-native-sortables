import type { LiveWindow } from '../virtualization/window/registry';

// Always pin a virtual destination before publishing, even if its slot has not
// mounted yet. The virtual index acquires its new meaning in the same commit.
export function createRetention(window: LiveWindow) {
  let current = 0;
  let destination = -1;
  let accepted = false;
  let stop: (() => void) | undefined;

  function clear() {
    stop?.();
    stop = undefined;
    current = 0;
    destination = -1;
    accepted = false;
    window.retain();
  }

  return {
    retain(id: number, from: number, to: number) {
      if (id < current || (id === current && destination >= 0 && to < 0))
        return;
      stop?.();
      stop = undefined;
      current = id;
      accepted = false;
      destination = to;
      window.retain(...[from, to].filter(index => index >= 0));
    },

    commit(id: number) {
      accepted = current === id && !!id;
    },

    retire(id: number, distant = false) {
      if (current !== id) return;
      if (
        distant ||
        !accepted ||
        destination < 0 ||
        window.isMounted(destination)
      )
        return clear();
      window.retain(destination);
      stop = window.whenMounted(destination, () => {
        if (id === current) clear();
      });
    },

    dispose: clear
  };
}
