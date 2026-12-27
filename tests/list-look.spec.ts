import { describe, it, expect } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const src = resolve(__dirname, '../src');
const read = (file: string) => readFileSync(resolve(src, file), 'utf8').replace(/\r\n/g, '\n');
const lists = read('sidebar/styles/lists.css');
const tabs = readdirSync(resolve(src, 'panel/tabs')).filter((file) => file.endsWith('.html')).map((file) => [file, read(`panel/tabs/${file}`)] as const);
const templates = [...tabs, ['plugin-content.html', read('sidebar/components/plugin-content.html')] as const];
const tab = (name: string) => tabs.find(([file]) => file === `${name}-tab.html`)![1];
const classesOf = (tag: string) => (/\sclass="([^"]*)"/.exec(tag)?.[1] ?? '').split(/\s+/);

describe('One list look', () => {
  it('has rows of --row, one line, hover, selection and the default cursor in one place', () => {
    const rows = lists.slice(0, lists.indexOf('}'));
    expect(rows).toContain('.list-row,\n.list-head,\n.list-table tr {');
    expect(rows).toContain('height: var(--row);');
    expect(rows).toContain('border-bottom: 1px solid var(--divider-soft);');
    expect(rows).toContain('cursor: default;');
    expect(lists).toMatch(/\.list-row:hover,\n\.list-table tbody tr:hover \{\s*background: var\(--bg-hover\);/);
    expect(lists).toMatch(/\.list-row\.selected,\n\.list-table tbody tr\.selected \{\s*background: var\(--bg-selected\);/);
    expect(lists).toMatch(/\.list-head,\n\.list-table thead tr \{[^}]*background: var\(--bg-toolbar\);[^}]*font-family: var\(--font-ui\);/);
  });

  it('is used by every table', () => {
    const tables = templates.flatMap(([file, html]) => [...html.matchAll(/<table\b[^>]*>/g)].map((m) => [file, m[0]] as const));
    expect(tables.length).toBeGreaterThan(8);
    expect(tables.filter(([, tag]) => !classesOf(tag).includes('list-table'))).toEqual([]);
  });

  it('is used by every row of a list box and every header with a Columns button', () => {
    const options = tabs.flatMap(([file, html]) => [...html.matchAll(/<(div|li)\b[^>]*\srole="option"[^>]*>/g)].map((m) => [file, m[0]] as const));
    expect(options.length).toBeGreaterThanOrEqual(10);
    expect(options.filter(([, tag]) => !classesOf(tag).includes('list-row'))).toEqual([]);
    const heads = tabs.flatMap(([file, html]) => [...html.matchAll(/<div\b[^>]*contextmenu\.trigger="\w+\.openAt\(\$event\)"[^>]*>/g)].map((m) => [file, m[0]] as const));
    expect(heads.length).toBeGreaterThanOrEqual(7);
    expect(heads.filter(([, tag]) => !classesOf(tag).includes('list-head'))).toEqual([]);
  });

  it('leaves the focus ring to the shared rule', () => {
    const own = readdirSync(resolve(src, 'panel/tabs')).filter((file) => file.endsWith('.css'))
      .flatMap((file) => [...read(`panel/tabs/${file}`).matchAll(/[^{}]*(?:-row|-activity):focus-visible[^{}]*\{[^}]*\}/g)].map((m) => m[0]));
    expect(own.filter((rule) => !rule.includes('var(--accent)'))).toEqual([]);
  });

  it('puts numbers and their headers right in Resources, Store and Validation', () => {
    const tagsWith = (html: string, className: string) => [...html.matchAll(/<\w+[^>]*\sclass="[^"]*"[^>]*>/g)].map((m) => classesOf(m[0])).filter((list) => list.includes(className));
    expect(lists).toMatch(/\.num \{\s*text-align: right;/);
    for (const [html, className] of [[tab('resources'), 'resources-count'], [tab('store'), 'store-col-index'], [tab('store'), 'store-index'], [tab('store'), 'store-col-changes'], [tab('store'), 'store-changes'], [tab('i18n'), 'i18n-count-cell'], [tab('timeline'), 'timeline-duration']]) {
      const cells = tagsWith(html, className);
      expect(cells.length).toBeGreaterThan(0);
      expect(cells.filter((list) => !list.includes('num'))).toEqual([]);
    }
    expect(read('panel/tabs/resources-tab.ts')).toContain("className: 'num resources-count'");
    expect(tab('validation')).toContain('<th scope="col" class="num">Fields</th><th scope="col" class="num">Errors</th>');
    expect(tab('validation')).toContain('<td class="num">${row.fieldCount}</td>');
    expect(tab('validation')).toContain('<td class="num ${row.errors.length ?');
  });

  it('aligns no number column in the styles of a tab', () => {
    const own = readdirSync(resolve(src, 'panel/tabs')).filter((file) => file.endsWith('.css') && read(`panel/tabs/${file}`).includes('text-align: right'));
    expect(own).toEqual([]);
  });

  it('gives Consolas the height of Segoe UI, so code and normal font stand on one line', () => {
    const tokens = read('sidebar/tokens.css');
    const faces = [...tokens.matchAll(/@font-face \{([^}]*)\}/g)].map((m) => m[1]);
    expect(faces.length).toBe(3);
    for (const face of faces) {
      expect(face).toContain('font-family: "Consolas on the line";');
      expect(face).toContain('ascent-override: 107.9%;');
      expect(face).toContain('descent-override: 25.1%;');
    }
    expect(tokens).toContain('--font-code: Menlo, "Consolas on the line", Consolas,');
    expect(lists).toMatch(/\.list-row,\n\.list-head \{\s*display: flex;\s*align-items: baseline;/);
  });
});
