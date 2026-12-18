import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { SHORTCUTS, isClearShortcut, isFindShortcut } from '@/shared/shortcuts';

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

  it('lists Ctrl+K for the command palette right after the tab keys', () => {
    expect(SHORTCUTS[1]).toEqual({ keys: 'Ctrl+K / Cmd+K', where: 'Panel', action: 'Run a command: go to a tab, run a panel action or select a component' });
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

describe('isFindShortcut', () => {
  const seen = (init: KeyboardEventInit, target: Element = document.body) => {
    let result: boolean | null = null;
    const listen = (event: Event) => { result = isFindShortcut(event as KeyboardEvent); };
    target.addEventListener('keydown', listen);
    target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init }));
    target.removeEventListener('keydown', listen);
    return result;
  };

  it('Find keys: Ctrl+F, Cmd+F, / and Shift+7 giving /, never / inside an input or with Ctrl', () => {
    const row = document.createElement('div');
    row.tabIndex = 0;
    const input = document.createElement('input');
    document.body.append(row, input);
    expect(seen({ key: 'f', ctrlKey: true })).toBe(true);
    expect(seen({ key: 'F', metaKey: true })).toBe(true);
    expect(seen({ key: '/' }, row)).toBe(true);
    expect(seen({ key: '/', code: 'Digit7', shiftKey: true }, row)).toBe(true);
    expect(seen({ key: '/' }, input)).toBe(false);
    expect(seen({ key: '/', ctrlKey: true }, row)).toBe(false);
    expect(seen({ key: '/', altKey: true }, row)).toBe(false);
    expect(seen({ key: 'f', ctrlKey: true, shiftKey: true })).toBe(false);
    expect(seen({ key: 'f', ctrlKey: true, altKey: true })).toBe(false);
    expect(seen({ key: 'f' })).toBe(false);
    row.remove();
    input.remove();
  });
});
