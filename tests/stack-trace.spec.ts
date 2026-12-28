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

async function render(stack: string, noAppText = '', sites = stubSites()) {
  const open = mock();
  const openInEditor = mock();
  const App = class {
    stack = stack;
    open = open;
    openInEditor = openInEditor;
    noAppText = noAppText;
  };
  const fixture = createFixture('<section><button class="section-header">Origin</button><stack-trace stack.bind="stack" open.bind="open" open-in-editor.bind="openInEditor" no-app-text.bind="noAppText"></stack-trace></section>', App, [StackTraceElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, { sites })]);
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

  it('shows the file alone, then the line of the original, never the line of the generated file', async () => {
    let answer!: (located: Located) => void;
    const { appHost, stop } = await render('Error\n    at increment (http://x/src/counter.ts:73:5)', '', stubSites(() => new Promise((done) => { answer = done; })));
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
    const { appHost, stop } = await render(['Error', frame('publish', 1), frame('call', 2), frame('increment', 3), frame('a', 4), frame('b', 5)].join('\n'), '', stubSites(locate));
    expect(items(appHost)).toEqual(['2 framework frames', 'increment counter.ts:9', '2 framework frames']);
    await stop(true);
  });

  const lib = (fn: string) => `    at ${fn} (http://x/node_modules/aurelia-store/dist/aurelia-store.js:1:1)`;
  const app = (fn: string, line: number) => `    at ${fn} (http://x/src/store-panel.ts:${line}:1)`;

  it('folds what stands above the first app frame, also one frame alone, with the native frames it called', async () => {
    const above = await render(['Error', lib('dispatch'), '    at Array.map (<anonymous>)', app('add', 9)].join('\n'));
    expect(items(above.appHost)).toEqual(['2 framework frames', 'add store-panel.ts:9']);
    await above.stop(true);
    const alone = await render(['Error', lib('dispatch'), app('add', 9), lib('call'), app('main', 3)].join('\n'));
    expect(items(alone.appHost)).toEqual(['1 framework frame', 'add store-panel.ts:9', 'call aurelia-store.js:1', 'main store-panel.ts:3']);
    await alone.stop(true);
  });

  it('keeps one framework frame without an app frame plain', async () => {
    const { appHost, stop } = await render(`Error\n${lib('dispatch')}`);
    expect(items(appHost)).toEqual(['dispatch aurelia-store.js:1']);
    await stop(true);
  });

  it('keeps the focus on the app frame when the frame above it folds later', async () => {
    let answer!: () => void;
    const known = new Promise<void>((done) => { answer = done; });
    const locate = async ({ line }: SourceSite) => (await known, line === 1 ? original('node_modules/aurelia-store/dist/aurelia-store.js', 1) : original('src/store-panel.ts', 9));
    const { appHost, stop } = await render('Error\n    at dispatch (http://x/app.js:1:1)\n    at add (http://x/app.js:2:1)', '', stubSites(locate));
    document.body.appendChild(appHost);
    const link = appHost.querySelectorAll<HTMLButtonElement>('ol .link-btn')[1];
    link.focus();
    answer();
    await settle();
    expect(items(appHost)).toEqual(['1 framework frame', 'add store-panel.ts:9']);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Open store-panel.ts line 9 in Sources');
    await stop(true);
  });

  it('asks nothing for a frame that folds by its URL until it is on the screen', async () => {
    const locate = mock((_site: SourceSite): Located => original('node_modules/@aurelia/state/dist/index.mjs', 8));
    const framework = '    at dispatch (http://x/node_modules/.vite/deps/@aurelia_state.js:1:1)';
    const { appHost, stop } = await render(`Error\n${framework}\n${framework}`, '', stubSites(locate));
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
