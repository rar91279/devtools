import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import type { SourceSite } from '@/shared/types';
import type { Located } from '@/sidebar/source-locator';
import { StackTrace } from '@/sidebar/components/stack-trace';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { defineElement, nextTick, original, stubSites } from './helpers';

const StackTraceElement = await defineElement('stack-trace', StackTrace, 'src/sidebar/components/stack-trace.html');

const STACK = [
  'Error: boom',
  '    at Widget.binding (http://localhost:4173/src/widget.ts?t=1:12:11)',
  '    at run (chrome-extension://abc/build/hook.js:1:500)',
  '    at http://localhost:4173/build/hook.js:2:2',
  '    at Array.map (<anonymous>)',
].join('\n');

async function render(stack: string, noAppText = '', recordTimeline: (() => Promise<void>) | null = null, sites = stubSites()) {
  const open = mock();
  const openInEditor = mock();
  const App = class {
    stack = stack;
    open = open;
    openInEditor = openInEditor;
    noAppText = noAppText;
    recordTimeline = recordTimeline;
  };
  const fixture = createFixture('<section><button class="section-header">Origin</button><stack-trace stack.bind="stack" open.bind="open" open-in-editor.bind="openInEditor" no-app-text.bind="noAppText" record-timeline.bind="recordTimeline"></stack-trace></section>', App, [StackTraceElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, { sites })]);
  await fixture.startPromise;
  await settle();
  return Object.assign(fixture, { open, openInEditor });
}

async function settle() {
  await tasksSettled();
  await nextTick();
  await tasksSettled();
}

const items = (host: Element) => [...host.querySelectorAll('ol.stack-trace > li')].map((li) => li.textContent!.replace(/\s+/g, ' ').trim());

describe('stack-trace', () => {
  it('lists frames with a link per URL and leaves out extension frames', async () => {
    const { appHost, stop } = await render(STACK);
    expect(appHost.querySelector('ol')!.getAttribute('aria-label')).toBe('Stack trace');
    expect(items(appHost)).toEqual(['Widget.binding widget.ts:12', 'Array.map']);
    const [link, editor] = appHost.querySelectorAll('ol button');
    expect(link.getAttribute('aria-label')).toBe('Open widget.ts line 12 in Sources');
    expect(link.getAttribute('title')).toBe('Open in Sources');
    expect([editor.className, editor.querySelector('.action-label')]).toEqual(['icon-btn nav-action nav-editor compact', null]);
    expect(editor.getAttribute('aria-label')).toBe('Open widget.ts line 12 in editor');
    expect(appHost.querySelectorAll('ol button')).toHaveLength(2);
    await stop(true);
  });

  it('opens the editor from the Editor button without Sources', async () => {
    const { appHost, open, openInEditor, stop } = await render(STACK);
    appHost.querySelector<HTMLButtonElement>('ol button[aria-label$="in editor"]')!.click();
    expect(openInEditor.mock.calls).toEqual([[{ url: 'http://localhost:4173/src/widget.ts?t=1', line: 12, column: 11 }]]);
    expect(open).not.toHaveBeenCalled();
    await stop(true);
  });

  it('opens in Sources on click and keeps Shift+click and Shift+Enter for the editor', async () => {
    const { appHost, open, openInEditor, stop } = await render(STACK);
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
    await stop(true);
  });

  it('shows at most 50 frames and counts the rest', async () => {
    const stack = ['Error', ...Array.from({ length: 53 }, (_, i) => `    at f${i} (http://x/a.js:${i + 1}:1)`)].join('\n');
    const { appHost, stop } = await render(stack);
    const list = items(appHost);
    expect(list).toHaveLength(51);
    expect(list[50]).toBe('… 3 more frames');
    await stop(true);
  });

  it('folds a run of framework frames into one collapsed button that lists them', async () => {
    const vite = (i: number) => `    at f${i} (http://localhost:4173/node_modules/.vite/deps/aurelia.js?v=1:${i + 1}:1)`;
    const stack = ['Error', '    at app (http://localhost:4173/src/app.ts:3:1)', ...Array.from({ length: 7 }, (_, i) => vite(i)), '    at main (http://localhost:4173/src/main.ts:9:1)', vite(9)].join('\n');
    const { appHost, stop } = await render(stack);
    expect(items(appHost)).toEqual(['app app.ts:3', '7 framework frames', 'main main.ts:9', 'f9 aurelia.js:10']);
    const fold = appHost.querySelector<HTMLButtonElement>('ol.stack-trace button[aria-expanded]')!;
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    fold.click();
    await settle();
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    expect(items(appHost)).toHaveLength(11);
    expect(items(appHost)[2]).toBe('f0 aurelia.js:1');
    fold.click();
    await settle();
    expect(items(appHost)).toHaveLength(4);
    await stop(true);
  });

  it('says in words that no app frame is in the stack, with all frames behind it', async () => {
    const framework = '    at dispatch (http://localhost:4173/node_modules/.vite/deps/@aurelia_state.js:1:1)';
    const { appHost, component, stop } = await render(`Error\n${framework}\n    at Array.map (<anonymous>)\n${framework}`, 'framework code');
    expect(items(appHost)).toEqual(['framework code']);
    const fold = appHost.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
    fold.click();
    await settle();
    expect(items(appHost)).toEqual(['framework code', 'dispatch @aurelia_state.js:1', 'Array.map', 'dispatch @aurelia_state.js:1']);
    (component as unknown as { stack: string }).stack = `Error\n    at app (http://localhost:4173/src/app.ts:3:1)\n${framework}\n${framework}`;
    await settle();
    expect(items(appHost)).toEqual(['app app.ts:3', '2 framework frames']);
    await stop(true);
  });

  it('offers to record the Timeline only for a stack without an app frame, and hands the focus to the section header', async () => {
    const framework = '    at dispatch (http://localhost:4173/node_modules/.vite/deps/@aurelia_state.js:1:1)';
    const record = mock(async () => undefined);
    const { appHost, component, stop } = await render(`Error\n${framework}\n${framework}`, '', record);
    document.body.appendChild(appHost);
    expect(items(appHost)).toEqual(['2 framework frames', 'Record the Timeline and repeat to see the event.']);
    const link = appHost.querySelector<HTMLButtonElement>('.stack-record button.link-btn')!;
    expect(link.textContent).toBe('Record the Timeline');
    link.focus();
    link.click();
    await settle();
    expect(record).toHaveBeenCalledTimes(1);
    expect(document.activeElement?.className).toBe('section-header');
    (component as unknown as { stack: string }).stack = STACK;
    await settle();
    expect(appHost.querySelectorAll('.stack-record').length).toBe(0);
    await stop(true);
  });

  it('shows the file alone, then the line of the original, never the line of the generated file', async () => {
    let answer!: (located: Located) => void;
    const { appHost, stop } = await render('Error\n    at increment (http://x/src/counter.ts:73:5)', '', null, stubSites(() => new Promise((done) => { answer = done; })));
    const names = () => [...appHost.querySelectorAll('ol button')].map((button) => button.getAttribute('aria-label'));
    expect(items(appHost)).toEqual(['increment counter.ts']);
    expect(names()).toEqual(['Open counter.ts in Sources', 'Open counter.ts in editor']);
    const link = appHost.querySelector<HTMLButtonElement>('ol button')!;
    answer(original('src/counter.ts', 23));
    await settle();
    expect(items(appHost)).toEqual(['increment counter.ts:23']);
    expect(names()).toEqual(['Open counter.ts line 23 in Sources', 'Open counter.ts line 23 in editor']);
    expect(link.isConnected).toBe(true);
    await stop(true);
  });

  it('folds the frames of a bundle by their original file', async () => {
    const frame = (fn: string, line: number) => `    at ${fn} (http://x/app.js:${line}:1)`;
    const locate = ({ line }: SourceSite) => (line === 3 ? original('src/counter.ts', 9) : original('node_modules/aurelia-framework/dist/aurelia-framework.js', line));
    const { appHost, stop } = await render(['Error', frame('publish', 1), frame('call', 2), frame('increment', 3), frame('a', 4), frame('b', 5)].join('\n'), '', null, stubSites(locate));
    expect(items(appHost)).toEqual(['2 framework frames', 'increment counter.ts:9', '2 framework frames']);
    await stop(true);
  });

  it('asks nothing for a frame that folds by its URL until it is on the screen', async () => {
    const locate = mock((_site: SourceSite): Located => original('node_modules/@aurelia/state/dist/index.mjs', 8));
    const framework = '    at dispatch (http://x/node_modules/.vite/deps/@aurelia_state.js:1:1)';
    const { appHost, stop } = await render(`Error\n${framework}\n${framework}`, '', null, stubSites(locate));
    expect(locate).not.toHaveBeenCalled();
    appHost.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
    await settle();
    expect(locate).toHaveBeenCalledTimes(1);
    expect(items(appHost)[1]).toBe('dispatch index.mjs:8');
    await stop(true);
  });

  it('follows a new stack', async () => {
    const { appHost, component, stop } = await render(STACK);
    (component as unknown as { stack: string }).stack = 'Error\n    at g (http://x/b.js:4:1)';
    await settle();
    expect(items(appHost)).toEqual(['g b.js:4']);
    await stop(true);
  });
});
