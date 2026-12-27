import { describe, it, expect } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const SRC = resolve(__dirname, '../src');
const OWN = join('sidebar', 'components', 'nav-action.html');
const ACTION = /^(Elements|Sources|Editor|Open (.+ )?in (Sources|editor)|Reveal (.+ )?in Elements( panel)?)$/;
const ICONS = ['M6 2.5c-1.5', 'M10.5 2.5l3 3L6 13', 'M5 3L2.5 8 5 13'];

const templates = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? templates(join(dir, entry.name)) : entry.name.endsWith('.html') ? [join(dir, entry.name)] : []);

const attr = (tag: string, name: string) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1] ?? '';

function offenders(file: string): string[] {
  const html = readFileSync(file, 'utf8');
  return [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].flatMap(([, tag, body]) => {
    if (attr(tag, 'role') === 'menuitem' || /\blink-btn\b/.test(attr(tag, 'class'))) return [];
    const text = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const named = ACTION.test(text) || ACTION.test(attr(tag, 'aria-label'));
    const icon = ICONS.some((path) => body.includes(path));
    const fileChoice = /^\$\{[^}]+\}$/.test(text);
    return (named && !fileChoice) || icon ? [`${relative(SRC, file)}: ${attr(tag, 'aria-label') || text}`] : [];
  });
}

describe('nav-action usage', () => {
  it('offers Reveal in Elements, Open in Sources and Open in editor only through nav-action outside menus', () => {
    const found = templates(SRC).filter((file) => relative(SRC, file) !== OWN).flatMap(offenders);
    expect(found).toEqual([]);
  });
});

const TAG = /<(\/?)([\w-]+)((?:[^>"]|"[^"]*")*)>/g;
const VOID = new Set(['input', 'path', 'circle', 'line', 'br', 'hr', 'img', 'link', 'meta', 'let']);
// The frame itself is the link to Sources
const EDITOR_ALONE = [join('sidebar', 'components', 'stack-trace.html')];

/** Each Editor action must directly follow the Sources action of the same subject, and each Sources action must have one, in a group that holds the open actions */
function pairOffenders(file: string): string[] {
  const html = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const stack: string[] = [];
  const found: string[] = [];
  let sources: string | null = null;
  const where = (tag: string) => `${relative(SRC, file)}: ${attr(tag, 'subject.bind') || attr(tag, 'subject') || 'component'}`;
  const alone = () => {
    if (sources !== null) found.push(`${sources} (Sources without Editor)`);
    sources = null;
  };
  for (const [, close, name, tag] of html.matchAll(TAG)) {
    const kind = name === 'nav-action' && !close ? attr(tag, 'kind') : '';
    if (kind === 'editor') {
      if (sources !== where(tag)) found.push(`${where(tag)} (Editor not after its Sources)`);
      sources = null;
    } else if (!(name === 'nav-action' && close)) alone();
    if (kind === 'sources') sources = where(tag);
    if ((kind === 'sources' || kind === 'editor') && !/\b(open|header)-actions\b/.test(stack.at(-1) ?? '')) found.push(`${where(tag)} (outside open-actions)`);
    if (close) stack.pop();
    else if (!VOID.has(name) && !tag.endsWith('/')) stack.push(attr(tag, 'class'));
  }
  return found;
}

/** What stands beside a group must not be a panel action that comes after it */
const actionAfterGroup = (file: string): string[] =>
  [...readFileSync(file, 'utf8').matchAll(/class="open-actions">(?:(?!<\/span>)[\s\S])*<\/span>\s*(<button[^>]*>)/g)].map(([, tag]) => `${relative(SRC, file)}: ${tag}`);

describe('Sources and Editor order', () => {
  const files = templates(SRC).filter((file) => relative(SRC, file) !== OWN);

  it('puts Editor directly after the Sources action of the same subject, in open-actions', () => {
    expect(files.filter((file) => !EDITOR_ALONE.includes(relative(SRC, file))).flatMap(pairOffenders)).toEqual([]);
  });

  it('puts the pair after the actions that stay in the panel', () => {
    expect(files.flatMap(actionAfterGroup)).toEqual([]);
  });

  it('keeps the order in menus too', () => {
    const items = files.map((file) => [...readFileSync(file, 'utf8').matchAll(/role="menuitem"[^>]*>(Open in (?:Sources|editor))</g)].map(([, text]) => text)).filter((texts) => texts.length);
    expect(items).toEqual([['Open in Sources', 'Open in editor']]);
  });
});

/** The rows whose icons the shared styles show on hover or focus */
const ROWS = readFileSync(join(SRC, 'sidebar', 'styles', 'base.css'), 'utf8').match(/:is\(([^)]*)\):is\(:hover, :focus-within\) \.nav-action\.compact/)?.[1].split(/,\s*/) ?? [];

/** An action on a row must be an icon, and an icon must stand on a row that shows it */
function rowOffenders(file: string): string[] {
  const html = readFileSync(file, 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const stack: { name: string; tag: string }[] = [];
  const found: string[] = [];
  for (const [, close, name, tag] of html.matchAll(TAG)) {
    if (close) stack.pop();
    else if (name === 'nav-action') {
      const onRow = stack.some((el) => ROWS.includes(el.name) || attr(el.tag, 'au-slot') === 'actions' || attr(el.tag, 'class').split(' ').some((word) => ROWS.includes(`.${word}`)));
      if (onRow !== (attr(tag, 'compact.bind') === 'true')) found.push(`${relative(SRC, file)}: ${attr(tag, 'kind')} ${attr(tag, 'subject.bind') || attr(tag, 'subject')} (${onRow ? 'words on a row' : 'icon outside a row'})`);
    }
    if (!close && !VOID.has(name) && !tag.endsWith('/')) stack.push({ name, tag });
  }
  return found;
}

describe('Row actions show on hover or focus', () => {
  it('makes the actions of every row icons that keep their place and their Tab stop while hidden', () => {
    expect(ROWS).toContain('tr');
    expect(readFileSync(join(SRC, 'sidebar', 'styles', 'base.css'), 'utf8')).toMatch(/\n\.nav-action\.compact \{ opacity: 0; \}/);
    expect(templates(SRC).filter((file) => relative(SRC, file) !== OWN).flatMap(rowOffenders)).toEqual([]);
  });
});

describe('Select in Components', () => {
  it('has one title form in every tab', () => {
    const files = templates(SRC).filter((file) => /Select in Components(<\/span>\s*)?<\/button>/.test(readFileSync(file, 'utf8')));
    expect(files.length).toBeGreaterThanOrEqual(7);
    const literal = files.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/<button\b([^>]*)>Select in Components<\/button>/g)].map(([, tag]) => attr(tag, 'title')).filter(Boolean));
    for (const title of literal) expect(title).toMatch(/^Select \$\{[^}]+\} in Components \(Alt\+C\)$/);
  });
});

/** Not in details: it reveals a field no controller shows */
const NO_KEY = 'the first of these fields';
const KEYS: Record<string, string> = { sources: 'Alt+O', editor: 'Alt+Shift+O', elements: 'Alt+E' };

describe('One key per button', () => {
  const files = templates(SRC).filter((file) => relative(SRC, file) !== OWN);

  it('gives every Sources, Editor and Elements button with words its key, and no icon on a row', () => {
    const found = files.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/<nav-action\b((?:[^>"]|"[^"]*")*)>/g)]
      .filter(([, tag]) => attr(tag, 'subject') !== NO_KEY && attr(tag, 'shortcut') !== (attr(tag, 'compact.bind') === 'true' ? '' : KEYS[attr(tag, 'kind')]))
      .map(([, tag]) => `${relative(SRC, file)}:${tag}`));
    expect(found).toEqual([]);
  });

  it('gives every Select in Components button its key', () => {
    const found = files.flatMap((file) => [...readFileSync(file, 'utf8').matchAll(/<button\b((?:[^>"]|"[^"]*")*)>([\s\S]*?)<\/button>/g)].flatMap(([, tag, body]) => {
      const select = body.replace(/<[^>]+>/g, ' ').trim() === 'Select in Components';
      return select && attr(tag, 'aria-keyshortcuts') !== 'Alt+C' ? [`${relative(SRC, file)}:${tag}`] : [];
    }));
    expect(found).toEqual([]);
  });
});

const EXCEPTIONS = ['section-header', 'definition-row', 'scope-toggle', 'flow-head', 'binding-head', 'controller-head', 'leak-kept-toggle', 'disclosure', 'more-item', 'tab', 'tab-more-btn', 'layer-chip', 'filter-regex', 'search-clear', 'store-pin-unpin', 'exclude-chip-remove', 'link-btn', 'property-name', 'crumb', 'history-item', 'router-path', 'computed-read', 'stack-fold-btn', 'app-switcher-btn', 'segment-btn', 'graph-zoom', 'overview-tile', 'ranked-sort'];
const ICON_ONLY = ['icon-btn', 'tool-btn', 'row-action'];
const BASE = join(SRC, 'sidebar', 'styles', 'base.css');
const knownIcons = new Set([...readFileSync(BASE, 'utf8').matchAll(/\[data-icon="([\w-]+)"\]/g)].map(([, name]) => name));

const stylesheets = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? stylesheets(join(dir, entry.name)) : entry.name.endsWith('.css') ? [join(dir, entry.name)] : []);

function lookOffenders(file: string): string[] {
  const html = readFileSync(file, 'utf8');
  return [...html.matchAll(/<button\b((?:[^>"]|"[^"]*")*)>([\s\S]*?)<\/button>/g)].flatMap(([, tag, body]) => {
    const classes = attr(tag, 'class').split(/\s+/);
    const text = body.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const where = `${relative(SRC, file)}: ${attr(tag, 'aria-label') || text}`;
    if (classes.some((name) => EXCEPTIONS.includes(name))) return [];
    if (classes.some((name) => ICON_ONLY.includes(name))) return text && !text.startsWith('${') ? [`${where} (icon-only button with text)`] : [];
    if (!classes.includes('text-btn')) return [`${where} (no text-btn)`];
    if (/^[⊘↻⌖]/.test(text)) return [`${where} (glyph in label)`];
    if (body.includes("<svg")) return [`${where} (second icon)`];
    const bound = attr(tag, 'data-icon.bind');
    const names = bound ? [...bound.matchAll(/'([\w-]+)'/g)].map(([, name]) => name) : [attr(tag, 'data-icon')];
    const missing = names.filter((name) => !knownIcons.has(name));
    return !names.length || missing.length ? [`${where} (icon ${missing.join(', ') || 'missing'})`] : [];
  });
}

describe('action button look', () => {
  it('gives every button outside nav-action the text-btn look with a known icon, or an exception class', () => {
    const found = templates(SRC).filter((file) => relative(SRC, file) !== OWN).flatMap(lookOffenders);
    expect(found).toEqual([]);
  });

  it('styles the border and background of .text-btn only in the shared base styles', () => {
    const found = stylesheets(SRC).filter((file) => file !== BASE).flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/([^{}]+)\{([^}]*)\}/g)]
        .filter(([, selector, body]) => selector.includes('.text-btn') && (/\bbackground\b/.test(body) || /\bborder(-color)?\s*:\s*(?!0|none)/.test(body)))
        .map(([, selector]) => `${relative(SRC, file)}: ${selector.trim()}`));
    expect(found).toEqual([]);
  });

  it('knows every icon name of the design', () => {
    expect(knownIcons.size).toBeGreaterThanOrEqual(43);
  });
});
