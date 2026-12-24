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
    'panel/tabs/components-tab.html': ['Find component'],
    'panel/tabs/i18n-tab.html': ['Filter keys'],
    'panel/tabs/messaging-tab.html': ['Filter messages', 'Filter subscribers'],
    'panel/tabs/profiler-tab.html': ['Filter components'],
    'panel/tabs/resources-tab.html': ['Filter resources'],
    'panel/tabs/router-tab.html': ['Find route'],
    'panel/tabs/services-tab.html': ['Filter services'],
    'panel/tabs/store-tab.html': ['Filter actions', 'Find in state'],
    'panel/tabs/timeline-tab.html': ['Filter events'],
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
    expect(read('sidebar/components/component-search.html')).toContain('class="search-row"');
  });

  it('is borderless with a magnifier, and shows the focus on its line and in forced colors', () => {
    const css = readSharedStyles();
    expect(css).toMatch(/\.search-field\s*\{[^}]*border: 0;[^}]*var\(--search-icon\)/);
    expect(css).toMatch(/\.search-row:has\(> \.search-field:focus\)\s*\{[^}]*border-bottom-color: var\(--filter-focus\)/);
    expect(css).toMatch(/forced-colors: active\)\s*\{\s*\.search-row:has\(> \.search-field:focus\)\s*\{[^}]*outline: 2px solid Highlight/);
    expect(read('sidebar/tokens.css').match(/--search-icon:/g)).toHaveLength(2);
  });
});

describe('Loading texts', () => {
  it('use the ellipsis character', () => {
    expect(read('panel/tabs/router-tab.html')).toContain('Loading routes…');
    expect(read('panel/tabs/services-tab.html')).toContain('Loading services…');
    for (const file of ['panel/tabs/router-tab.html', 'panel/tabs/services-tab.html']) expect(read(file)).not.toContain('...');
  });
});
