import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { StackTrace } from '@/sidebar/components/stack-trace';
import { defineElement } from './helpers';

const StackTraceElement = await defineElement('stack-trace', StackTrace, 'src/sidebar/components/stack-trace.html');

const STACK = [
  'Error: boom',
  '    at Widget.binding (http://localhost:4173/src/widget.ts?t=1:12:11)',
  '    at run (chrome-extension://abc/build/hook.js:1:500)',
  '    at http://localhost:4173/build/hook.js:2:2',
  '    at Array.map (<anonymous>)',
].join('\n');

async function render(stack: string) {
  const open = mock();
  const openInEditor = mock();
  const App = class {
    stack = stack;
    open = open;
    openInEditor = openInEditor;
  };
  const fixture = createFixture('<stack-trace stack.bind="stack" open.bind="open" open-in-editor.bind="openInEditor"></stack-trace>', App, [StackTraceElement, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  return Object.assign(fixture, { open, openInEditor });
}

const items = (host: Element) => [...host.querySelectorAll('ol.stack-trace > li')].map((li) => li.textContent!.replace(/\s+/g, ' ').trim());

describe('stack-trace', () => {
  it('lists frames with a link per URL and leaves out extension frames', async () => {
    const { appHost, tearDown } = await render(STACK);
    expect(appHost.querySelector('ol')!.getAttribute('aria-label')).toBe('Stack trace');
    expect(items(appHost)).toEqual(['Widget.binding widget.ts:12', 'Array.map']);
    const [link, editor] = appHost.querySelectorAll('ol button');
    expect(link.getAttribute('aria-label')).toBe('Open widget.ts line 12 in Sources');
    expect(link.getAttribute('title')).toBe('Open in Sources');
    expect([editor.className, editor.querySelector('.action-label')]).toEqual(['icon-btn nav-action nav-editor compact', null]);
    expect(editor.getAttribute('aria-label')).toBe('Open widget.ts line 12 in editor');
    expect(appHost.querySelectorAll('ol button')).toHaveLength(2);
    await tearDown();
  });

  it('opens the editor from the Editor button without Sources', async () => {
    const { appHost, open, openInEditor, tearDown } = await render(STACK);
    appHost.querySelector<HTMLButtonElement>('ol button[aria-label$="in editor"]')!.click();
    expect(openInEditor.mock.calls).toEqual([[{ url: 'http://localhost:4173/src/widget.ts?t=1', line: 12, column: 11 }]]);
    expect(open).not.toHaveBeenCalled();
    await tearDown();
  });

  it('opens in Sources on click and keeps Shift+click and Shift+Enter for the editor', async () => {
    const { appHost, open, openInEditor, tearDown } = await render(STACK);
    const link = appHost.querySelector<HTMLButtonElement>('ol button')!;
    const site = { url: 'http://localhost:4173/src/widget.ts?t=1', line: 12, column: 11 };
    link.click();
    expect(open).toHaveBeenCalledWith(site);
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    expect(openInEditor).toHaveBeenCalledWith(site);
    const enter = new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, bubbles: true, cancelable: true });
    link.dispatchEvent(enter);
    expect(openInEditor).toHaveBeenCalledTimes(2);
    expect(enter.defaultPrevented).toBe(true);
    expect(open).toHaveBeenCalledTimes(1);
    const plainEnter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    link.dispatchEvent(plainEnter);
    expect(plainEnter.defaultPrevented).toBe(false);
    await tearDown();
  });

  it('shows at most 50 frames and counts the rest', async () => {
    const stack = ['Error', ...Array.from({ length: 53 }, (_, i) => `    at f${i} (http://x/a.js:${i + 1}:1)`)].join('\n');
    const { appHost, tearDown } = await render(stack);
    const list = items(appHost);
    expect(list).toHaveLength(51);
    expect(list[50]).toBe('… 3 more frames');
    await tearDown();
  });

  it('follows a new stack', async () => {
    const { appHost, component, tearDown } = await render(STACK);
    (component as unknown as { stack: string }).stack = 'Error\n    at g (http://x/b.js:4:1)';
    await tasksSettled();
    expect(items(appHost)).toEqual(['g b.js:4']);
    await tearDown();
  });
});
