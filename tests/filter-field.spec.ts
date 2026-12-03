import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';

const read = (file: string) => readFileSync(resolvePath(__dirname, '../src', file), 'utf8');
const filterInputs = (file: string) => [...read(file).matchAll(/<input\b[^>]*class="[^"]*\bfilter-input\b[^"]*"[^>]*>/g)].map((m) => m[0]);
const placeholder = (input: string) => input.match(/placeholder="([^"]*)"/)?.[1];

describe('DevTools-style filter field', () => {
  const fields: Array<[string, string]> = [
    ['panel/tabs/components-tab.html', 'Find component'],
    ['panel/tabs/timeline-tab.html', 'Filter'],
    ['panel/tabs/router-tab.html', 'Find route'],
    ['panel/tabs/services-tab.html', 'Filter'],
    ['panel/tabs/messaging-tab.html', 'Filter'],
    ['sidebar/components/component-search.html', 'Find component'],
  ];

  for (const [file, text] of fields) {
    it(`${file} uses the shared filter field with placeholder "${text}" and a specific aria-label`, () => {
      const [input] = filterInputs(file);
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
    const css = read('sidebar/sidebar-app.css');
    expect(css).toMatch(/\.filter-input\s*\{[^}]*var\(--filter-icon\)/);
    expect(css).toMatch(/\.filter-input::-webkit-search-cancel-button/);
  });
});
