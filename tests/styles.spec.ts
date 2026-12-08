import { describe, it, expect } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const src = resolve(__dirname, '../src');
const entry = readFileSync(resolve(src, 'sidebar/sidebar-app.css'), 'utf8');

const registeredModules = (main: string) =>
  new Set([...readFileSync(resolve(src, main), 'utf8').matchAll(/from '(\.[^']+)'/g)].map((m) => resolve(dirname(resolve(src, main)), m[1])));

describe('Shared component styles', () => {
  it('imports every file in src/sidebar/styles exactly once from sidebar-app.css', () => {
    const imports = [...entry.matchAll(/@import '\.\/styles\/([^']+)';/g)].map((m) => m[1]);
    const files = readdirSync(resolve(src, 'sidebar/styles')).filter((file) => file.endsWith('.css'));
    expect(files.length).toBeGreaterThan(0);
    expect([...imports].sort()).toEqual([...files].sort());
  });

  it('keeps no rule in sidebar-app.css outside its imports', () => {
    const rest = entry.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@import '[^']+';/g, '').trim();
    expect(rest).toBe('');
  });

  it('pairs no stylesheet with a component registered on both surfaces', () => {
    const panel = registeredModules('panel/main.ts');
    const shared = [...registeredModules('sidebar/main.ts')].filter((module) => panel.has(module) && existsSync(`${module}.html`));
    expect(shared.length).toBeGreaterThan(0);
    expect(shared.filter((module) => existsSync(`${module}.css`))).toEqual([]);
  });
});

describe('Computed setter rows', () => {
  it('hides the disclosure spacer only on the top row of a setter row', () => {
    const style = document.createElement('style');
    style.textContent = readFileSync(resolve(src, 'sidebar/styles/inspector-internals.css'), 'utf8');
    document.head.append(style);
    document.body.innerHTML = '<div class="computed-row setter"><div class="property-list"><div class="property-row" id="top"><span class="disclosure-spacer"></span></div><div class="property-row" id="leaf"><span class="disclosure-spacer"></span></div></div></div>';
    const display = (id: string) => getComputedStyle(document.querySelector(`#${id} .disclosure-spacer`)!).display;
    expect(display('top')).toBe('none');
    expect(display('leaf')).not.toBe('none');
    style.remove();
    document.body.innerHTML = '';
  });
});
