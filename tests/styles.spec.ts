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

  it('hides the inspector when it has the hidden attribute, which its own display rule would beat', () => {
    expect(readFileSync(resolve(src, 'sidebar/styles/inspector-header.css'), 'utf8')).toMatch(/inspector-view\[hidden\]\s*\{\s*display: none;/);
  });

  it('pairs no stylesheet with a component registered on both surfaces', () => {
    const panel = registeredModules('panel/main.ts');
    const shared = [...registeredModules('sidebar/main.ts')].filter((module) => panel.has(module) && existsSync(`${module}.html`));
    expect(shared.length).toBeGreaterThan(0);
    expect(shared.filter((module) => existsSync(`${module}.css`))).toEqual([]);
  });
});

describe('Computed setter rows', () => {
  it('keeps the disclosure gutter on a setter row and lines its name up with plain Computed rows (geometry: inspector-layout-devtools.spec.ts)', () => {
    const style = document.createElement('style');
    style.textContent = readFileSync(resolve(src, 'sidebar/styles/inspector-internals.css'), 'utf8');
    document.head.append(style);
    document.body.innerHTML = '<div class="computed-row setter"><div class="property-list"><div class="property-row" id="top"><span class="disclosure-spacer"></span></div></div></div>';
    expect(getComputedStyle(document.querySelector('#top .disclosure-spacer')!).display).not.toBe('none');
    style.remove();
    document.body.innerHTML = '';
  });
});

describe('Text links', () => {
  const rules = (file: string) =>
    [...readFileSync(resolve(src, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({
      selectors: m[1].split(',').map((selector) => selector.trim()),
      body: m[2],
    }));

  it('colours notice links and the Settings footer links with the accent text colour from one rule', () => {
    const linkRules = rules('sidebar/styles/base.css').filter((rule) => rule.selectors.includes('.notice a[href]'));
    expect(linkRules.length).toBe(1);
    expect(linkRules[0].selectors).toContain('.settings-about a');
    expect(linkRules[0].body).toMatch(/color:\s*var\(--accent-text\)/);
  });

  it('keeps no second Settings footer link colour rule', () => {
    expect(rules('sidebar/styles/settings-page.css').filter((rule) => rule.selectors.includes('.settings-about a'))).toEqual([]);
  });
});
