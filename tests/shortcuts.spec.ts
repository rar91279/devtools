import { describe, it, expect } from 'bun:test';
import { readFileSync } from 'node:fs';
import { Glob } from 'bun';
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
    expect(SHORTCUTS[1]).toEqual({ keys: 'Ctrl+K / Cmd+K', where: 'Panel', action: 'Run a command: go to a tab, run a panel action, record, or select a component or service' });
  });

  it('lists ? for the shortcuts list and Alt+Shift+O for the editor', () => {
    expect(SHORTCUTS.some((s) => s.keys.startsWith('? ') && s.action.startsWith('Show the keyboard shortcuts'))).toBe(true);
    expect(SHORTCUTS.some((s) => s.keys === 'Alt+Shift+O' && s.action.startsWith('Open in editor'))).toBe(true);
  });
});

describe('the table and the templates', () => {
  const files = (dir: string) => [...new Glob('**/*.html').scanSync(dir)].map((file) => ({ name: `${dir}/${file}`, html: readFileSync(`${dir}/${file}`, 'utf8') }));
  const tabs = files('src/panel/tabs');
  const where = (action: string) => SHORTCUTS.filter((s) => s.action.startsWith(action)).map((s) => s.where).join(', ');
  // The tab a template belongs to, as the table writes it
  const tabOf = (name: string) => {
    const word = name.split('/').pop()!.split('-')[0];
    return word === 'i18n' ? word : word[0].toUpperCase() + word.slice(1);
  };
  const tabsWith = (part: string) => [...new Set(tabs.filter(({ html }) => html.includes(part)).map(({ name }) => tabOf(name)))].sort();
  const named = (text: string) => text.split(', ').map((place) => place.split(' ')[0]).sort();

  it('names every tab whose button has the key', () => {
    expect(named(where('Start or stop recording'))).toEqual(tabsWith('aria-keyshortcuts="Control+E"'));
    expect(named(where('Reload the page and record'))).toEqual(tabsWith('aria-keyshortcuts="Control+Shift+E"'));
    expect(named(where('Clear the recording'))).toEqual(tabsWith('aria-keyshortcuts="Control+L"'));
    expect(named(where('Dispatch the action'))).toEqual(tabsWith('aria-keyshortcuts="Control+Enter Meta+Enter"'));
  });

  it('names every tab with a search row, the graph, the Elements pane and the inspector for the Find key', () => {
    expect(named(where('Focus the search or filter')).sort()).toEqual([...tabsWith('<search-row'), 'reactivity', 'Elements', 'inspector'].sort());
  });

  it('has one line for Alt+Enter on any list row, and one for the Store, where a double-click does nothing', () => {
    expect(SHORTCUTS.filter((s) => s.keys === 'Alt+Enter')).toEqual([
      { keys: 'Alt+Enter', where: 'Any list row', action: 'Same as a double-click' },
      { keys: 'Alt+Enter', where: 'Store log', action: 'Jump to the state of the row' },
    ]);
  });

  it('every tab whose rows have a double-click says in their tooltip where it leads', () => {
    const opening = tabs.filter(({ html }) => /on-open\.bind|dblclick\.trigger/.test(html));
    expect(opening.length).toBeGreaterThan(3);
    const silent = opening.filter(({ name }) => !/\bopens\b|opensWith\(/.test(readFileSync(name.replace('.html', '.ts'), 'utf8')));
    expect(silent.map(({ name }) => name)).toEqual([]);
  });

  it('offers Log to console as the first entry of a menu, and as a button only for the result of Evaluate', () => {
    const buttons: string[] = [];
    const late: string[] = [];
    for (const { name, html } of [...files('src/panel'), ...files('src/sidebar'), ...files('src/sources')]) {
      for (const match of html.matchAll(/<button\b((?:[^>"]|"[^"]*")*)>Log to console<\/button>/g)) {
        if (!match[1].includes('role="menuitem"')) buttons.push(`${name.replaceAll('\\', '/')}: ${/click\.trigger="([^"]*)"/.exec(match[1])?.[1]}`);
        else if (!/<(?:more-menu|div)\b[^>]*>$/.test(html.slice(0, match.index).trimEnd().replace(/"[^"]*"/g, ''))) late.push(name);
      }
    }
    expect(buttons).toEqual(['src/sidebar/components/inspector-view.html: logExpression()']);
    expect(late).toEqual([]);
  });

  it('every button with visible words has them in its name', () => {
    const words = (html: string) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<(?:"[^"]*"|[^>"])*>/g, ' ').replace(/[^\p{L}\p{N}${}().\s]/gu, '').replace(/\s+/g, ' ').trim();
    const missing: string[] = [];
    for (const { name, html } of [...files('src/panel'), ...files('src/sidebar'), ...files('src/sources')]) {
      for (const [, attributes, content] of html.matchAll(/<button\b((?:[^>"]|"[^"]*")*)>([\s\S]*?)<\/button>/g)) {
        const label = /aria-label="([^"]*)"/.exec(attributes)?.[1];
        const text = words(content);
        if (label && /\p{L}/u.test(text) && !text.startsWith('${') && !words(label).toLowerCase().includes(text.toLowerCase())) missing.push(`${name}: ${text} / ${label}`);
      }
    }
    expect(missing).toEqual([]);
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
