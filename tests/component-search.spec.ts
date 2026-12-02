import { describe, it, expect, beforeEach, mock } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { ComponentSearch } from '@/sidebar/components/component-search';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('ComponentSearch', () => {
  let app: any;
  let debugHost: { searchComponents: ReturnType<typeof mock>; selectComponentByKey: ReturnType<typeof mock> };

  beforeEach(() => {
    debugHost = { searchComponents: mock().mockResolvedValue([]), selectComponentByKey: mock() };
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(ComponentSearch);
  });

  it('runs a search from input and opens the dropdown', async () => {
    debugHost.searchComponents.mockResolvedValue([{ key: 'comp-1', name: 'my-component', type: 'custom-element' }]);

    app.onSearchInput({ target: { value: 'My' } } as any);
    await flush();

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

    app.onSearchInput({ target: { value: 'a' } } as any);
    app.onSearchInput({ target: { value: 'b' } } as any);
    await flush();
    resolveFirst([{ key: 'a', name: 'a', type: 'custom-element' }]);
    await flush();

    expect(app.searchResults.map((r: any) => r.key)).toEqual(['b']);
  });

  it('clears results when the query is emptied', () => {
    app.searchResults = [{ key: '1', name: 'test', type: 'custom-element' }];
    app.isSearchOpen = true;
    app.onSearchInput({ target: { value: '' } } as any);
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

  it('Escape clears the search', () => {
    app.searchQuery = 'x';
    app.searchResults = [{ key: 'a', name: 'a', type: 'custom-element' }];
    app.isSearchOpen = true;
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
