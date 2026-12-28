import { describe, it, expect } from 'bun:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve as resolvePath } from 'node:path';
import { readSharedStyles } from './helpers';

const css = readFileSync(resolvePath(__dirname, '../src/sidebar/tokens.css'), 'utf8');

type Rgba = [number, number, number, number];

function block(selector: string): Record<string, string> {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = css.match(new RegExp(`(^|\\n)${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`missing ${selector}`);
  return Object.fromEntries([...match[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

function parse(value: string): Rgba {
  const hex = value.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1) as Rgba;
  const rgba = value.match(/^rgba?\(([^)]+)\)$/);
  if (!rgba) throw new Error(`unsupported colour ${value}`);
  const [r, g, b, a = '1'] = rgba[1].split(',').map((s) => s.trim());
  return [Number(r), Number(g), Number(b), Number(a)];
}

const over = ([r, g, b, a]: Rgba, [br, bg, bb]: Rgba): Rgba => [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a), 1];

function luminance([r, g, b]: Rgba): number {
  const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(fg: Rgba, bg: Rgba): number {
  const [hi, lo] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
  return (hi + 0.05) / (lo + 0.05);
}

const light = block(':root');
const themes = { light, dark: { ...light, ...block(':root.dark') } };
const TEXT = ['--text', '--text-muted', '--text-faint', '--accent-text', '--danger', '--ok'];
const BACKGROUNDS = ['--bg', '--bg-toolbar', '--bg-inset'];

describe('design tokens', () => {
  for (const [name, tokens] of Object.entries(themes)) {
    const color = (token: string) => over(parse(tokens[token]), parse(tokens['--bg']));

    for (const text of TEXT) {
      for (const bg of BACKGROUNDS) {
        it(`${name}: ${text} on ${bg} is at least 4.5:1`, () => {
          expect(contrast(color(text), color(bg))).toBeGreaterThanOrEqual(4.5);
        });
      }
    }

    it(`${name}: --text-muted on a hovered row is at least 4.5:1`, () => {
      expect(contrast(color('--text-muted'), color('--bg-hover'))).toBeGreaterThanOrEqual(4.5);
    });

    it(`${name}: --text on the selected row is at least 4.5:1`, () => {
      expect(contrast(color('--text'), color('--bg-selected'))).toBeGreaterThanOrEqual(4.5);
    });

    it(`${name}: --accent-text on the selected row is at least 4.5:1`, () => {
      expect(contrast(color('--accent-text'), color('--bg-selected'))).toBeGreaterThanOrEqual(4.5);
    });

    it.each(['--text-muted', '--accent-text'])(`${name}: %s on the tint of the Overview header is at least 4.5:1`, (text) => {
      const [r, g, b] = parse(tokens['--accent']);
      expect(contrast(color(text), over([r, g, b, name === 'dark' ? 0.14 : 0.1], parse(tokens['--bg'])))).toBeGreaterThanOrEqual(4.5);
    });

    const PAIRS: [string, string][] = [
      ['--syntax-string', '--bg-active'],
      ['--syntax-name', '--bg'],
      ['--text-muted', '--bg-selected'],
      ['--text-muted', '--bg-hover'],
    ];
    for (const [text, bg] of PAIRS) {
      it(`${name}: ${text} on ${bg} is at least 4.5:1`, () => {
        expect(contrast(color(text), color(bg))).toBeGreaterThanOrEqual(4.5);
      });
    }

    it(`${name}: the cached controller row's text as rendered is at least 4.5:1`, () => {
      const opacity = Number(readSharedStyles().match(/\.controller-row\.inactive\s*\{[^}]*opacity:\s*([\d.]+)/)?.[1] ?? 1);
      for (const text of ['--text', '--text-muted', '--syntax-tag', '--syntax-string', '--text-faint']) {
        const [r, g, b, a] = color(text);
        expect([text, contrast(over([r, g, b, a * opacity], color('--bg')), color('--bg')) >= 4.5]).toEqual([text, true]);
      }
    });
  }

  for (const [name, tokens] of Object.entries(themes)) {
    it(`${name}: --warn on --bg is at least 4.5:1`, () => {
      expect(contrast(over(parse(tokens['--warn']), parse(tokens['--bg'])), parse(tokens['--bg']))).toBeGreaterThanOrEqual(4.5);
    });
  }

  it('aliases the three timeline layer colours to existing tokens', () => {
    for (const layer of ['events', 'bus', 'nav']) expect(light[`--layer-${layer}`]).toMatch(/^var\(--/);
  });

  it('uses the fixed faint text values', () => {
    expect(themes.light['--text-faint']).toBe('#6b7075');
    expect(themes.dark['--text-faint']).toBe('#8f949a');
  });

  it('declares dark values only in :root.dark', () => {
    expect(css.match(/:root\.dark\s*\{/g)).toHaveLength(1);
    expect(css).not.toMatch(/prefers-color-scheme/);
    const sidebarCss = readSharedStyles();
    expect(sidebarCss).not.toMatch(/--bg\s*:/);
    expect(sidebarCss).not.toMatch(/prefers-color-scheme:\s*dark/);
  });

  it('matches the DevTools font sizes (12px UI and code, measured in Chrome DevTools) and keeps px sizes in tokens', () => {
    expect(light['--size-ui']).toBe('12px');
    expect(light['--size-code']).toBe('12px');
    expect(light['--size-small']).toBe('11px');
    const src = resolvePath(__dirname, '../src');
    const styles = readdirSync(src, { recursive: true }).map(String).filter((file) => file.endsWith('.css') && !file.endsWith('tokens.css'));
    for (const file of styles) {
      expect([file, readFileSync(join(src, file), 'utf8').match(/font(-size)?:[^;]*\d+px[^;]*;/g)]).toEqual([file, null]);
    }
  });

  const WATERFALL = ['navigation', 'component', 'hook', 'router', 'request', 'template', 'update'];
  for (const [name, tokens] of Object.entries(themes)) {
    it(`${name}: every waterfall colour reaches 3:1 against --bg`, () => {
      for (const type of WATERFALL) expect([type, contrast(parse(tokens[`--wf-${type}`]), parse(tokens['--bg'])) >= 3]).toEqual([type, true]);
    });
  }

  const panelCss = readFileSync(resolvePath(__dirname, '../src/panel/panel-app.css'), 'utf8');
  const emptyShare = Number(panelCss.match(/\.chip-empty\[aria-pressed="true"\][^{]*\{\s*color: color-mix\(in srgb, var\(--text\) (\d+)%, var\(--text-muted\)\)/)?.[1]) / 100;
  for (const [name, tokens] of Object.entries(themes)) {
    it.each(['--bg', '--bg-toolbar'])(`${name}: a chip on %s is readable while pressed, empty or under the mouse`, (bar) => {
      const color = (token: string) => parse(tokens[token]);
      const pressed = over(color('--bg-selected'), color(bar));
      const [r, g, b] = color('--text');
      expect(contrast(color('--text'), pressed)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(over([r, g, b, emptyShare], color('--text-muted')), pressed)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(color('--text'), over(color('--bg-hover'), color(bar)))).toBeGreaterThanOrEqual(4.5);
    });
  }

  const graph = readFileSync(resolvePath(__dirname, '../src/panel/reactivity-graph/reactivity-graph.css'), 'utf8');
  const arrowShare = Number(graph.match(/\.graph-edge path \{[^}]*color-mix\(in srgb, var\(--text-faint\) (\d+)%, var\(--bg\)\)/)?.[1]) / 100;
  for (const [name, tokens] of Object.entries(themes)) {
    it(`${name}: the graph has readable texts, dots and arrows`, () => {
      const color = (token: string) => parse(tokens[token]);
      const low = (names: string[], least: number) => names.filter((token) => contrast(color(token), color('--graph-surface')) < least);
      expect(low(['--text', '--text-muted', '--warn', '--syntax-string', '--syntax-number', '--syntax-boolean'], 4.5)).toEqual([]);
      expect(low(['--wf-request', '--text-muted', '--wf-template', '--wf-navigation', '--accent'], 3)).toEqual([]);
      const onMatch = (names: string[], least: number) => names.filter((token) => contrast(color(token), color('--graph-match')) < least);
      expect(onMatch(['--text'], 4.5)).toEqual([]);
      expect(onMatch(['--wf-request', '--text-muted', '--wf-template', '--wf-navigation', '--accent'], 3)).toEqual([]);
      const [r, g, b] = color('--text-faint');
      expect(contrast(over([r, g, b, arrowShare], color('--bg')), color('--bg'))).toBeGreaterThanOrEqual(3);
    });
  }

  it('gives every waterfall colour its own dark value', () => {
    const dark = block(':root.dark');
    for (const type of WATERFALL) expect([type, !!dark[`--wf-${type}`] && dark[`--wf-${type}`] !== light[`--wf-${type}`]]).toEqual([type, true]);
  });

  it('provides the screen reader utility', () => {
    expect(css).toMatch(/\.sr-only\s*\{/);
  });
});
