import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import './setup';
import { pressKeyButton } from '@/sidebar/button-keys';

const pressed: string[] = [];
let root: HTMLElement;

function press(init: KeyboardEventInit, target: Element = document.body): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.addEventListener('keydown', (e) => pressKeyButton(e as KeyboardEvent), { once: true });
  target.dispatchEvent(event);
  return event;
}

function show(html: string): void {
  root.innerHTML = html;
  root.querySelectorAll('button').forEach((button) => button.addEventListener('click', () => pressed.push(button.id)));
}

beforeEach(() => {
  pressed.length = 0;
  root = document.createElement('div');
  document.body.append(root);
});
afterEach(() => root.remove());

describe('pressKeyButton', () => {
  it('presses the button that names the key, by the place of the key for Alt and by the letter for Ctrl', () => {
    show(['Alt+O', 'Alt+Shift+O', 'Alt+C', 'Alt+E', 'Alt+L', 'Control+L', 'Control+E', 'Control+Shift+E'].map((key) => `<button id="${key}" aria-keyshortcuts="${key}"></button>`).join(''));
    const events = [
      press({ code: 'KeyO', key: 'ø', altKey: true }),
      press({ code: 'KeyO', key: 'Ø', altKey: true, shiftKey: true }),
      press({ code: 'KeyC', key: 'ç', altKey: true }),
      press({ code: 'KeyE', key: 'Dead', altKey: true }),
      press({ code: 'KeyL', key: '@', altKey: true }),
      press({ code: 'KeyL', key: 'l', ctrlKey: true }),
      press({ code: 'KeyE', key: 'e', metaKey: true }),
      press({ code: 'KeyE', key: 'E', ctrlKey: true, shiftKey: true }),
    ];
    expect(pressed).toEqual(['Alt+O', 'Alt+Shift+O', 'Alt+C', 'Alt+E', 'Alt+L', 'Control+L', 'Control+E', 'Control+Shift+E']);
    expect(events.map((event) => event.defaultPrevented)).toEqual(Array(8).fill(true));
  });

  it('ignores AltGr, which sends Ctrl+Alt, and keys that no shown button names', () => {
    show('<button id="c" aria-keyshortcuts="Alt+C"></button><button id="e" aria-keyshortcuts="Control+E"></button><input id="typed" aria-keyshortcuts="Alt+E"><p aria-keyshortcuts="Alt+L"></p>');
    const events = [
      press({ code: 'KeyC', key: 'c', altKey: true, ctrlKey: true }),
      press({ code: 'KeyC', key: 'C', altKey: true, shiftKey: true }),
      press({ code: 'KeyE', key: '€', altKey: true, ctrlKey: true }),
      press({ code: 'KeyO', key: 'O', altKey: true, shiftKey: true }),
      press({ code: 'KeyE', key: 'e', altKey: true }),
      press({ code: 'KeyL', key: 'l', altKey: true }),
      press({ code: 'KeyC', key: 'c' }),
    ];
    expect(pressed).toEqual([]);
    expect(events.some((event) => event.defaultPrevented)).toBe(false);
  });

  it('leaves the Alt keys and Ctrl+L to a text field, not Ctrl+E, and not to a checkbox', () => {
    show('<button id="c" aria-keyshortcuts="Alt+C"></button><button id="l" aria-keyshortcuts="Control+L"></button><button id="e" aria-keyshortcuts="Control+E"></button><input class="text"><input class="box" type="checkbox">');
    const text = root.querySelector('.text')!;
    expect([press({ code: 'KeyC', key: 'ç', altKey: true }, text), press({ key: 'l', ctrlKey: true }, text)].map((event) => event.defaultPrevented)).toEqual([false, false]);
    press({ key: 'e', ctrlKey: true }, text);
    expect(pressed).toEqual(['e']);
    press({ key: 'l', ctrlKey: true }, root.querySelector('.box')!);
    expect(pressed).toEqual(['e', 'l']);
  });

  it('skips covered buttons and takes the first of two', () => {
    show('<div hidden><button id="tab" aria-keyshortcuts="Alt+O"></button></div><div style="display: none"><button id="closed" aria-keyshortcuts="Alt+O"></button></div><button id="first" aria-keyshortcuts="Alt+O"></button><button id="second" aria-keyshortcuts="Alt+O"></button>');
    press({ code: 'KeyO', key: 'o', altKey: true });
    expect(pressed).toEqual(['first']);
  });

  it('keeps the key of a disabled button from Chrome and does nothing', () => {
    show('<button id="off" aria-keyshortcuts="Alt+E" aria-disabled="true"></button><button id="clear" aria-keyshortcuts="Control+L" disabled></button>');
    expect([press({ code: 'KeyE', key: 'e', altKey: true }), press({ key: 'l', ctrlKey: true })].map((event) => event.defaultPrevented)).toEqual([true, true]);
    expect(pressed).toEqual([]);
  });

  it('stays inside an open dialog', () => {
    show('<button id="behind" aria-keyshortcuts="Alt+C"></button><button id="under" aria-keyshortcuts="Alt+O"></button><dialog open><button id="graph" aria-keyshortcuts="Alt+C"></button></dialog>');
    press({ code: 'KeyC', key: 'c', altKey: true });
    expect(press({ code: 'KeyO', key: 'o', altKey: true }).defaultPrevented).toBe(false);
    expect(pressed).toEqual(['graph']);
  });

  it('leaves Alt+L to a focused value', () => {
    show('<button id="log" aria-keyshortcuts="Alt+L"></button><div class="property-row" tabindex="0"></div>');
    const row = root.querySelector<HTMLElement>('.property-row')!;
    row.focus();
    expect(press({ code: 'KeyL', key: 'l', altKey: true }, row).defaultPrevented).toBe(false);
    row.blur();
    press({ code: 'KeyL', key: 'l', altKey: true });
    expect(pressed).toEqual(['log']);
  });
});
