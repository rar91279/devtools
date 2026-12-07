import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { readSharedStyles } from './helpers';

const read = (file: string) => readFileSync(resolvePath(__dirname, '../src', file), 'utf8');
const filterInputs = (file: string) => [...read(file).matchAll(/<input\b[^>]*class="[^"]*\bfilter-input\b[^"]*"[^>]*>/g)].map((m) => m[0]);
const placeholder = (input: string) => input.match(/placeholder="([^"]*)"/)?.[1];

describe('DevTools-style filter field', () => {
  const fields: Array<[string, string, number?]> = [
    ['panel/tabs/components-tab.html', 'Find component'],
    ['panel/tabs/timeline-tab.html', 'Filter events'],
    ['panel/tabs/router-tab.html', 'Find route'],
    ['panel/tabs/services-tab.html', 'Filter services'],
    ['panel/tabs/messaging-tab.html', 'Filter messages'],
    ['panel/tabs/messaging-tab.html', 'Filter subscribers', 1],
    ['panel/tabs/store-tab.html', 'Filter actions'],
    ['sidebar/components/inspector-view.html', 'Filter properties'],
    ['sidebar/components/component-search.html', 'Find component'],
  ];

  for (const [file, text, index = 0] of fields) {
    it(`${file} uses the shared filter field with placeholder "${text}" and a specific aria-label`, () => {
      const input = filterInputs(file)[index];
      expect(input).toBeDefined();
      expect(placeholder(input)).toBe(text);
      expect(input).toMatch(/aria-label="[^"]{8,}"/);
    });
  }

  it('styles the field from measured DevTools tokens with a funnel icon', () => {
    const tokens = read('sidebar/tokens.css');
    for (const token of ['--filter-height', '--filter-radius', '--filter-bg', '--filter-border', '--filter-focus', '--filter-icon']) {
      expect(tokens).toContain(`${token}:`);
    }
    const css = readSharedStyles();
    expect(css).toMatch(/\.filter-input\s*\{[^}]*var\(--filter-icon\)/);
    expect(css).toMatch(/\.filter-input::-webkit-search-cancel-button/);
  });
});

describe('Loading texts', () => {
  it('use the ellipsis character', () => {
    expect(read('panel/tabs/router-tab.html')).toContain('Loading routes…');
    expect(read('panel/tabs/services-tab.html')).toContain('Loading services…');
    for (const file of ['panel/tabs/router-tab.html', 'panel/tabs/services-tab.html']) expect(read(file)).not.toContain('...');
  });
});
