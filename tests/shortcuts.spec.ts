import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { SHORTCUTS, isClearShortcut } from '@/shared/shortcuts';

const plain = (cell: string) =>
  cell
    .replace(/kbd:\[((?:\\\]|[^\]])*)\]/g, '$1')
    .replace(/\\\]/g, ']')
    .replace(/\{plus\}/g, '+')
    .trim();

function docRows(): string[] {
  const adoc = readFileSync('docs/antora/modules/ROOT/pages/shortcuts.adoc', 'utf8').replace(/\r\n/g, '\n');
  const table = adoc.split('|===')[1];
  return table
    .split('\n\n')
    .slice(1)
    .map((block) => block.trim().split('\n').map((line) => plain(line.replace(/^\|/, ''))).join(' | '))
    .filter(Boolean);
}

describe('SHORTCUTS', () => {
  it('lists exactly the rows of shortcuts.adoc, in the same order', () => {
    expect(SHORTCUTS.map((s) => `${s.keys} | ${s.where} | ${s.action}`)).toEqual(docRows());
  });

  it('has no duplicate keys within one area', () => {
    const seen = SHORTCUTS.map((s) => `${s.where}: ${s.keys}`);
    expect(new Set(seen).size).toBe(seen.length);
  });

  it('lists ? for the shortcuts list and Alt+Shift+O for the editor', () => {
    expect(SHORTCUTS.some((s) => s.keys.startsWith('? ') && s.action.startsWith('Show the keyboard shortcuts'))).toBe(true);
    expect(SHORTCUTS.some((s) => s.keys === 'Alt+Shift+O' && s.action.startsWith('Open in editor'))).toBe(true);
  });
});

describe('isClearShortcut', () => {
  const press = (init: KeyboardEventInit, target?: Element) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, ...init });
    if (target) target.dispatchEvent(event);
    return event;
  };

  it('is Ctrl+L or Cmd+L without Shift or Alt', () => {
    expect(isClearShortcut(press({ key: 'l', ctrlKey: true }))).toBe(true);
    expect(isClearShortcut(press({ key: 'L', metaKey: true }))).toBe(true);
    expect(isClearShortcut(press({ key: 'l', ctrlKey: true, shiftKey: true }))).toBe(false);
    expect(isClearShortcut(press({ key: 'l', ctrlKey: true, altKey: true }))).toBe(false);
    expect(isClearShortcut(press({ key: 'k', ctrlKey: true }))).toBe(false);
    expect(isClearShortcut(press({ key: 'l' }))).toBe(false);
  });

  it('leaves Ctrl+L to text fields', () => {
    const input = document.createElement('input');
    document.body.append(input);
    let seen: boolean | null = null;
    input.addEventListener('keydown', (event) => { seen = isClearShortcut(event); });
    press({ key: 'l', ctrlKey: true }, input);
    expect(seen).toBe(false);
    input.remove();
  });
});
