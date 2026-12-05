import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { SHORTCUTS } from '@/shared/shortcuts';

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
    expect(SHORTCUTS.some((s) => s.keys.startsWith('? ') && s.action.startsWith('Show keyboard shortcuts'))).toBe(true);
    expect(SHORTCUTS.some((s) => s.keys === 'Alt+Shift+O' && s.action.startsWith('Open in editor'))).toBe(true);
  });
});
