import { describe, it, expect, beforeEach, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { readFileSync } from 'node:fs';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { ProblemLog } from '@/panel/problem-log';
import { ProblemsTab } from '@/panel/tabs/problems-tab';
import { TimelineTab } from '@/panel/tabs/timeline-tab';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { SplitPane } from '@/sidebar/components/split-pane';
import { StackTrace } from '@/sidebar/components/stack-trace';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { formatTimestamp } from '@/sidebar/format';
import type { ErrorEntry, TimelineRow } from '@/shared/types';
import type { Located } from '@/sidebar/source-locator';
import { nextTick, original, stubSites, defineElement, typeAndPress, useButtonKeys } from './helpers';

useButtonKeys();

const TabElement = await defineElement('problems-tab', ProblemsTab, 'src/panel/tabs/problems-tab.html');
const deps = [
  await defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  await defineElement('stack-trace', StackTrace, 'src/sidebar/components/stack-trace.html'),
];

const T0 = new Date(2026, 0, 1, 12, 1, 3, 120).getTime();
const site = { url: 'http://localhost/src/counter.ts', line: 42, column: 3 };
const error = (id: number, extra: Partial<ErrorEntry> = {}): ErrorEntry => ({ id, t: T0 + id, message: 'boom', source: 'lifecycle', componentId: 'aui-3', componentName: 'counter', site, ...extra });
const crad = { tag: 'user-crad', componentId: 'aui-1', componentName: 'app', count: 1 };
const warning: TimelineRow = { id: 'tl-9', seq: 9, t: T0 + 50, layer: 'warnings', title: 'AUR0815', count: 1, detail: { message: 'AUR0815' } };
const node = (componentId: string) => ({ componentId, name: 'x', kind: 'custom-element', children: [] });

async function settle() {
  await nextTick();
  await tasksSettled();
  await nextTick();
}

async function render({ errors = [] as ErrorEntry[], unknown = [] as unknown[], recording = false, located = undefined as Parameters<typeof stubSites>[0] } = {}) {
  const host = {
    sites: stubSites(located),
    frameURL: null,
    getErrors: mock(async () => errors),
    clearErrors: mock(async (): Promise<any> => true),
    getUnknownElements: mock(async () => unknown),
    getPackageVersions: mock(async () => ({})),
    getComponentTreeV2: mock(async () => ({ version: 2, apps: [{ ...node('aui-1'), children: [node('aui-3')] }], generatedAt: 0 })),
    openSourceSite: mock(async () => ({ message: 'Opened counter.ts:42' })),
  };
  const problems = new ProblemLog(host as any);
  await problems.read();
  const shell = {
    problems,
    tabs: [{ id: 'timeline', recording }],
    timelineTab: { errorRowId: mock((_t: number, _message: string): string | null => null) },
    readProblems: mock(() => problems.read()),
    onProblemsCleared: mock(),
    selectComponent: mock(),
    showTab: mock(),
    showTimelineRow: mock(),
  };
  const announcer = new Announcer();
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class { tab = TabElement; shell = shell; },
    [TabElement, ...deps, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
  );
  await fixture.startPromise;
  await settle();
  const root = fixture.appHost;
  const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const options = () => [...root.querySelectorAll<HTMLElement>('[role="option"]')];
  return {
    ...fixture, host, shell, announcer, root, text, options,
    problems,
    detail: () => text(root.querySelector('[aria-label="Problem details"]')),
    chips: () => [...root.querySelectorAll<HTMLElement>('.layer-chip')],
    button: (label: string) => [...root.querySelectorAll<HTMLElement>('button, a')].find((b) => text(b) === label || b.getAttribute('aria-label') === label) ?? null,
    key: (el: Element, key: string, init = {}) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })),
  };
}

const NOTE = 'Aurelia warnings appear here while the Timeline records. Timeline';

beforeEach(() => localStorage.clear());

describe('ProblemsTab', () => {
  it('puts the chip counts in parentheses that screen readers skip', () => {
    const css = readFileSync('src/panel/panel-app.css', 'utf8');
    expect(css).toContain('.chip-count::before { content: "(" / ""; }');
    expect(css).toContain('.chip-count::after { content: ")" / ""; }');
  });

  it('lists an error with its component, line and time and names the row for screen readers', async () => {
    const { options, text, stop } = await render({ errors: [error(1)] });
    expect(options().map(text)).toEqual([`boom counter counter.ts:42 ${formatTimestamp(T0 + 1)}`]);
    expect(options()[0].getAttribute('aria-label')).toBe(`Error in a lifecycle hook, boom, counter, counter.ts:42, ${formatTimestamp(T0 + 1)}`);
    await stop(true);
  });

  it('shows, reads out and searches the line of the original file, and the file alone while it is unknown', async () => {
    let answer!: (located: Located) => void;
    const { root, options, text, stop } = await render({ errors: [error(1)], located: () => new Promise((done) => { answer = done; }) });
    const shown = () => [text(options()[0].querySelector('.problem-site')), options()[0].getAttribute('aria-label')!.includes('counter.ts:')];
    expect(shown()).toEqual(['counter.ts', false]);
    answer(original('src/counter.ts', 23));
    await settle();
    expect(shown()).toEqual(['counter.ts:23', true]);
    await typeAndPress(root, 'Filter problems', 'counter.ts:42', 'Enter');
    expect(options()).toHaveLength(0);
    await typeAndPress(root, 'Filter problems', 'counter.ts:23', 'Enter');
    expect(options()).toHaveLength(1);
    await stop(true);
  });

  const printed = (stack: string): TimelineRow => ({ ...warning, stack, site: { url: 'http://localhost/app-bundle.js', line: 1, column: 1 } });
  const BUNDLE = 'at warn (http://localhost/app-bundle.js:1:1)\nat warnTwice (http://localhost/app-bundle.js:2:1)';
  const LOGGER = 'node_modules/aurelia-logging-console/dist/aurelia-logging-console.js';

  it('names the line of your code for a warning of a bundle, and no place until it is known', async () => {
    let answer!: () => void;
    const known = new Promise<void>((done) => { answer = done; });
    const { host, options, text, problems, button, stop } = await render({ located: async ({ line }) => (await known, line === 1 ? original(LOGGER, 35) : original('src/app.js', 143)) });
    problems.setWarnings([printed(BUNDLE)]);
    await settle();
    options()[0].click();
    await settle();
    const place = () => text(options()[0].querySelector('.problem-site'));
    expect([place(), button('Sources')?.textContent ?? null, button('Editor')?.textContent ?? null]).toEqual(['', null, null]);
    answer();
    await settle();
    expect(place()).toBe('app.js:143');
    expect(options()[0].getAttribute('aria-label')).toContain(', app.js:143, ');
    button('Open app.js:143 in Sources')!.click();
    await settle();
    expect(host.openSourceSite.mock.calls as unknown[][]).toEqual([[{ url: 'http://localhost/app-bundle.js', line: 2, column: 1 }]]);
    await stop(true);
  });

  it('gives a warning without a frame of yours no place and no buttons', async () => {
    const { root, options, text, problems, stop } = await render({ located: () => original(LOGGER, 35) });
    problems.setWarnings([printed(BUNDLE)]);
    await settle();
    options()[0].click();
    await settle();
    expect([text(options()[0].querySelector('.problem-site')), root.querySelectorAll('.open-actions').length]).toEqual(['', 0]);
    await stop(true);
  });

  it('Three times: a pushed repeat counts up in the same row', async () => {
    const { options, text, problems, stop } = await render({ errors: [error(1), error(2)] });
    problems.add([error(3)]);
    await settle();
    expect(options().map(text)).toEqual([`boom (3 times) counter counter.ts:42 ${formatTimestamp(T0 + 3)}`]);
    await stop(true);
  });

  it('Only errors: shows no chips', async () => {
    const { chips, stop } = await render({ errors: [error(1), error(2, { message: 'bang' })] });
    expect(chips()).toHaveLength(0);
    await stop(true);
  });

  it('filters by errors or warnings with counts, one pressed at a time, and follows the filter text', async () => {
    const { chips, options, text, root, stop } = await render({ errors: [error(1), error(2, { message: 'bang' })], unknown: [crad] });
    const pressed = () => chips().map((chip) => chip.getAttribute('aria-pressed'));
    expect(chips().map(text)).toEqual(['All 3', 'Errors 2', 'Warnings 1']);
    expect(chips().map((chip) => text(chip.querySelector('.chip-count')))).toEqual(['3', '2', '1']);
    expect(pressed()).toEqual(['true', 'false', 'false']);
    chips()[1].click();
    await settle();
    expect(pressed()).toEqual(['false', 'true', 'false']);
    expect(options()).toHaveLength(2);
    expect(await typeAndPress(root, 'Filter problems', 'bang', 'Enter')).toContain('bang');
    expect(chips().map(text)).toEqual(['All 1', 'Errors 1', 'Warnings']);
    expect(options()).toHaveLength(1);
    await stop(true);
  });

  it('Warnings view: says when Aurelia warnings appear and leads to the Timeline, not while it records', async () => {
    const { chips, root, text, shell, button, stop } = await render({ errors: [error(1)], unknown: [crad] });
    expect(root.querySelector('.problems-note')).toBeNull();
    chips()[2].click();
    await settle();
    expect(text(root.querySelector('.problems-note'))).toBe(NOTE);
    button('Timeline')!.click();
    expect(shell.showTab).toHaveBeenCalledWith('timeline');
    await stop(true);

    const recording = await render({ errors: [error(1)], unknown: [crad], recording: true });
    recording.chips()[2].click();
    await settle();
    expect(recording.root.querySelector('.problems-note')).toBeNull();
    await recording.stop(true);
  });

  it('All view: the line and its button stand below the list only while nothing records, no warning is listed and nothing is filtered', async () => {
    const { chips, root, text, shell, button, problems, stop } = await render({ errors: [error(1)] });
    const note = () => text(root.querySelector('.problems-list ~ .problems-note'));
    expect(note()).toBe(NOTE);
    button('Timeline')!.click();
    expect(shell.showTab).toHaveBeenCalledWith('timeline');

    await typeAndPress(root, 'Filter problems', 'boom', 'Enter');
    expect(note()).toBe('');
    await typeAndPress(root, 'Filter problems', 'nothing like it', 'Enter');
    expect(note()).toBe('');
    await typeAndPress(root, 'Filter problems', '', 'Enter');
    expect(note()).toBe(NOTE);

    shell.tabs[0].recording = true;
    await settle();
    expect(note()).toBe('');
    shell.tabs[0].recording = false;
    await settle();
    expect(note()).toBe(NOTE);

    problems.setWarnings([warning]);
    await settle();
    expect(note()).toBe('');
    chips()[1].click();
    await settle();
    expect(note()).toBe('');
    await stop(true);
  });

  it('Unregistered element: says in visible text what to do and selects the component', async () => {
    const { options, detail, button, shell, stop } = await render({ unknown: [crad] });
    options()[0].click();
    await settle();
    expect(detail()).toContain('<user-crad> is not registered');
    expect(detail()).toContain("Import or register it, or check the spelling in the component's template.");
    button('Select in Components')!.click();
    expect(shell.selectComponent).toHaveBeenCalledWith('aui-1');
    expect(button('Open counter.ts:42 in Sources')).toBeNull();
    await stop(true);
  });

  it('shows message, causes and stack of an error, opens Sources and links to its docs and its Timeline row', async () => {
    const entry = error(1, { code: 'AUR0203', docsUrl: 'https://docs.aurelia.io/x', causes: ['root cause'], stack: 'Error: boom\n    at attached (http://localhost/src/counter.ts:42:3)', source: 'navigation', route: '/users' });
    const { options, root, text, detail, button, shell, host, announcer, stop } = await render({ errors: [entry] });
    shell.timelineTab.errorRowId.mockReturnValue('tl-4');
    options()[0].click();
    await settle();
    expect(detail()).toContain(`${formatTimestamp(T0 + 1)} · Failed navigation`);
    expect(detail()).toContain('Cause: root cause');
    expect([...root.querySelectorAll('.facts dd')].map(text)).toEqual(['counter', '/users']);
    expect(root.querySelectorAll('.stack-trace .stack-fn')).toHaveLength(1);
    expect(button('AUR0203 docs')!.getAttribute('href')).toBe('https://docs.aurelia.io/x');
    button('Show in Timeline')!.click();
    expect(shell.showTimelineRow).toHaveBeenCalledWith('tl-4', T0 + 1);
    button('Open counter.ts:42 in Sources')!.click();
    await settle();
    expect(host.openSourceSite).toHaveBeenCalledWith(site);
    expect(announcer.message).toBe('Opened counter.ts:42');
    await stop(true);
  });

  it('does not lead to a component that is gone', async () => {
    const { options, button, shell, stop } = await render({ errors: [error(1, { componentId: 'aui-7' })] });
    options()[0].click();
    await settle();
    const select = button('Select in Components')!;
    expect(select.getAttribute('aria-disabled')).toBe('true');
    expect(select.title).toBe('This component is no longer on the page.');
    select.click();
    for (const type of ['click', 'click', 'dblclick']) options()[0].dispatchEvent(new MouseEvent(type, { bubbles: true }));
    expect(shell.selectComponent).not.toHaveBeenCalled();
    await stop(true);
  });

  const selectButton = (button: (label: string) => HTMLElement | null) => {
    const el = button('Select in Components')!;
    return [el.getAttribute('aria-disabled'), el.title];
  };

  it('checks the component again when the selected error repeats in another instance', async () => {
    const { options, button, problems, shell, stop } = await render({ errors: [error(1, { componentId: 'aui-7' })] });
    options()[0].click();
    await settle();
    expect(selectButton(button)).toEqual(['true', 'This component is no longer on the page.']);
    problems.add([error(2)]);
    await settle();
    expect(selectButton(button)).toEqual(['false', 'Select counter in Components (Alt+C)']);
    button('Select in Components')!.click();
    expect(shell.selectComponent).toHaveBeenCalledWith('aui-3');
    problems.add([error(3, { componentId: 'aui-8' })]);
    await settle();
    expect(selectButton(button)).toEqual(['true', 'This component is no longer on the page.']);
    await stop(true);
  });

  it('leads to the Timeline once the selected error repeats while it records', async () => {
    const { options, button, problems, shell, stop } = await render({ errors: [error(1)] });
    shell.timelineTab.errorRowId.mockImplementation((t) => (t === T0 + 2 ? 'tl-1' : null));
    options()[0].click();
    await settle();
    expect(button('Show in Timeline')).toBeNull();
    problems.add([error(2)]);
    await settle();
    button('Show in Timeline')!.click();
    expect(shell.showTimelineRow).toHaveBeenCalledWith('tl-1', T0 + 2);
    await stop(true);
  });

  it('leads to the Timeline also when its row arrives after the error', async () => {
    const { options, button, shell, stop } = await render({ errors: [error(1)] });
    const items: unknown[] = [];
    (shell as any).timelineTab = { items, errorRowId: TimelineTab.prototype.errorRowId };
    options()[0].click();
    await settle();
    expect(button('Show in Timeline')).toBeNull();
    (shell as any).timelineTab.items.push({ row: { id: 'tl-1', layer: 'errors', t: T0 + 1, title: 'boom' } });
    await settle();
    expect(button('Show in Timeline')).not.toBeNull();
    await stop(true);
  });

  it('selects nothing after a reload, also when the same error comes again', async () => {
    const { options, detail, problems, stop } = await render({ errors: [error(1)] });
    options()[0].click();
    await settle();
    expect(detail()).toContain('boom');
    problems.reset();
    problems.add([error(1)]);
    await settle();
    expect(options()[0].getAttribute('aria-selected')).toBe('false');
    expect(detail()).toBe('Select a problem to see its details.');
    await stop(true);
  });

  it('Clear: empties the list, tells the shell and shows the empty text; a refusal shows as an error', async () => {
    const { button, options, root, text, shell, host, announcer, stop } = await render({ errors: [error(1)] });
    host.clearErrors.mockResolvedValueOnce({ error: 'unavailable' });
    button('Clear problems')!.click();
    await settle();
    expect(text(root.querySelector('[role="alert"]'))).toBe('Could not clear the problems: unavailable');
    expect(shell.onProblemsCleared).not.toHaveBeenCalled();
    expect(button('Clear problems')!.title).toBe('Clear problems (Ctrl+L)');
    document.body.appendChild(root);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', ctrlKey: true, bubbles: true, cancelable: true }));
    await settle();
    expect(options()).toHaveLength(0);
    expect(shell.onProblemsCleared).toHaveBeenCalledTimes(1);
    expect(button('Clear problems')!.title).toBe('Nothing to clear (Ctrl+L)');
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(text(root.querySelector('.problems-body'))).toBe('No problems. Errors appear here as they happen. Reload the page to catch errors from its start. ' + NOTE);
    expect(announcer.message).toBe('Problems cleared');
    await stop(true);
  });

  it('puts the cursor into the filter on Clear filter', async () => {
    const { root, button, stop } = await render({ errors: [error(1)] });
    await typeAndPress(root, 'Filter problems', 'zzz', 'Enter');
    button('Clear filter')!.focus();
    button('Clear filter')!.click();
    await settle();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Filter problems');
    await stop(true);
  });

  it('moves with the arrow keys, enters the detail with Enter and leaves it with Escape', async () => {
    const { options, root, key, shell, stop } = await render({ errors: [error(1), error(2, { message: 'bang' })] });
    const selected = () => options().map((option) => option.getAttribute('aria-selected'));
    options()[0].focus();
    key(options()[0], 'ArrowDown');
    await settle();
    expect(selected()).toEqual(['false', 'true']);
    expect(document.activeElement?.getAttribute('aria-label')).toContain('boom');
    key(options()[1], 'Enter', { altKey: true });
    expect(shell.selectComponent.mock.calls).toEqual([['aui-3']]);
    expect(options()[1].title).toEndWith('\nDouble-click or Alt+Enter: Select in Components');
    options()[0].click();
    options()[0].dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(shell.selectComponent).toHaveBeenCalledTimes(2);
    options()[1].click();
    await settle();
    key(options()[1], 'Enter');
    await settle();
    const detail = root.querySelector('[aria-label="Problem details"]')!;
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Problem details');
    key(detail, 'Escape');
    await settle();
    expect(document.activeElement?.getAttribute('role')).toBe('option');
    await stop(true);
  });

  it('shows a warning of the Timeline with a link to its row', async () => {
    const { problems, options, button, shell, stop } = await render({ errors: [error(1)] });
    problems.setWarnings([warning]);
    await settle();
    expect(options()[0].classList.contains('warning')).toBe(true);
    options()[0].click();
    await settle();
    button('Show in Timeline')!.click();
    expect(shell.showTimelineRow).toHaveBeenCalledWith('tl-9', T0 + 50);
    await stop(true);
  });
});
