import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const styles = resolve(__dirname, '../src/sidebar');
const css = [...readFileSync(resolve(styles, 'sidebar-app.css'), 'utf8').matchAll(/@import '([^']+)';/g)]
  .map((m) => readFileSync(resolve(styles, m[1]), 'utf8')).join('\n');

const ROWS = [
  'property-row', 'binding-head', 'controller-head', 'hook-row', 'hook-class-row', 'dep-row', 'slot-row', 'watch-row', 'definition-row',
  'scope-head', 'scope-toggle', 'error-entry', 'repeat-item', 'detail-row', 'flow-head', 'flow-hop', 'recent-update-head', 'recent-update',
];
const WRAPPING = ['definition-row', 'detail-row', 'flow-head', 'flow-hop'];

// The distances themselves are measured in the browser: small-words-devtools.spec.ts
describe('Rows of the inspector', () => {
  const style = document.createElement('style');

  beforeEach(() => {
    style.textContent = `:root { --row: 20px; }\n${css}`;
    document.head.append(style);
  });

  afterEach(() => {
    style.remove();
    document.body.innerHTML = '';
  });

  const show = (html: string) => {
    document.body.innerHTML = html;
    return getComputedStyle(document.body.firstElementChild!);
  };

  for (const row of ROWS) {
    it(`puts the texts of a .${row} on one line`, () => {
      const look = show(`<div class="${row}"></div>`);
      expect([look.display, look.alignItems, look.lineHeight]).toEqual(['flex', 'baseline', '20px']);
      if (row !== 'scope-toggle') expect(WRAPPING.includes(row) ? look.minHeight : look.height).toBe('20px');
    });
  }

  it('keeps arrows, marks, fields and buttons in the middle', () => {
    for (const child of ['<span class="disclosure"></span>', '<span class="disclosure-spacer"></span>', '<span class="slot-mark"></span>', '<input>', '<span class="date-editor"></span>', '<button class="row-action"></button>', '<span class="open-actions"></span>', '<button class="icon-btn nav-action compact"></button>']) {
      document.body.innerHTML = `<div class="property-row">${child}</div>`;
      expect([child, getComputedStyle(document.body.firstElementChild!.firstElementChild!).alignSelf]).toEqual([child, 'center']);
    }
  });

  it('has binding rows as high as their line, so hidden buttons add nothing', () => {
    document.body.innerHTML = '<div class="binding-row"><div class="row-line"></div></div>';
    expect(getComputedStyle(document.querySelector('.row-line')!).height).toBe('20px');
    expect(css).toMatch(/\.binding-row,\s*\.controller-row \{[^}]*\bpadding: 0 /);
  });
});
