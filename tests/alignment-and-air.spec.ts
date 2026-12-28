import { afterEach, describe, expect, it } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const src = resolve(__dirname, '../src');
const read = (file: string) => readFileSync(resolve(src, file), 'utf8').replace(/\r\n/g, '\n');
const shared = [...read('sidebar/sidebar-app.css').matchAll(/@import '\.\/([^']+)';/g)].map((m) => read(`sidebar/${m[1]}`)).join('\n');
const tabFiles = readdirSync(resolve(src, 'panel/tabs')).map((file) => `panel/tabs/${file}`);
const tabCss = tabFiles.filter((file) => file.endsWith('.css')).map(read).join('\n');
const panel = ['panel/column-handle.css', 'panel/column-menu.css', 'panel/command-palette.css', 'panel/detail-head.css'].map(read).join('\n');
// The order of the built file: the styles of the components, then the shared ones, then the panel's own
const css = `:root { --space-1: 2px; --space-2: 4px; --space-3: 8px; --space-4: 12px; --space-5: 16px; --row: 20px; --list-edge: 10px; --divider: rgb(1, 2, 3); --danger: rgb(9, 9, 9); --accent: rgb(7, 7, 7); --radius: 2px; --size-small: 11px; }
${tabCss}\n${panel}\n${shared}\n${read('panel/panel-app.css').replace(/@import '[^']+';/g, '')}`;

// The distances themselves are measured in the browser: alignment-devtools.spec.ts
describe('Alignment and air', () => {
  let style: HTMLStyleElement | null = null;

  afterEach(() => {
    style?.remove();
    style = null;
    document.body.innerHTML = '';
  });

  const look = (html: string, selector: string) => {
    if (!style) {
      style = document.createElement('style');
      style.textContent = css;
      document.head.append(style);
    }
    document.body.innerHTML = html;
    return getComputedStyle(document.querySelector(selector)!);
  };

  it('starts the text of every list on one edge', () => {
    expect(read('sidebar/tokens.css')).toContain('--list-edge: calc(var(--space-3) + var(--space-1));');
    for (const row of ['list-row timeline-row', 'list-row store-row', 'list-row ranked-row', 'list-row problem-row', 'list-row profiler-activity', 'list-row timeline-row plugins-row', 'list-head timeline-header', 'list-head resources-columns', 'list-head store-columns', 'messaging-divider']) {
      const { paddingLeft, borderLeftWidth } = look(`<div class="${row}"></div>`, 'body > div');
      expect([row, paddingLeft, parseFloat(borderLeftWidth) || 0]).toEqual([row, '10px', 0]);
    }
    const panes = tabFiles.filter((file) => file.endsWith('.html')).flatMap((file) => [...read(file).matchAll(/<table\b[^>]*\sclass="([^"]*)"/g)].map((m) => m[1]));
    const filling = panes.filter((classes) => /memory|i18n|compare|validation-list/.test(classes));
    expect(filling.length).toBe(5);
    for (const classes of filling) {
      const html = `<table class="${classes}"><tbody><tr><td id="a"></td><td id="b"></td></tr></tbody></table>`;
      expect([classes, look(html, '#a').paddingLeft, look(html, '#b').paddingLeft, look(html, 'table').width]).toEqual([classes, '10px', '8px', '100%']);
    }
  });

  it('draws the colour of a Timeline row as a shadow, which forced colours leave out instead of making it white', () => {
    expect(read('panel/tabs/timeline-tab.css')).not.toContain('border-left');
    expect(read('panel/tabs/timeline-tab.css')).toContain('.timeline-row.layer-events { --stripe: var(--layer-events); }');
  });

  it('gives the command palette the search row of the other fields, with nothing of its own', () => {
    const html = read('panel/command-palette.html');
    expect(html).toMatch(/<div class="search-row">\s*<input ref="field"\s+class="search-field"/);
    expect(read('panel/command-palette.css')).not.toMatch(/palette-field|search-icon|filter-focus/);
  });

  it('gives every plain field and choice one style', () => {
    for (const field of ['<input type="text">', '<input type="number">', '<select></select>', '<textarea></textarea>', '<input type="text" class="navigate-input">', '<input type="text" class="expression-input">', '<textarea class="messaging-publish-input"></textarea>']) {
      const { borderTopWidth, borderTopStyle, borderTopLeftRadius } = look(`<div class="setting-field">${field}</div>`, '.setting-field > *');
      expect([field, borderTopWidth, borderTopStyle, borderTopLeftRadius]).toEqual([field, '1px', 'solid', '2px']);
    }
    const own = [shared, tabCss, read('panel/reactivity-graph/reactivity-graph.css')].join('\n');
    expect(own).not.toMatch(/\.(force-case|search-input)\b/);
    expect(own).not.toMatch(/(?:\.plugin-action|\.graph-bar) select \{[^}]*border/);
    expect(own).not.toMatch(/\.setting[^{}]*\[aria-invalid="true"\]/);
  });

  it('marks an invalid field in forced colours, where the red of its border is the colour of every border', () => {
    const forced = read('sidebar/styles/base.css').split('@media (forced-colors: active) {')[1];
    expect(forced).toMatch(/:is\(input\[type="text"\], textarea\)\[aria-invalid="true"\] \{\s*outline: 2px dashed Highlight;/);
  });

  it('cuts the state of a detail head before its name', () => {
    expect(look('<span class="detail-state"></span>', 'span').flex).toMatch(/^1 1 0(px|%)?$/);
    expect(look('<h3 class="detail-name"></h3>', 'h3').flex).not.toMatch(/^1 1 0/);
  });

  it('gives the component header the gaps, the right edge and the font of a detail head', () => {
    expect(look('<div class="component-header"></div>', 'div').paddingRight).toBe('4px');
    expect(look('<div class="header-actions"></div>', 'div').gap).toBe('4px');
    expect(look('<div class="component-title"></div>', 'div').gap).toBe('8px');
    expect(shared).not.toMatch(/\.component-name,/);
  });

  it('puts facts and labels on the edge and the gaps of their neighbours', () => {
    expect(look('<div class="section-body"><dl class="facts"></dl></div>', 'dl').paddingTop).toBe('0px');
    expect(look('<dl class="facts"></dl>', 'dl').paddingTop).toBe('8px');
    expect(look('<label class="messaging-section-title"></label>', 'label').paddingLeft).toBe('0px');
    expect(look('<div class="timeline-layers"></div>', 'div').paddingTop).toBe('2px');
    expect(tabCss).toMatch(/\.profiler-live:not\(:empty\) \{\s*padding-right: var\(--space-3\);/);
    expect(look('<div class="leak-check"></div>', 'div').paddingLeft).toBe('8px');
    expect(look('<ul class="i18n-uses"><li></li></ul>', 'li').paddingLeft).toBe('8px');
    expect(read('panel/tabs/problems-tab.css')).not.toContain('column-gap');
  });

  it('has one gap before a colon', () => {
    for (const row of ['property-row', 'definition-row', 'store-change', 'route-param']) expect([row, look(`<div class="${row}"></div>`, 'div').gap]).toEqual([row, '4px']);
    expect(read('panel/tabs/store-tab.html')).toContain('<span class="store-change-path">${change.path}</span><span class="property-colon">:</span>');
  });

  it('starts "Reset columns" on the line of the columns above it', () => {
    expect(shared).toMatch(/\[role="menu"\]:has\(\[role="menuitemcheckbox"\]\) \.more-item::before \{[^}]*width: 1\.5em/);
  });

  it('names every Record button by its visible word', () => {
    const buttons = tabFiles.filter((file) => file.endsWith('.html')).flatMap((file) => [...read(file).matchAll(/<button[^>]*\brecord-btn\b[^>]*>[\s\S]*?<\/button>/g)].map((m) => m[0]));
    expect(buttons.length).toBe(4);
    for (const button of buttons) {
      expect(button).not.toContain('aria-label');
      expect(button).toMatch(/'Stop' : 'Record/);
    }
  });
});
