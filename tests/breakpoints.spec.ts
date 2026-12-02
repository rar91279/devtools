import { describe, it, expect } from 'bun:test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve as resolvePath } from 'node:path';

const root = resolvePath(__dirname, '..');
const cssFiles = ['src/sidebar', 'src/panel']
  .map((dir) => join(root, dir))
  .filter((dir) => existsSync(dir))
  .flatMap((dir) => readdirSync(dir, { recursive: true }).map((file) => join(dir, String(file))))
  .filter((file) => file.endsWith('.css'));

function withoutContainerRules(css: string): string {
  let out = '';
  let i = 0;
  while (i < css.length) {
    const start = css.indexOf('@container', i);
    if (start === -1) return out + css.slice(i);
    out += css.slice(i, start);
    let depth = 0;
    let j = css.indexOf('{', start);
    for (; j < css.length; j++) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}' && --depth === 0) break;
    }
    i = j + 1;
  }
  return out;
}

describe('layout breakpoints', () => {
  it('stacks the split pane with a 720px container query', () => {
    const css = readFileSync(join(root, 'src/sidebar/components/split-pane.css'), 'utf8');
    expect(css).toMatch(/@container\s*\(max-width:\s*719\.98px\)/);
  });

  it('uses the 720px and 400px breakpoints only inside @container rules', () => {
    expect(cssFiles.length).toBeGreaterThan(0);
    for (const file of cssFiles) {
      const outside = withoutContainerRules(readFileSync(file, 'utf8'));
      expect({ file, match: outside.match(/\b(720|719\.98|400|399\.98)px/)?.[0] ?? null }).toEqual({ file, match: null });
    }
  });
});
