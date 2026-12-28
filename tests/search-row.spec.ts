import { readFileSync } from 'node:fs';
import { describe, it, expect, mock, afterEach } from 'bun:test';
import { createFixture, setPlatform } from '@aurelia/testing';
import { BrowserPlatform } from '@aurelia/platform-browser';
import { tasksSettled } from '@aurelia/runtime';
import { SearchRow } from '@/sidebar/components/search-row';
import { controlNames, defineElement } from './helpers';

setPlatform(new BrowserPlatform(window as any));

class Owner {
  text = '';
  count = '2 matches';
  field: HTMLInputElement | null = null;
  regex = false;
  on = true;
  steps: number[] = [];
  keys: string[] = [];
  lists: boolean[] = [];
  inputs = 0;
  answer: (() => void) | null = null;
  pending = { flush: () => new Promise<void>((resolve) => (this.answer = resolve)) };
  step = (direction: 1 | -1) => void this.steps.push(direction);
  toggle = () => (this.regex = !this.regex);
}

let stop: (() => unknown) | null = null;
afterEach(async () => {
  await stop?.();
  stop = null;
  mock.restore();
});

async function render(attributes: string, slot = '') {
  const element = await defineElement('search-row', SearchRow, 'src/sidebar/components/search-row.html');
  const fixture = createFixture(`<search-row placeholder="Find thing" value.two-way="text" count.bind="count" field.from-view="field" ${attributes}>${slot}</search-row>`, Owner, [element]);
  await fixture.startPromise;
  stop = () => fixture.stop(true);
  const root = fixture.appHost;
  const input = root.querySelector('input')!;
  return {
    root,
    input,
    owner: fixture.component,
    type: async (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await tasksSettled();
    },
    click: async (name: string) => {
      root.querySelector<HTMLElement>(`[aria-label="${name}"]`)!.click();
      await tasksSettled();
    },
  };
}

describe('search-row', () => {
  it('shows only the field while it is empty, and count, steps and clear with text', async () => {
    const { root, type, owner } = await render('step.bind="step"');
    expect(controlNames(root, 'search-row')).toEqual(['Find thing']);
    expect(root.querySelector('.search-count')).toBeNull();
    await type('user');
    expect(owner.text).toBe('user');
    expect(controlNames(root, 'search-row')).toEqual(['Find thing', 'Previous match', 'Next match', 'Clear text']);
    expect(root.querySelector('.search-count')!.textContent).toBe('2 matches');
    owner.count = '1 of 2';
    await tasksSettled();
    expect(root.querySelector('.search-count')!.textContent).toBe('1 of 2');
  });

  it('describes the field with its count under an id of its own', async () => {
    const { root, input, type } = await render('');
    await type('a');
    expect(root.querySelector('.search-count')!.id).toBe(input.getAttribute('aria-describedby')!);
    expect(input.getAttribute('aria-label')).toBe('Find thing');
    expect([input.title, input.getAttribute('aria-controls'), input.getAttribute('aria-keyshortcuts')]).toEqual(['', null, null]);
  });

  it('steps with the buttons and has none without step', async () => {
    const { type, click, owner } = await render('step.bind="step" step-disabled.bind="false"');
    await type('a');
    await click('Next match');
    await click('Previous match');
    expect(owner.steps).toEqual([1, -1]);
    await stop!();
    const plain = await render('');
    await plain.type('a');
    expect(controlNames(plain.root, 'search-row')).toEqual(['Find thing', 'Clear text']);
  });

  it('clears like typing does: the owner hears an input event and the field keeps the focus', async () => {
    const { input, type, click, owner } = await render('input.trigger="inputs = inputs + 1"');
    await type('a');
    await click('Clear text');
    expect([owner.text, input.value, owner.inputs]).toEqual(['', '', 2]);
    expect(document.activeElement === input).toBe(true);
  });

  it('hands the field and its keys to the owner, not the keys of its buttons', async () => {
    const { root, input, type, owner } = await render('on-key.bind="(event) => keys.push(event.key)" step.bind="step"');
    expect(owner.field === input).toBe(true);
    await type('a');
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    root.querySelector('[aria-label="Next match"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(owner.keys).toEqual(['Escape']);
  });

  const press = (target: EventTarget, key: string, init: KeyboardEventInit = {}) => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };

  it.each([
    ['Escape', {}, 'a', [], ''],
    ['Escape', {}, '', [false], ''],
    ['ArrowDown', {}, 'a', [false], 'a'],
    ['Enter', {}, 'a', [true], 'a'],
    ['Enter', { shiftKey: true }, 'a', [true], 'a'],
  ] as const)('%s %p with the text "%s" moves the focus into the list: %p, and keeps the key from DevTools', async (key, init, text, moves, left) => {
    const { root, input, type, owner } = await render('focus-list.bind="(first) => lists.push(first)"');
    const passed: string[] = [];
    root.addEventListener('keydown', (event) => passed.push((event as KeyboardEvent).key));
    if (text) await type(text);
    const event = press(input, key, init);
    await tasksSettled();
    expect([owner.lists, owner.text, event.defaultPrevented, passed]).toEqual([[...moves], left, true, []]);
  });

  it('Enter and Shift+Enter step where the owner has steps, Alt+Enter and other keys pass', async () => {
    const { input, type, owner } = await render('step.bind="step" focus-list.bind="(first) => lists.push(first)"');
    await type('a');
    press(input, 'Enter');
    press(input, 'Enter', { shiftKey: true });
    expect([press(input, 'Enter', { altKey: true }).defaultPrevented, press(input, 'b').defaultPrevented]).toEqual([false, false]);
    expect([owner.steps, owner.lists]).toEqual([[1, -1], []]);
  });

  it('waits for the list of the typed text, and drops the key when the user types on meanwhile', async () => {
    const { input, type, click, owner } = await render('typing.bind="pending" step.bind="step"');
    const answered = async () => {
      owner.answer!();
      await Promise.resolve();
      await tasksSettled();
    };
    await type('a');
    press(input, 'Enter');
    expect(owner.steps).toEqual([]);
    await answered();
    expect(owner.steps).toEqual([1]);
    await click('Previous match');
    await answered();
    expect(owner.steps).toEqual([1, -1]);
    press(input, 'Enter');
    await type('ab');
    await answered();
    expect(owner.steps).toEqual([1, -1]);
  });

  it('leaves a key alone that the owner has used', async () => {
    const { input, type, owner } = await render('on-key.bind="(event) => event.preventDefault()" step.bind="step"');
    await type('a');
    press(input, 'Escape');
    press(input, 'Enter');
    expect([owner.text, owner.steps]).toEqual(['a', []]);
  });

  it('Ctrl+F, Cmd+F and / go to the search of the area with the focus, else to the visible tab, and never to a hidden one', async () => {
    const element = await defineElement('search-row', SearchRow, 'src/sidebar/components/search-row.html');
    const fixture = createFixture(`
      <button id="outside"></button>
      <div data-find="tab" hidden.bind="on"><search-row label="other"></search-row></div>
      <div data-find="tab" hidden.bind="!on"><button id="list"></button><search-row label="tab"></search-row>
        <div data-find><button id="detail"></button><search-row label="detail"></search-row></div></div>`, Owner, [element]);
    await fixture.startPromise;
    document.body.append(fixture.appHost);
    stop = async () => {
      await fixture.stop(true);
      fixture.appHost.remove();
    };
    const passed: string[] = [];
    const forwarder = (event: KeyboardEvent) => passed.push(event.key);
    document.addEventListener('keydown', forwarder);
    const from = (id: string, key: string, init: KeyboardEventInit = {}) => {
      const start = fixture.appHost.querySelector<HTMLElement>(`#${id}`)!;
      start.focus();
      press(start, key, init);
      return document.activeElement!.getAttribute('aria-label') ?? document.activeElement!.id;
    };
    try {
      expect([from('outside', 'f', { ctrlKey: true }), from('list', 'f', { metaKey: true }), from('list', '/'), from('detail', 'f', { ctrlKey: true }), from('detail', '/')]).toEqual(['tab', 'tab', 'tab', 'detail', 'detail']);
      expect(from('list', 'g', { ctrlKey: true })).toBe('list');
      expect(passed).toEqual(['g']);
      fixture.component.on = false;
      await tasksSettled();
      expect(from('outside', 'f', { ctrlKey: true })).toBe('other');
    } finally {
      document.removeEventListener('keydown', forwarder);
    }
  });

  it('Ctrl+F on a details pane itself goes to the search inside that pane', async () => {
    const element = await defineElement('search-row', SearchRow, 'src/sidebar/components/search-row.html');
    const fixture = createFixture(`<div data-find="tab"><search-row label="tab"></search-row>
      <div id="pane" tabindex="-1" data-find="pane"><div data-find><search-row label="detail"></search-row></div></div></div>`, Owner, [element]);
    await fixture.startPromise;
    document.body.append(fixture.appHost);
    stop = async () => {
      await fixture.stop(true);
      fixture.appHost.remove();
    };
    fixture.appHost.querySelector<HTMLElement>('#pane')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement!.getAttribute('aria-label')).toBe('detail');
  });

  it('in a dialog goes to the search of the dialog, also when nothing has the focus', async () => {
    const element = await defineElement('search-row', SearchRow, 'src/sidebar/components/search-row.html');
    const fixture = createFixture('<div data-find="tab"><search-row placeholder="tab"></search-row></div><dialog data-find><search-row placeholder="dialog"></search-row></dialog>', class {}, [element]);
    await fixture.startPromise;
    stop = () => fixture.stop(true);
    fixture.appHost.querySelector('dialog')!.showModal();
    (document.activeElement as HTMLElement | null)?.blur();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }));
    expect(document.activeElement!.getAttribute('placeholder')).toBe('dialog');
  });

  it('leaves Ctrl+F to Chrome where only a detail pane has a search and the focus is outside', async () => {
    const { root, input } = await render('');
    expect([press(root, 'f', { ctrlKey: true }).defaultPrevented, document.activeElement === input]).toEqual([false, false]);
  });

  it('counts in a narrow row with a number', async () => {
    const { root, type, owner } = await render('');
    await type('a');
    const shown = async (count: string) => {
      owner.count = count;
      await tasksSettled();
      const element = root.querySelector('.search-count')!;
      return [element.getAttribute('data-short'), element.getAttribute('title'), element.textContent];
    };
    expect([await shown('No matches'), await shown('1 match'), await shown('2 of 14')]).toEqual([['0', 'No matches', 'No matches'], ['1', '1 match', '1 match'], ['2 of 14', '2 of 14', '2 of 14']]);
  });

  it('No hole: no control of the row is hidden by visibility or opacity', () => {
    const css = readFileSync('src/sidebar/styles/search.css', 'utf8') + readFileSync('src/sidebar/styles/component-tree.css', 'utf8');
    expect(css.match(/\.(search-actions|tree-expand|clear-counts|components-only|switch-word)[^{}]*\{[^}]*(visibility|opacity)[^}]*\}/g)).toBeNull();
  });

  it('offers the regex switch only where the owner has one, and marks an invalid pattern', async () => {
    const { root, input, click, owner } = await render('regex.bind="regex" toggle-regex.bind="toggle" invalid.bind="regex"');
    const button = root.querySelector('.filter-regex')!;
    expect([button.getAttribute('aria-pressed'), input.getAttribute('aria-invalid')]).toEqual(['false', 'false']);
    await click('Use regular expression');
    expect([owner.regex, button.getAttribute('aria-pressed'), input.getAttribute('aria-invalid')]).toEqual([true, 'true', 'true']);
  });

  it('keeps the owner\'s own buttons at the end of the row', async () => {
    const { root, type } = await render('', '<button au-slot type="button" class="icon-btn" aria-label="Only mine" aria-pressed="${on}"></button>');
    await type('a');
    expect(controlNames(root, 'search-row')).toEqual(['Find thing', 'Clear text', 'Only mine']);
    expect(root.querySelector('.search-actions > [aria-label="Only mine"]')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('Never hides a switch: a narrow row with text hides only the plain buttons', async () => {
    const css = readFileSync('src/sidebar/styles/search.css', 'utf8');
    const hidden = /@container search-row \(max-width: 319\.98px\) \{\s*([^{]+)\{ display: none; \}/.exec(css)![1].trim();
    const { root, type } = await render('', `<template au-slot>
      <button type="button" class="icon-btn" id="funnel-on" aria-pressed="true"></button>
      <button type="button" class="icon-btn" id="funnel-off" aria-pressed="false"></button>
      <button type="button" class="icon-btn" id="expand"></button>
      <button type="button" class="layer-chip pending-only" id="activating-on" aria-pressed="true"><span class="switch-word" id="word">Still activating</span> (2)</button>
      <button type="button" class="layer-chip pending-only" id="activating-off" aria-pressed="false"></button>
      <button type="button" class="layer-chip" id="chip" aria-pressed="true"></button></template>`);
    const hiddenIds = () => [...root.querySelectorAll('.search-actions [id]')].filter((el) => el.matches(hidden)).map((el) => el.id);
    await type('a');
    expect(hiddenIds()).toEqual(['expand']);
  });

  it('A switch loses its words only at the measured limits, later with text and with Still activating', () => {
    const css = readFileSync('src/sidebar/styles/search.css', 'utf8');
    const limits = [...css.matchAll(/@container search-row \(max-width: ([\d.]+)px\) \{\s*([^{]+) \{ --switch: icon; \}/g)].map(([, width, selector]) => [width, selector]);
    expect(limits).toEqual([
      ['275.98', '.search-row:has(> .filter-regex) > .search-actions'],
      ['348.98', '.search-row > .search-actions:has(> .pending-only)'],
      ['380.98', '.search-row.has-text > .search-actions'],
      ['491.98', '.search-row.has-text > .search-actions:has(> .pending-only)'],
    ]);
    expect(css).toMatch(/@container style\(--switch: icon\) \{\s*\.switch-word \{ display: none; \}/);
    expect(css.match(/\.switch-word \{ display: none; \}/g)).toHaveLength(1);
  });
});
