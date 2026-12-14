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
