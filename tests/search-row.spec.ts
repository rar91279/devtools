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
  inputs = 0;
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

  it('hides the owner\'s buttons in a narrow row with text, except the switches that reduce the list and are on', async () => {
    const css = readFileSync('src/sidebar/styles/search.css', 'utf8');
    const hidden = /@container search-row \(max-width: 319\.98px\) \{\s*([^{]+)\{ display: none; \}/.exec(css)![1].trim();
    const { root, type } = await render('', `<template au-slot>
      <button type="button" class="icon-btn" id="funnel-on" aria-pressed="true"></button>
      <button type="button" class="icon-btn" id="funnel-off" aria-pressed="false"></button>
      <button type="button" class="icon-btn" id="expand"></button>
      <button type="button" class="layer-chip pending-only" id="activating-on" aria-pressed="true"><span class="pending-word" id="word">Still activating</span> (2)</button>
      <button type="button" class="layer-chip pending-only" id="activating-off" aria-pressed="false"></button>
      <button type="button" class="layer-chip" id="chip" aria-pressed="true"></button></template>`);
    const hiddenIds = () => [...root.querySelectorAll('.search-actions [id]')].filter((el) => el.matches(hidden)).map((el) => el.id);
    await type('a');
    expect(hiddenIds()).toEqual(['funnel-off', 'expand', 'word', 'activating-off', 'chip']);
  });
});
