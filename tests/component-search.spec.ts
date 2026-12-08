import { describe, it, expect, beforeEach, mock } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { ComponentSearch } from '@/sidebar/components/component-search';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const SEARCH_PAUSE_MS = 200;

describe('ComponentSearch', () => {
  let app: any;
  let debugHost: { searchComponents: ReturnType<typeof mock>; selectComponentByKey: ReturnType<typeof mock> };

  beforeEach(() => {
    debugHost = { searchComponents: mock().mockResolvedValue([]), selectComponentByKey: mock() };
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(ComponentSearch);
  });

  const type = (value: string) => (app.searchQuery = value);

  it('runs a search from input and opens the dropdown', async () => {
    debugHost.searchComponents.mockResolvedValue([{ key: 'comp-1', name: 'my-component', type: 'custom-element' }]);

    type('My');
    await sleep(SEARCH_PAUSE_MS);

    expect(debugHost.searchComponents).toHaveBeenCalledWith('my');
    expect(app.isSearchOpen).toBe(true);
    expect(app.activeSearchIndex).toBe(0);
    expect(app.isActiveSearchResult(0)).toBe(true);
  });

  it('drops stale results from an earlier query', async () => {
    let resolveFirst: (v: any) => void = () => {};
    debugHost.searchComponents
      .mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)))
      .mockResolvedValueOnce([{ key: 'b', name: 'b', type: 'custom-element' }]);

    type('a');
    await sleep(SEARCH_PAUSE_MS);
    type('b');
    await sleep(SEARCH_PAUSE_MS);
    resolveFirst([{ key: 'a', name: 'a', type: 'custom-element' }]);
    await flush();

    expect(app.searchResults.map((r: any) => r.key)).toEqual(['b']);
  });

  it('clears results at once and without a search when the query is emptied', async () => {
    type('t');
    app.searchResults = [{ key: '1', name: 'test', type: 'custom-element' }];
    app.isSearchOpen = true;
    type('');
    await sleep(SEARCH_PAUSE_MS);
    expect(debugHost.searchComponents).not.toHaveBeenCalled();
    expect(app.searchResults).toEqual([]);
    expect(app.isSearchOpen).toBe(false);
    expect(app.activeSearchIndex).toBe(-1);
  });

  it('supports keyboard navigation and selection', () => {
    app.searchQuery = 'x';
    app.searchResults = [
      { key: 'a', name: 'a', type: 'custom-element' },
      { key: 'b', name: 'b', type: 'custom-element' },
    ];
    app.activeSearchIndex = 0;
    const key = (k: string) => ({ key: k, preventDefault: mock() }) as any;

    app.onSearchKeydown(key('ArrowDown'));
    expect(app.activeSearchIndex).toBe(1);
    expect(app.isSearchOpen).toBe(true);
    app.onSearchKeydown(key('ArrowDown'));
    expect(app.activeSearchIndex).toBe(0);
    app.onSearchKeydown(key('ArrowUp'));
    expect(app.activeSearchIndex).toBe(1);

    app.onSearchKeydown(key('Enter'));
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('b');
    expect(app.searchQuery).toBe('');
    expect(app.isSearchOpen).toBe(false);
  });

  it('Escape closes the listbox first, then clears the search', () => {
    app.searchQuery = 'x';
    app.searchResults = [{ key: 'a', name: 'a', type: 'custom-element' }];
    app.isSearchOpen = true;
    app.onSearchKeydown({ key: 'Escape', preventDefault: mock() } as any);
    expect(app.isSearchOpen).toBe(false);
    expect(app.searchQuery).toBe('x');
    app.onSearchKeydown({ key: 'Escape', preventDefault: mock() } as any);
    expect(app.searchQuery).toBe('');
    expect(app.searchResults).toEqual([]);
  });

  it('selectSearchResult prevents the input from losing focus first', () => {
    const event = { preventDefault: mock() } as any;
    app.selectSearchResult({ key: 'comp-key', name: 'my-comp', type: 'custom-element' }, event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('comp-key');
  });

  it('openSearch only reopens when there is something to show', () => {
    app.openSearch();
    expect(app.isSearchOpen).toBe(false);
    app.searchQuery = 'a';
    app.searchResults = [{ key: 'a', name: 'a', type: 'custom-element' }];
    app.openSearch();
    expect(app.isSearchOpen).toBe(true);
    app.closeSearch();
    expect(app.isSearchOpen).toBe(false);
  });

  it('setActiveSearchIndex updates the highlighted row', () => {
    app.setActiveSearchIndex(2);
    expect(app.activeSearchIndex).toBe(2);
  });
});

describe('ComponentSearch combobox (rendered)', () => {
  it('exposes the combobox pattern and moves the active descendant with ArrowDown', async () => {
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { IPlatform, PLATFORM } = await import('aurelia');
    const { defineElement } = await import('./helpers');
    const element = await defineElement('component-search', ComponentSearch, 'src/sidebar/components/component-search.html');
    const host = {
      searchComponents: mock().mockResolvedValue([
        { key: 'aui-1', name: 'user-card', type: 'custom-element' },
        { key: 'aui-2', name: 'user-card', type: 'custom-element' },
      ]),
      selectComponentByKey: mock(),
      highlight: mock().mockResolvedValue(true),
    };
    const { appHost, startPromise, tearDown } = createFixture('<component-search></component-search>', class {}, [
      element,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    document.body.appendChild(appHost);
    const input = appHost.querySelector('input')!;
    expect(input.getAttribute('role')).toBe('combobox');
    expect(input.getAttribute('aria-autocomplete')).toBe('list');

    input.focus();
    input.value = 'user';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(SEARCH_PAUSE_MS);
    await tasksSettled();
    const listbox = appHost.querySelector('[role="listbox"]')!;
    expect(input.getAttribute('aria-controls')).toBe(listbox.id);
    expect(input.getAttribute('aria-expanded')).toBe('true');

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    await tasksSettled();
    const active = input.getAttribute('aria-activedescendant')!;
    expect(active).toBe('search-opt-aui-2');
    expect(appHost.querySelector(`#${active}`)!.getAttribute('role')).toBe('option');
    expect(document.activeElement).toBe(input);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    expect(host.selectComponentByKey.mock.calls).toEqual([['aui-2']]);
    await tearDown();
  });
});

describe('ComponentSearch typing (rendered)', () => {
  async function render() {
    const { createFixture } = await import('@aurelia/testing');
    const { IPlatform, PLATFORM } = await import('aurelia');
    const { defineElement } = await import('./helpers');
    const element = await defineElement('component-search', ComponentSearch, 'src/sidebar/components/component-search.html');
    const host = { searchComponents: mock().mockResolvedValue([]), selectComponentByKey: mock(), highlight: mock().mockResolvedValue(true) };
    const fixture = createFixture('<component-search></component-search>', class {}, [
      element,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await fixture.startPromise;
    const input = fixture.appHost.querySelector('input')!;
    const typeKeys = async (text: string) => {
      for (let k = 1; k <= text.length; k++) {
        input.value = text.slice(0, k);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(20);
      }
    };
    return { host, input, typeKeys, tearDown: fixture.tearDown };
  }

  it('searches once, after typing pauses', async () => {
    const { host, typeKeys, tearDown } = await render();
    await typeKeys('user');
    expect(host.searchComponents).not.toHaveBeenCalled();
    await sleep(SEARCH_PAUSE_MS);
    expect(host.searchComponents.mock.calls).toEqual([['user']]);
    await tearDown();
  });

  it('makes no search when the typed text is cleared before the pause', async () => {
    const { host, input, typeKeys, tearDown } = await render();
    await typeKeys('us');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await sleep(SEARCH_PAUSE_MS);
    expect(host.searchComponents).not.toHaveBeenCalled();
    expect(input.value).toBe('');
    await tearDown();
  });
});

describe('ComponentSearch option badges (rendered)', () => {
  it('marks containerless and shadow-DOM results like the panel tree', async () => {
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { IPlatform, PLATFORM } = await import('aurelia');
    const { defineElement } = await import('./helpers');
    const element = await defineElement('component-search', ComponentSearch, 'src/sidebar/components/component-search.html');
    const host = {
      searchComponents: mock().mockResolvedValue([
        { key: 'aui-2', name: 'plain-note', type: 'custom-element', containerless: true },
        { key: 'aui-4', name: 'shadow-child', type: 'custom-element', inShadowRoot: true },
      ]),
      selectComponentByKey: mock(),
      highlight: mock().mockResolvedValue(true),
    };
    const { appHost, startPromise, tearDown } = createFixture('<component-search></component-search>', class {}, [
      element,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    const input = appHost.querySelector('input')!;
    input.value = 'n';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(SEARCH_PAUSE_MS);
    await tasksSettled();
    const badges = [...appHost.querySelectorAll('[role="option"]')].map((o) => [...o.querySelectorAll('.node-kind')].map((b) => b.textContent));
    expect(badges).toEqual([['no host element'], ['shadow DOM']]);
    await tearDown();
  });
});
