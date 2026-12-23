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

const EXCEPTIONS = ['section-header', 'definition-row', 'scope-toggle', 'flow-head', 'binding-head', 'controller-head', 'leak-kept-toggle', 'disclosure', 'more-item', 'tab', 'tab-more-btn', 'layer-chip', 'filter-regex', 'search-clear', 'store-pin-unpin', 'exclude-chip-remove', 'link-btn', 'crumb', 'history-item', 'router-path', 'computed-read', 'stack-fold-btn', 'app-switcher-btn', 'segment-btn', 'graph-zoom'];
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
