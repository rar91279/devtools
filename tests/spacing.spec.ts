import { describe, it, expect } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve as resolvePath } from 'node:path';

const root = resolvePath(__dirname, '..');
const src = join(root, 'src');
const cssFiles = readdirSync(src, { recursive: true })
  .map((file) => join(src, String(file)))
  .filter((file) => file.endsWith('.css') && !file.endsWith('tokens.css'));

const spacingDeclaration = /(?:^|[;{\s])((?:margin|padding|inset)[\w-]*|gap|row-gap|column-gap|top|right|bottom|left)\s*:\s*([^;}]+)/g;
const DRAWN_GLYPHS = ['.disclosure::before'];

function rawSpacing(css: string): string[] {
  const found: string[] = [];
  let selector = '';
  css.split(/\r?\n/).forEach((line, index) => {
    if (line.includes('{')) selector = line.slice(0, line.indexOf('{')).trim();
    if (!DRAWN_GLYPHS.includes(selector)) {
      for (const [, property, value] of line.matchAll(spacingDeclaration)) {
        const raw = [...value.matchAll(/(-?\d*\.?\d+)px/g)].filter(([, n]) => ![0, 1].includes(Math.abs(Number(n))));
        if (raw.length) found.push(`${index + 1}: ${property}: ${value.trim()}`);
      }
    }
    if (line.includes('}')) selector = '';
  });
  return found;
}

describe('spacing scale', () => {
  it('defines --space-1 to --space-5 in tokens.css', () => {
    const tokens = readFileSync(join(src, 'sidebar/tokens.css'), 'utf8');
    const values = [1, 2, 3, 4, 5].map((n) => tokens.match(new RegExp(`--space-${n}:\\s*([^;]+);`))?.[1]);
    expect(values).toEqual(['2px', '4px', '8px', '12px', '16px']);
  });

  it('flags raw px spacing', () => {
    expect(rawSpacing('a { padding: 3px 6px; margin: 0; gap: var(--space-2); border: 2px solid; inset: -1px; }')).toEqual([
      '1: padding: 3px 6px',
    ]);
  });

  it('flags raw px offsets', () => {
    expect(rawSpacing('a { right: 12px; top: 1px; }')).toEqual(['1: right: 12px']);
  });

  it('skips the drawn disclosure triangle', () => {
    expect(rawSpacing('.disclosure::before {\n  left: 4px;\n  top: 2.5px;\n}\nb {\n  left: 4px;\n}')).toEqual(['6: left: 4px']);
  });

  it('uses only tokens, 0, 1px or percentages for spacing and offsets outside tokens.css', () => {
    const offenders = cssFiles.flatMap((file) =>
      rawSpacing(readFileSync(file, 'utf8')).map((line) => `${relative(root, file)}:${line}`),
    );
    expect(offenders).toEqual([]);
  });
});
