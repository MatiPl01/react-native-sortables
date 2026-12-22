import { createItemsStore } from './store';

type Renderer = (info: { item: string }) => string;

const asRenderItem = (fn: Renderer) => fn as never;

describe('createItemsStore', () => {
  it('renders the initial node from the initial renderer', () => {
    const store = createItemsStore(
      [['a', 'Item a']],
      asRenderItem(({ item }) => `LARGE:${item}`)
    );

    expect(store.getNode('a')).toBe('LARGE:Item a');
  });

  it('returns undefined only for a key that is not in the store', () => {
    const store = createItemsStore(
      [['a', 'Item a']],
      asRenderItem((() => undefined) as never)
    );

    expect(store.getNode('a')).toBeNull();
    expect(store.getNode('missing')).toBeUndefined();
  });

  // Regression coverage for the collapsible-items case: when only the
  // renderItem identity changes (e.g. an item collapses on drag), the store
  // must re-render the node and notify subscribers. The teleported active item
  // relies on this notification to shrink together with the source item.
  it('re-renders and notifies when the renderItem identity changes', () => {
    const entries: Array<[string, string]> = [['a', 'Item a']];
    const store = createItemsStore(
      entries,
      asRenderItem(({ item }) => `LARGE:${item}`)
    );

    let notified = 0;
    store.subscribeItem('a', () => {
      notified += 1;
    });

    store.update(
      entries,
      asRenderItem(({ item }) => `SMALL:${item}`)
    );

    expect(notified).toBe(1);
    expect(store.getNode('a')).toBe('SMALL:Item a');
  });

  it('does not re-render when neither data, index nor renderer changes', () => {
    const entries: Array<[string, string]> = [['a', 'Item a']];
    const renderer = asRenderItem(({ item }) => `N:${item}`);
    const store = createItemsStore(entries, renderer);

    let notified = 0;
    store.subscribeItem('a', () => {
      notified += 1;
    });

    store.update(entries, renderer);

    expect(notified).toBe(0);
    expect(store.getNode('a')).toBe('N:Item a');
  });

  it('scopes fields to the list and item key until the item is removed', () => {
    const first = createItemsStore([
      ['a', 1],
      ['b', 2]
    ]);
    const second = createItemsStore([['a', 1]]);
    const create = (isTeleported: () => boolean) => ({
      isTeleported,
      syncSource: jest.fn()
    });
    const field = first.getItemState('a', 'text', create);
    const other = first.getItemState('b', 'text', create);
    const star = first.getItemState('a', 'star', create);

    first.setItemTeleported('a', true);
    first.update([
      ['b', 2],
      ['a', 3]
    ]);
    expect(first.getItemState('a', 'text', create)).toBe(field);
    expect(second.getItemState('a', 'text', create)).not.toBe(field);
    expect(field.isTeleported()).toBe(true);
    expect(other.isTeleported()).toBe(false);
    first.setItemTeleported('a', false);
    expect(field.isTeleported()).toBe(false);
    expect(field.syncSource).toHaveBeenCalledTimes(1);
    expect(star.syncSource).toHaveBeenCalledTimes(1);
    expect(other.syncSource).not.toHaveBeenCalled();

    first.update([['b', 2]]);
    first.update([
      ['a', 1],
      ['b', 2]
    ]);
    expect(first.getItemState('a', 'text', create)).not.toBe(field);
    expect(first.getItemState('b', 'text', create)).toBe(other);
  });
});
