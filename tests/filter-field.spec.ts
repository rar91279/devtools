import { describe, it, expect } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { readSharedStyles } from './helpers';

const read = (file: string) => readFileSync(resolvePath(__dirname, '../src', file), 'utf8');
const searchRows = (file: string) => [...read(file).matchAll(/<search-row\b[^>]*>/g)].map((m) => m[0]);
const placeholder = (tag: string) => tag.match(/placeholder="([^"]*)"/)?.[1];
const templates = (dir: string): string[] =>
  readdirSync(resolvePath(__dirname, '../src', dir), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? templates(`${dir}/${entry.name}`) : entry.name.endsWith('.html') ? [`${dir}/${entry.name}`] : []);

describe('Search row', () => {
  const rows: Record<string, string[]> = {
    'panel/reactivity-graph/reactivity-graph.html': ['Find in graph'],
    'panel/tabs/components-tab.html': ['Find component'],
    'panel/tabs/i18n-tab.html': ['Filter keys'],
    'panel/tabs/messaging-tab.html': ['Filter messages', 'Filter channels and signals'],
    'panel/tabs/problems-tab.html': ['Filter problems'],
    'panel/tabs/profiler-tab.html': ['Filter components', 'Filter components'],
    'panel/tabs/resources-tab.html': ['Filter resources'],
    'panel/tabs/router-tab.html': ['Find route'],
    'panel/tabs/services-tab.html': ['Filter services'],
    'panel/tabs/store-tab.html': ['Filter actions', 'Filter state'],
    'panel/tabs/timeline-tab.html': ['Filter events'],
    'sidebar/components/component-search.html': ['Find component'],
    'sidebar/components/inspector-view.html': ['Filter properties'],
  };

  it('stands above every tree and list that can be searched, with its count', () => {
    const found = Object.fromEntries([...templates('panel'), ...templates('sidebar')].map((file) => [file, searchRows(file).map(placeholder)]).filter(([, texts]) => texts!.length));
    expect(found).toEqual(rows);
    for (const file of Object.keys(rows)) for (const tag of searchRows(file)) expect(tag).toContain('count.bind=');
  });

  it('is the only search field of the panes', () => {
    const own = [...templates('panel'), ...templates('sidebar'), ...templates('sources')].filter((file) => read(file).includes('type="search"'));
    expect(own).toEqual(['sidebar/components/search-row.html']);
  });

  it('is borderless with a magnifier, and shows the focus on its line and in forced colors', () => {
    const css = readSharedStyles();
    expect(css).toMatch(/\.search-field\s*\{[^}]*border: 0;[^}]*var\(--search-icon\)/);
    expect(css).toMatch(/\.search-row:has\(> \.search-field:focus\)\s*\{[^}]*border-bottom-color: var\(--filter-focus\)/);
    expect(css).toMatch(/forced-colors: active\)\s*\{\s*\.search-row:has\(> \.search-field:focus\)\s*\{[^}]*outline: 2px solid Highlight/);
    expect(read('sidebar/tokens.css').match(/--search-icon:/g)).toHaveLength(2);
    expect(read('panel/command-palette.html')).toMatch(/<div class="search-row">\s*<input ref="field"\s+class="search-field"/);
  });

  it('marks matches with one rule, and one for forced colours', () => {
    const css = [readSharedStyles(), ...readdirSync(resolvePath(__dirname, '../src/panel/tabs')).filter((file) => file.endsWith('.css')).map((file) => read(`panel/tabs/${file}`)), read('panel/panel-app.css')].join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
    expect(css.match(/(^|[\s,>])mark\b[^{;]*\{/g)).toHaveLength(2);
    expect(css.match(/mark \{ background: Mark; color: MarkText;/g)).toHaveLength(1);
  });

  it('hands every typing pause to its search row, so a key never acts on the list of the old text', () => {
    const tabs = readdirSync(resolvePath(__dirname, '../src/panel/tabs')).filter((file) => file.endsWith('.ts') && read(`panel/tabs/${file}`).includes('new TypingPause'));
    expect(tabs).toHaveLength(9);
    for (const file of tabs) expect([file, read(`panel/tabs/${file.replace('.ts', '.html')}`).match(/typing\.bind=/g)?.length]).toEqual([file, 1]);
    for (const file of Object.keys(rows)) expect([file, searchRows(file).some((tag) => tag.includes('debounce'))]).toEqual([file, false]);
  });

  it('has its keyboard in one place: no pane handles Escape or the Find shortcut of its search itself', () => {
    const users = ['panel/tabs', 'sidebar/components'].flatMap((dir) => readdirSync(resolvePath(__dirname, '../src', dir)).filter((file) => file.endsWith('.ts') && read(`${dir}/${file}`).includes('isFindShortcut')));
    expect(users).toEqual(['search-row.ts']);
    for (const file of Object.keys(rows)) {
      if (file.includes('component-search')) continue;
      expect([file, read(file).match(/focus-list\.bind=/g)?.length]).toEqual([file, rows[file].length]);
      expect([file, read(file).includes(file.startsWith('panel/tabs/') ? 'data-find="tab"' : 'data-find')]).toEqual([file, true]);
    }
  });
});

describe('Loading texts', () => {
  it('use the ellipsis character', () => {
    expect(read('panel/tabs/router-tab.html')).toContain('Loading routes…');
    expect(read('panel/tabs/services-tab.html')).toContain('Loading services…');
    for (const file of ['panel/tabs/router-tab.html', 'panel/tabs/services-tab.html']) expect(read(file)).not.toContain('...');
  });
});
