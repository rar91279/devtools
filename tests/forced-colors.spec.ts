import { describe, it, expect } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const src = resolve(__dirname, '../src');
const files = (ending: string) => readdirSync(src, { recursive: true }).map(String).filter((file) => file.endsWith(ending));
const read = (file: string) => readFileSync(join(src, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const FORCED = /@media \(forced-colors: active\) \{((?:[^{}]*\{[^{}]*\})*)\s*\}/g;
const forced = (css: string) => [...css.matchAll(FORCED)].map((match) => match[1]).join('\n');
const base = forced(read('sidebar/styles/base.css')).replace(/\s+/g, ' ');

describe('Forced colours', () => {
  it('draws the shared icons in system colours', () => {
    expect(base).toContain('[data-icon]::before { background: ButtonText; }');
    expect(base).toContain('a[data-icon]::before { background: LinkText; }');
    expect(base).toMatch(/:is\(:disabled, \[aria-disabled="true"\]\)\[data-icon\]::before \{ background: GrayText; \}/);
  });

  it('keeps the triangle of an open or closed row, whose transparent borders would turn solid', () => {
    expect(base).toContain('.disclosure::before { border-left-color: ButtonText; forced-color-adjust: none; }');
  });

  it('outlines the active tab, the selected row and every pressed button, and keeps the focus apart', () => {
    const on = ':where([aria-selected="true"], button[aria-pressed="true"], .tool-btn.active)';
    expect(base).toContain(`${on} { outline: 1px solid Highlight;`);
    expect(base).toContain(`${on}:focus-visible { outline: 3px double Highlight;`);
  });

  it('keeps the marked letters of a search readable', () => {
    expect(base).toContain('mark { background: Mark; color: MarkText; forced-color-adjust: none; }');
  });

  it('draws the line of an invalid pattern dashed, because it cannot be red', () => {
    expect(forced(read('sidebar/styles/search.css'))).toMatch(/\[aria-invalid="true"\]\) \{\s*outline: 2px dashed Highlight;/);
  });

  it('keeps the hatching that tells waiting from work', () => {
    for (const file of ['panel/startup-line.css', 'panel/tabs/profiler-tab.css', 'panel/tabs/profiler-waterfall.css'])
      expect(forced(read(file))).toMatch(/\{[^}]*repeating-linear-gradient[^}]*forced-color-adjust: none;/);
  });

  it('keeps the background of a Waterfall name in every state of its row, and all four sides of its frame', () => {
    const css = read('panel/tabs/profiler-waterfall.css').replace(/\s+/g, ' ');
    expect(css).toMatch(/ \.wf-name \{[^}]*background: var\(--bg\);/);
    const marked = [...css.matchAll(/([^{}]*\.wf-row[^{}]*\.wf-name[^{}]*)\{([^}]*)\}/g)].filter(([, selector]) => /:hover|\.selected/.test(selector));
    expect(marked.length).toBeGreaterThan(2);
    expect(marked.filter(([, , body]) => /background(-color)?:/.test(body)).map(([rule]) => rule)).toEqual([]);
    expect(css).toContain('.wf-row.selected .wf-name { outline: 1px solid Highlight; outline-offset: -1px; }');
  });

  it('has no template that marks a row, tab or button by a class alone', () => {
    const tags = files('.html').flatMap((file) => [...readFileSync(join(src, file), 'utf8').matchAll(/<\w[^<]*?\$\{[^}]*\? '(?:active|selected)' : ''[^<]*?>\s/g)].map((match) => match[0]));
    expect(tags.length).toBeGreaterThan(5);
    expect(tags.filter((tag) => !/aria-(selected|pressed)=|class="tool-btn /.test(tag))).toEqual([]);
  });

  it('gives every dot, line and bar that is only a background a system colour', () => {
    const tokens = forced(read('sidebar/tokens.css'));
    expect(tokens).toMatch(/^\s*:root:root \{/);
    const used = files('.css').flatMap((file) => [...read(file).replace(FORCED, '').matchAll(/background: var\((--(?!bg|graph-surface|overview-tile)[\w-]+)\);/g)].map((match) => [file.replaceAll('\\', '/'), match[1]]));
    expect(used.length).toBeGreaterThan(15);
    const missing = used.filter(([file, token]) => !new RegExp(`${token}: (CanvasText|Highlight);`).test(tokens) && !forced(read(file)));
    expect(missing).toEqual([]);
  });
});
