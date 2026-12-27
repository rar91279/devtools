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

    expect(debugHost.searchComponents).toHaveBeenCalledWith('My');
    expect(app.isSearchOpen).toBe(true);
    expect(app.activeSearchIndex).toBe(0);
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

  it('supports keyboard navigation and selection', async () => {
    debugHost.searchComponents.mockResolvedValue([
      { key: 'a', name: 'a', type: 'custom-element' },
      { key: 'b', name: 'b', type: 'custom-element' },
    ]);
    const key = (k: string) => ({ key: k, preventDefault: mock() }) as any;
    type('x');
    await sleep(SEARCH_PAUSE_MS);
    app.closeSearch();

    app.onSearchKeydown(key('ArrowDown'));
    await flush();
    expect(app.isSearchOpen).toBe(true);
    expect(app.activeSearchIndex).toBe(0);
    app.onSearchKeydown(key('ArrowDown'));
    expect(app.activeSearchIndex).toBe(1);
    app.onSearchKeydown(key('ArrowDown'));
    expect(app.activeSearchIndex).toBe(0);
    app.onSearchKeydown(key('ArrowUp'));
    expect(app.activeSearchIndex).toBe(1);

    app.onSearchKeydown(key('Enter'));
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('b');
    expect(app.searchQuery).toBe('');
    expect(app.isSearchOpen).toBe(false);
  });

  it('selectSearchResult prevents the input from losing focus first', () => {
    const event = { preventDefault: mock() } as any;
    app.selectSearchResult({ key: 'comp-key', name: 'my-comp', type: 'custom-element' }, event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('comp-key');
  });

  it('openSearch searches the current text again, and only when there is text', async () => {
    app.openSearch();
    await flush();
    expect(debugHost.searchComponents).not.toHaveBeenCalled();
    expect(app.isSearchOpen).toBe(false);
    debugHost.searchComponents.mockResolvedValue([{ key: 'a', name: 'a', type: 'custom-element' }]);
    type('a');
    app.openSearch();
    await flush();
    expect(debugHost.searchComponents.mock.calls).toEqual([['a']]);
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
    const { appHost, startPromise, stop } = createFixture('<component-search></component-search>', class {}, [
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
    await stop(true);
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
    return { host, input, typeKeys, stop: fixture.stop };
  }

  it('searches once, after typing pauses', async () => {
    const { host, typeKeys, stop } = await render();
    await typeKeys('user');
    expect(host.searchComponents).not.toHaveBeenCalled();
    await sleep(SEARCH_PAUSE_MS);
    expect(host.searchComponents.mock.calls).toEqual([['user']]);
    await stop(true);
  });

  it('makes no search when the typed text is cleared before the pause', async () => {
    const { host, input, typeKeys, stop } = await render();
    await typeKeys('us');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await sleep(SEARCH_PAUSE_MS);
    expect(host.searchComponents).not.toHaveBeenCalled();
    expect(input.value).toBe('');
    await stop(true);
  });

  const keydown = (input: HTMLInputElement, key: string) =>
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

  it('clears the text and closes the dropdown with one Escape, also during the pause', async () => {
    const { host, input, typeKeys, stop } = await render();
    host.searchComponents.mockResolvedValue([{ key: 'aui-1', name: 'user-card', type: 'custom-element' }]);
    await typeKeys('user');
    await sleep(SEARCH_PAUSE_MS);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    input.value = 'user-c';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    keydown(input, 'Escape');
    await sleep(SEARCH_PAUSE_MS);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect([input.value, host.searchComponents.mock.calls.length]).toEqual(['', 1]);
    await stop(true);
  });

  it('keeps the dropdown closed when the box loses focus during the pause', async () => {
    const { host, input, typeKeys, stop } = await render();
    host.searchComponents.mockResolvedValue([{ key: 'aui-1', name: 'user-card', type: 'custom-element' }]);
    input.focus();
    await typeKeys('user');
    input.blur();
    await sleep(SEARCH_PAUSE_MS);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    expect(host.searchComponents).not.toHaveBeenCalled();
    await stop(true);
  });

  it('searches the current text again when the box gets focus back', async () => {
    const { host, input, typeKeys, stop } = await render();
    host.searchComponents.mockResolvedValue([{ key: 'aui-1', name: 'user-card', type: 'custom-element' }]);
    input.focus();
    await typeKeys('user');
    input.blur();
    input.focus();
    await sleep(SEARCH_PAUSE_MS);
    expect(host.searchComponents.mock.calls).toEqual([['user']]);
    expect(input.getAttribute('aria-expanded')).toBe('true');
    await stop(true);
  });

  it('Enter during the pause picks from the results for the text in the box', async () => {
    const { host, input, typeKeys, stop } = await render();
    host.searchComponents.mockImplementation(async (query: string) =>
      query === 'user'
        ? [{ key: 'aui-1', name: 'user-avatar', type: 'custom-element' }, { key: 'aui-2', name: 'user-card', type: 'custom-element' }]
        : [{ key: 'aui-2', name: 'user-card', type: 'custom-element' }],
    );
    await typeKeys('user');
    await sleep(SEARCH_PAUSE_MS);
    input.value = 'user-c';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    input.dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);
    await sleep(0);
    expect(host.selectComponentByKey.mock.calls).toEqual([['aui-2']]);
    await sleep(SEARCH_PAUSE_MS);
    expect(host.searchComponents.mock.calls).toEqual([['user'], ['user-c']]);
    await stop(true);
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
        { key: 'aui-5', name: 'tooltip', type: 'custom-attribute' },
      ]),
      selectComponentByKey: mock(),
      highlight: mock().mockResolvedValue(true),
    };
    const { appHost, startPromise, stop } = createFixture('<component-search></component-search>', class {}, [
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
    expect(badges).toEqual([['no host element'], ['shadow DOM'], ['attribute']]);
    expect(appHost.querySelector('.result-kind')).toBeNull();
    await stop(true);
  });

  it('says when no component matches, in a status region outside the listbox', async () => {
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { IPlatform, PLATFORM } = await import('aurelia');
    const { defineElement } = await import('./helpers');
    const element = await defineElement('component-search', ComponentSearch, 'src/sidebar/components/component-search.html');
    const host = { searchComponents: mock().mockResolvedValue([]), selectComponentByKey: mock(), highlight: mock().mockResolvedValue(true) };
    const { appHost, startPromise, stop } = createFixture('<component-search></component-search>', class {}, [
      element,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    const status = () => appHost.querySelector('[role="status"]')!;
    expect(status().textContent!.trim()).toBe('');
    const input = appHost.querySelector('input')!;
    input.value = 'zzz';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(SEARCH_PAUSE_MS);
    await tasksSettled();
    expect(status().textContent!.replace(/\s+/g, ' ').trim()).toBe('No components match "zzz". Clear search');
    expect(status().closest('[role="listbox"]')).toBeNull();
    expect(appHost.querySelectorAll('[role="option"]')).toHaveLength(0);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    document.body.appendChild(appHost);
    const clear = () => status().querySelector('button');
    input.focus();
    await sleep(0);
    clear()!.focus();
    await tasksSettled();
    expect(clear() === null).toBe(false);
    clear()!.click();
    expect([input.value, document.activeElement === input]).toEqual(['', true]);
    await tasksSettled();
    expect(status().textContent!.trim()).toBe('');

    input.value = 'zzz';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(SEARCH_PAUSE_MS);
    clear()!.focus();
    await tasksSettled();
    clear()!.blur();
    await tasksSettled();
    expect(clear() === null).toBe(true);
    await stop(true);
  });
});
