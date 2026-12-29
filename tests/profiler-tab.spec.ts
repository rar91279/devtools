import { describe, it, expect, beforeEach, afterEach, mock, jest, spyOn } from 'bun:test';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { ProfilerTab, EMPTY_TEXT, HIDDEN_TIMING, LOADED_TITLE, NO_WATERFALL_TITLE, NOTHING_RECORDED, RANKED_CAP, RELOAD_WAIT_MS, STATUS_POLL_MS } from '@/panel/tabs/profiler-tab';
import { ProfilerWaterfall } from '@/panel/tabs/profiler-waterfall';
import { SplitPane } from '@/sidebar/components/split-pane';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import type { Activity, ProfileSnapshotV3, ProfilingStatus, RequestInfo, WaterfallKind, WaterfallSpan } from '@/shared/types';
import { controlNames, defineElement, enterAndLeave, useButtonKeys } from './helpers';
import { PREF_HIDE_KEYS } from '@/sidebar/preferences';
import { IEditorOpener } from '@/sidebar/editor-opener';

useButtonKeys();

const TabElement = await defineElement('profiler-tab', ProfilerTab, 'src/panel/tabs/profiler-tab.html');
const WaterfallElement = await defineElement('profiler-waterfall', ProfilerWaterfall, 'src/panel/tabs/profiler-waterfall.html');
const SplitPaneElement = await defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html');

const span = (id: number, kind: WaterfallKind, start: number, end: number, parent: number | null, extra: Partial<WaterfallSpan> = {}): WaterfallSpan => ({ id, parent, kind, label: kind, start, end, ...extra });
const UD = { componentId: 'aui-2', name: 'user-detail' };
const request = (extra: Partial<RequestInfo> = {}): RequestInfo => ({ method: 'GET', url: 'http://localhost:4173/users/1.json', status: 200, via: 'http-client', endsAt: 'response-end', ...extra });
const activity = (index: number, start: number, end: number, text: string, spans: WaterfallSpan[], extra: Partial<Activity> = {}): Activity => ({ index, start, end, trigger: { kind: 'event', text }, spans, ...extra });

const NAV_SPANS = [
  span(1, 'navigation', 100, 512, null, { label: '/users/1' }),
  span(2, 'activate', 110, 500, 1, UD),
  span(3, 'compile', 111, 114.2, 2, { label: 'user-detail template compiled', name: 'user-detail' }),
  span(4, 'router-hook', 115, 327, 2, { ...UD, label: 'loading', waiting: 208 }),
  span(5, 'request', 116, 296, 4, { label: 'GET /users/1.json', request: request({ by: { spanId: 4, how: 'in' }, timing: { connect: 12, waitingForServer: 150, download: 3 } }) }),
  span(6, 'hook', 330, 331, 2, { ...UD, label: 'binding' }),
  span(7, 'render', 331, 332.1, 2, { ...UD, label: 'user-detail rendered' }),
  span(8, 'activate', 340, 344, 2, { componentId: 'aui-3', name: 'user-card' }),
];
const OTHER = [
  span(20, 'request', 700, 710, null, { label: 'GET /poll', request: request({ url: 'http://localhost:4173/poll', endsAt: 'headers' }) }),
  span(21, 'request', 800, 805, null, { label: 'POST /log', request: request({ method: 'POST', url: 'http://other.test/log', status: undefined, failed: true }) }),
  span(22, 'request', 900, 940, null, { label: 'GET /cdn.js', request: request({ url: 'http://cdn.test/cdn.js', timing: 'hidden' }) }),
];

const snapshot = (activities: Activity[], otherRequests: WaterfallSpan[] = [], truncated: ProfileSnapshotV3['truncated'] = false): ProfileSnapshotV3 => ({ version: 3, timeOrigin: 0, startedAt: 0, stoppedAt: 1000, truncated, activities, otherRequests });

const PROFILE = snapshot(
  [
    activity(0, 0, 9, 'click → increment()', [span(30, 'update', 2, 3, null, { componentId: 'aui-4', name: 'counter', count: 1, label: 'updates' })]),
    activity(1, 100, 512, 'Navigation to /users/1', NAV_SPANS, { trigger: { kind: 'navigation', text: 'Navigation to /users/1' } }),
    activity(2, 600, 630, 'user-card activate', [span(40, 'activate', 600, 630, null, { componentId: 'aui-3', name: 'user-card' })], { cut: true }),
  ],
  OTHER
);

const status = (extra: Partial<ProfilingStatus> = {}): ProfilingStatus => ({ recording: true, activities: 0, spans: 0, truncated: false, ...extra });

function makeHost(profile: ProfileSnapshotV3 | { error: string } = PROFILE) {
  let recording = false;
  return {
    startProfiling: mock(async (): Promise<ProfilingStatus | { error: string }> => ((recording = true), status())),
    stopProfiling: mock(async () => ((recording = false), profile)),
    getProfilingStatus: mock(async () => status({ recording, activities: 12 })),
    getPageUrl: mock(async () => 'http://localhost:4173/users/1'),
    openInSources: mock(async (): Promise<boolean | { error: string }> => true),
    openLifecycleHook: mock(async (): Promise<boolean | { error: string }> => true),
    openInEditor: mock(async () => ({ ok: true, message: 'Opened' })),
    hasMethod: mock(async (_componentId: string, _member: string) => false),
    getComponentTreeV2: mock(async () => ({
      version: 2,
      generatedAt: 0,
      apps: [{ componentId: 'aui-1', name: 'app-root', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [{ componentId: 'aui-2', name: 'user-detail', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [] }] }],
    })),
  };
}

function makeShell<T extends object>(overrides: T = {} as T) {
  return { status: { version: 2 as number | null }, profilerTab: null as unknown, timelineTab: { hasRowNear: (_t: number) => true }, selectComponent: mock(), showTab: mock(), ...overrides };
}

async function render(options: { host?: ReturnType<typeof makeHost>; shell?: ReturnType<typeof makeShell> } = {}) {
  const host = options.host ?? makeHost();
  const shell = options.shell ?? makeShell();
  const announcer = new Announcer();
  const fixture = createFixture(
    '<div class="tab-panel"><au-compose component.bind="tab" model.bind="shell"></au-compose></div>',
    class {
      tab = TabElement;
      shell = shell;
    },
    [TabElement, WaterfallElement, SplitPaneElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
  );
  await fixture.startPromise;
  fixture.container.get(IEditorOpener).setOrigin('http://localhost:4173');
  fixture.container.get(IEditorOpener).claimOldRoot();
  await settle();
  const tab = shell.profilerTab as ProfilerTab;
  return Object.assign(fixture, { host, shell, tab, announcer });
}

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

const text = (root: Element) => root.textContent!.replace(/\s+/g, ' ');
const NAV_LABELS: Record<string, string> = { 'Open in Sources': 'Sources', 'Open in editor': 'Editor' };
const button = (root: Element, name: string) => [...root.querySelectorAll('button')].find((b) => [(b.querySelector('.btn-text') ?? b).textContent!.trim(), b.getAttribute('aria-label')].includes(NAV_LABELS[name] ?? name)) as HTMLButtonElement;
const fileItems = (root: Element) => [...root.querySelectorAll<HTMLElement>('.profiler-toolbar [role="menuitem"]')];
const openFileMenu = (root: Element) => click(root.querySelector('.profiler-toolbar more-menu button[aria-haspopup="menu"]')!);
const recordBtn = (root: Element) => root.querySelector('button.record-btn') as HTMLButtonElement;
const activityOptions = (root: Element) => [...root.querySelectorAll('[role="listbox"][aria-label="Activities"] [role="option"]')] as HTMLElement[];
const allActivities = (root: Element) => activityOptions(root).find((o) => o.id === 'profiler-activity-all')!;
/** The recorded activities, without the "All activities" entry above them */
const activities = (root: Element) => activityOptions(root).filter((o) => o.id !== 'profiler-activity-all');
const rows = (root: Element) => [...root.querySelectorAll('[role="tree"][aria-label="Waterfall"] [role="treeitem"]')] as HTMLElement[];
const rowNames = (root: Element) => rows(root).map((r) => r.getAttribute('aria-label'));
const row = (root: Element, prefix: string) => rows(root).find((r) => r.getAttribute('aria-label')!.startsWith(prefix))!;
const ranked = (root: Element) => [...root.querySelectorAll('[role="listbox"][aria-label="Ranked components"] [role="option"]')] as HTMLElement[];
// the heading and its muted line joined back into one line, so expectations read like the old first line
const detail = (root: Element) => {
  const head = [root.querySelector('.detail-name'), root.querySelector('.detail-meta')].filter(Boolean).map((e) => e!.textContent);
  return [...(head.length ? [head.join(' · ')] : []), ...[...root.querySelectorAll('.profiler-detail-text')].map((l) => l.textContent)];
};
const numbers = (root: Element) => [...root.querySelectorAll('.profiler-numbers > div')].map((n) => `${n.querySelector('dt')!.textContent} ${n.querySelector('dd')!.textContent}`);
const share = (root: Element) => root.querySelector('.profiler-share')?.textContent;
const ticks = (root: Element) => root.querySelectorAll('.wf-tick').length;
const key = (target: Element, k: string, init: KeyboardEventInit = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
const click = async (el: Element) => {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  await settle();
};

async function recordAndStop(f: Awaited<ReturnType<typeof render>>) {
  recordBtn(f.appHost).click();
  await settle();
  recordBtn(f.appHost).click();
  await settle();
}

async function shown(profile: ProfileSnapshotV3 = PROFILE) {
  const f = await render({ host: makeHost(profile) });
  await recordAndStop(f);
  return f;
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  mock.restore();
  jest.useRealTimers();
});

describe('profiler-tab states', () => {
  it('orders the toolbar as Record, Reload and record, Clear, More actions, views once there is a profile', async () => {
    const f = await shown();
    expect(controlNames(f.appHost, '.profiler-toolbar')).toEqual(['Record', 'Reload and record', 'Clear', 'More actions', 'Waterfall', 'Ranked']);
    expect(button(f.appHost, 'Waterfall').getAttribute('aria-pressed')).toBe('true');
    expect(button(f.appHost, 'Clear').title).toBe('Clear the profile (Ctrl+L)');
    await f.stop(true);
  });

  it('has a disabled Clear and no view switch before the first profile', async () => {
    const f = await render();
    expect(controlNames(f.appHost, '.profiler-toolbar')).toEqual(['Record', 'Reload and record', 'Clear', 'More actions']);
    expect([button(f.appHost, 'Clear').disabled, button(f.appHost, 'Clear').title]).toEqual([true, 'Nothing to clear (Ctrl+L)']);
    expect(text(f.appHost)).toContain(EMPTY_TEXT);
    expect(EMPTY_TEXT).toBe('Press Record, use the app, then press Stop to see where the time went.');
    expect(['Reload and record', 'Clear'].map((name) => button(f.appHost, name).getAttribute('aria-keyshortcuts'))).toEqual(['Control+Shift+E', 'Control+L']);
    expect(recordBtn(f.appHost).getAttribute('aria-keyshortcuts')).toBe('Control+E');
    await f.stop(true);
  });

  it('counts activities in the polite status, polled once per second while visible', async () => {
    jest.useFakeTimers();
    const now = Date.now();
    const f = await render();
    recordBtn(f.appHost).click();
    await settle();
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Stop');
    jest.setSystemTime(now + 2000);
    jest.advanceTimersByTime(STATUS_POLL_MS);
    await settle();
    expect(f.appHost.querySelector('[role="status"]')!.textContent).toBe('Recording… 3 s, 12 activities');
    f.appHost.querySelector('.tab-panel')!.setAttribute('hidden', '');
    jest.advanceTimersByTime(STATUS_POLL_MS * 3);
    await settle();
    expect(f.host.getProfilingStatus).toHaveBeenCalledTimes(2);
    await f.stop(true);
  });

  for (const [truncated, message] of [
    ['activities', 'Recording stopped at the limit of 500 activities.'],
    ['spans', 'Recording stopped at the limit of 20,000 spans.'],
  ] as const) {
    it(`says why an automatic stop at the ${truncated} limit happened`, async () => {
      jest.useFakeTimers();
      const host = makeHost(snapshot(PROFILE.activities, [], truncated));
      host.getProfilingStatus.mockImplementation(async () => status({ recording: false, truncated }));
      const f = await render({ host });
      recordBtn(f.appHost).click();
      await settle();
      jest.advanceTimersByTime(STATUS_POLL_MS);
      await settle();
      expect(text(f.appHost)).toContain(message);
      await f.stop(true);
    });
  }

  it('marks its tab as recording from Record to Stop', async () => {
    const setRecording = mock();
    const f = await render({ shell: makeShell({ setRecording }) });
    recordBtn(f.appHost).click();
    await settle();
    expect(setRecording).toHaveBeenLastCalledWith('profiler', true);
    recordBtn(f.appHost).click();
    await settle();
    expect(setRecording).toHaveBeenLastCalledWith('profiler', false);
    await f.stop(true);
  });

  it('sees the end of a recording while its tab is hidden, without a poll of its own', async () => {
    jest.useFakeTimers();
    const setRecording = mock();
    const f = await render({ shell: makeShell({ setRecording }) });
    recordBtn(f.appHost).click();
    await settle();
    f.appHost.querySelector<HTMLElement>('.tab-panel')!.hidden = true;
    const reads = f.host.getProfilingStatus.mock.calls.length;
    jest.advanceTimersByTime(STATUS_POLL_MS * 3);
    await settle();
    expect(f.host.getProfilingStatus.mock.calls.length).toBe(reads);
    await f.tab.readRecordingEnd();
    expect(setRecording).toHaveBeenLastCalledWith('profiler', true);
    f.host.getProfilingStatus.mockImplementation(async () => status({ recording: false }));
    await f.tab.readRecordingEnd();
    expect(setRecording).toHaveBeenLastCalledWith('profiler', false);
    await f.stop(true);
  });

  it('clears the tab dot when torn down while recording', async () => {
    const setRecording = mock();
    const f = await render({ shell: makeShell({ setRecording }) });
    recordBtn(f.appHost).click();
    await settle();
    expect(setRecording).toHaveBeenLastCalledWith('profiler', true);
    await f.stop(true);
    expect(setRecording).toHaveBeenLastCalledWith('profiler', false);
  });

  it('shows a hook error with Retry', async () => {
    const host = makeHost();
    host.startProfiling.mockImplementationOnce(async () => ({ error: 'boom' }));
    const f = await render({ host });
    recordBtn(f.appHost).click();
    await settle();
    expect(f.appHost.querySelector('[role="alert"]')!.textContent).toContain('boom');
    button(f.appHost, 'Retry').click();
    await settle();
    expect(host.startProfiling).toHaveBeenCalledTimes(2);
    await f.stop(true);
  });

  it('ignores a second Record click, Ctrl+E or Reload and record while a start is pending', async () => {
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(async (_cfg: unknown) => true) });
    const started = Promise.withResolvers<ProfilingStatus>();
    host.startProfiling.mockImplementationOnce(() => started.promise);
    const f = await render({ host });
    recordBtn(f.appHost).click();
    await settle();
    recordBtn(f.appHost).click();
    key(window as unknown as Element, 'e', { ctrlKey: true });
    key(window as unknown as Element, 'E', { ctrlKey: true, shiftKey: true });
    await settle();
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Record');
    started.resolve(status());
    await settle();
    expect(host.startProfiling).toHaveBeenCalledTimes(1);
    expect(host.reloadAndRecord).not.toHaveBeenCalled();
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Stop');
    expect(f.announcer.message).toBe('Recording started');
    await f.stop(true);
  });

  it('ignores Record while Reload and record is pending', async () => {
    const reloaded = Promise.withResolvers<boolean>();
    const host = Object.assign(makeHost(), { reloadAndRecord: mock((_cfg: unknown) => reloaded.promise) });
    const f = await render({ host });
    const pending = f.tab.reloadAndProfile();
    await settle();
    recordBtn(f.appHost).click();
    void f.tab.reloadAndProfile();
    await settle();
    reloaded.resolve(true);
    await pending;
    await settle();
    expect(host.startProfiling).not.toHaveBeenCalled();
    expect(host.reloadAndRecord).toHaveBeenCalledTimes(1);
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Stop');
    await f.stop(true);
  });

  it('lets Record start again after a failed start', async () => {
    const host = makeHost();
    host.startProfiling.mockImplementationOnce(async () => ({ error: 'boom' }));
    const f = await render({ host });
    recordBtn(f.appHost).click();
    await settle();
    recordBtn(f.appHost).click();
    await settle();
    expect(host.startProfiling).toHaveBeenCalledTimes(2);
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Stop');
    await f.stop(true);
  });

  it('says when nothing was recorded', async () => {
    const f = await shown(snapshot([]));
    expect(text(f.appHost)).toContain('Nothing was recorded. Use the app while recording.');
    expect(NOTHING_RECORDED).toBe('Nothing was recorded. Use the app while recording.');
    expect(activities(f.appHost)).toHaveLength(0);
    expect(button(f.appHost, 'Waterfall')).toBeUndefined();
    await f.stop(true);
  });

  it('records on Aurelia 1 and lists only the row types the shown activity has', async () => {
    const v1 = snapshot([
      activity(0, 100, 400, 'Navigation to /users/1', [
        span(1, 'navigation', 100, 400, null, { label: '/users/1' }),
        span(2, 'router-hook', 110, 300, 1, { label: 'activate' }),
        span(3, 'request', 111, 290, 2, { label: 'GET /api/users/1', request: request({ by: { spanId: 2, how: 'in' } }) }),
        span(4, 'activate', 310, 320, 1, UD),
        span(5, 'hook', 311, 312, 4, { ...UD, label: 'bind' }),
      ], { trigger: { kind: 'navigation', text: 'Navigation to /users/1' } }),
    ]);
    const f = await render({ host: makeHost(v1), shell: makeShell({ status: { version: 1 } }) });
    expect(f.appHost.querySelector('.notice-title')).toBeNull();
    recordBtn(f.appHost)!.click();
    await settle();
    expect(f.host.startProfiling).toHaveBeenCalledTimes(1);
    recordBtn(f.appHost)!.click();
    await settle();
    const legend = f.appHost.querySelector('[role="toolbar"][aria-label="Row types"]')!;
    expect([...legend.querySelectorAll('button')].map((b) => b.querySelector('.btn-text')!.textContent)).toEqual(['Navigation', 'Components', 'Hooks', 'Router hooks', 'Requests']);
    expect(legend.querySelector('.wf-key')).toBeNull();
    await f.stop(true);
  });

  it('toggles recording with Ctrl+E only while the tab is shown', async () => {
    const f = await render();
    f.appHost.querySelector('.tab-panel')!.setAttribute('hidden', '');
    key(window as unknown as Element, 'e', { ctrlKey: true });
    await settle();
    expect(f.host.startProfiling).not.toHaveBeenCalled();
    f.appHost.querySelector('.tab-panel')!.removeAttribute('hidden');
    key(window as unknown as Element, 'e', { ctrlKey: true });
    await settle();
    expect(f.host.startProfiling).toHaveBeenCalledTimes(1);
    await f.stop(true);
  });

  it('keeps the shortcuts it runs away from the DevTools keyboard forwarder on document', async () => {
    const forwarded: string[] = [];
    const forwarder = (event: KeyboardEvent) => forwarded.push(event.key);
    document.addEventListener('keydown', forwarder);
    const f = await render();
    try {
      key(document.body, 'e', { ctrlKey: true });
      key(document.body, 'f', { ctrlKey: true });
      key(document.body, 'g', { ctrlKey: true });
      await settle();
      expect(f.host.startProfiling).toHaveBeenCalledTimes(1);
      expect(forwarded).toEqual(['f', 'g']);
    } finally {
      document.removeEventListener('keydown', forwarder);
      await f.stop(true);
    }
  });

  it('clears the profile with Clear and with Ctrl+L', async () => {
    const f = await shown();
    button(f.appHost, 'Clear').click();
    await settle();
    expect(activities(f.appHost)).toHaveLength(0);
    expect(text(f.appHost)).toContain(EMPTY_TEXT);
    await recordAndStop(f);
    key(window as unknown as Element, 'l', { ctrlKey: true });
    await settle();
    expect(activities(f.appHost)).toHaveLength(0);
    await f.stop(true);
  });
});

describe('profiler-tab activities', () => {
  it('names every activity, ends with Other requests and selects the longest', async () => {
    const f = await shown();
    expect(activities(f.appHost).map((o) => o.getAttribute('aria-label'))).toEqual([
      'click → increment(), 9.0 ms',
      'Navigation to /users/1, 412 ms',
      'user-card activate, 30 ms, cut at 30 s',
      'Other requests (3)',
    ]);
    expect(activities(f.appHost).filter((o) => o.getAttribute('aria-selected') === 'true').map((o) => o.getAttribute('aria-label'))).toEqual(['Navigation to /users/1, 412 ms']);
    expect(f.announcer.message).toBe('Recording stopped, 3 activities');
    const split = f.appHost.querySelector('.profiler-main .split')!;
    expect(split.querySelector('.split-start [role="listbox"]')!.getAttribute('aria-label')).toBe('Activities');
    expect(split.querySelector('.split-separator')!.getAttribute('aria-label')).toBe('Resize activity list');
    expect(split.querySelector('.split-end .profiler-view')).not.toBeNull();
    await f.stop(true);
  });

  it('selects the first row of the longest activity after Stop', async () => {
    const f = await shown();
    expect(rows(f.appHost)[0].getAttribute('aria-selected')).toBe('true');
    expect(detail(f.appHost)).toEqual(['Navigation to /users/1 · 412 ms · ended']);
    await f.stop(true);
  });

  const SLOW_PANEL = { componentId: 'aui-7', name: 'slow-panel' };
  const FROZEN = snapshot(
    [
      activity(0, 0, 989, 'click → load()', [span(1, 'hook', 0, 989, null, { ...SLOW_PANEL, label: 'attaching', waiting: 987 })]),
      activity(1, 400, 1000, 'click → freeze()', [
        span(2, 'activate', 400, 402, null, { componentId: 'aui-3', name: 'user-card' }),
        span(3, 'update', 402, 701, null, { componentId: 'aui-1', name: 'app', count: 1, label: 'updates' }),
        span(4, 'hook', 990, 1000, null, { ...SLOW_PANEL, label: 'binding', waiting: 10 }),
      ]),
    ],
    [span(20, 'request', 700, 1000, null, { label: 'GET /poll', request: request() })]
  );
  const chosen = (root: Element) => [...activities(root), ...rows(root)].filter((o) => o.getAttribute('aria-selected') === 'true').map((o) => o.getAttribute('aria-label'));

  it('selects the click that worked after Stop, not the timer that waited, and in it the longest row', async () => {
    const f = await shown(FROZEN);
    expect(chosen(f.appHost)).toEqual(['click → freeze(), 600 ms', 'app: 1 update, 299 ms']);
    await f.stop(true);
  });

  it('selects the long frame unless a row worked as long, whatever only waited longer', async () => {
    const frozen = { ...FROZEN.activities[0], frames: [{ start: 300, duration: 301, blocking: 250 }] };
    const f = await shown(snapshot([frozen]));
    expect(chosen(f.appHost)).toEqual(['click → load(), 989 ms', 'Long frame, 301 ms']);
    await f.stop(true);
  });

  it('says in the detail, title and name of a row that it still waited at Stop', async () => {
    const f = await shown(FROZEN);
    const titles = () => rows(f.appHost).map((r) => r.querySelector('.wf-name')!.getAttribute('title'));
    expect(titles()).toEqual(['user-card activate', 'app: 1 update', 'slow-panel binding() · still waiting at Stop']);
    expect(rowNames(f.appHost)[2]).toBe('slow-panel binding(), 10 ms, waiting 10 ms, still waiting at Stop');
    await click(row(f.appHost, 'slow-panel'));
    expect(detail(f.appHost)).toEqual(['slow-panel · binding() · 10 ms · waiting 10 ms · still waiting at Stop']);
    await click(activities(f.appHost).at(-1)!);
    expect(titles()).toEqual(['GET /poll · still waiting at Stop']);
    expect(detail(f.appHost)[0]).toMatch(/^GET \/poll · .* · still waiting at Stop$/);
    await f.stop(true);
  });

  it('does not say that an unfinished navigation ended', async () => {
    const f = await shown(snapshot([activity(0, 100, 1000, 'Navigation to /users/1', [span(1, 'navigation', 100, 1000, null, { label: '/users/1' })])]));
    expect(detail(f.appHost)).toEqual(['Navigation to /users/1 · 900 ms · still waiting at Stop']);
    await f.stop(true);
  });

  it('draws the longest row of a large activity and scrolls to it', async () => {
    const scrolled = spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => {});
    const many = Array.from({ length: 1200 }, (_, i) => span(i + 1, 'update', i, i + (i === 1100 ? 50 : 1), null, { componentId: 'aui-1', name: `row-${i}`, count: 1, label: 'updates' }));
    const f = await shown(snapshot([activity(0, 0, 1200, 'click → fill()', many)]));
    await settle();
    expect(chosen(f.appHost)).toEqual(['click → fill(), 1,200 ms', 'row-1100: 1 update, 50 ms']);
    expect(rows(f.appHost).length).toBe(1101);
    expect((scrolled.mock.contexts.at(-1) as Element).id).toBe('wf-row-1101');
    await f.stop(true);
  });

  it('moves with Up, Down, Home and End', async () => {
    const f = await shown();
    const selected = () => activities(f.appHost).findIndex((o) => o.getAttribute('aria-selected') === 'true');
    key(activities(f.appHost)[1], 'ArrowDown');
    await settle();
    expect(selected()).toBe(2);
    key(activities(f.appHost)[2], 'Home');
    await settle();
    expect(allActivities(f.appHost).getAttribute('aria-selected')).toBe('true');
    key(allActivities(f.appHost), 'ArrowDown');
    await settle();
    expect(selected()).toBe(0);
    key(activities(f.appHost)[0], 'End');
    await settle();
    expect(selected()).toBe(3);
    expect(rowNames(f.appHost)).toEqual(['GET /poll, 10 ms', 'POST /log, 5.0 ms', 'GET /cdn.js, 40 ms']);
    key(activities(f.appHost)[3], 'ArrowUp');
    await settle();
    expect(selected()).toBe(2);
    await f.stop(true);
  });
});

describe('profiler-tab waterfall', () => {
  it('draws one tree item per span in start order, nested by parent, with one tab stop', async () => {
    const f = await shown();
    expect(rowNames(f.appHost)).toEqual([
      'Navigation to /users/1, 412 ms',
      'user-detail activate, 390 ms',
      'user-detail template compiled, 3.2 ms',
      'user-detail loading(), 212 ms, waiting 208 ms',
      'GET /users/1.json, 180 ms',
      'user-detail binding(), 1.0 ms',
      'user-detail rendered, 1.1 ms',
      'user-card activate, 4.0 ms',
    ]);
    expect(rows(f.appHost).map((r) => r.getAttribute('aria-level'))).toEqual(['1', '2', '3', '3', '4', '3', '3', '3']);
    expect(rows(f.appHost).map((r) => r.getAttribute('aria-expanded'))).toEqual(['true', 'true', null, 'true', null, null, null, null]);
    expect(rows(f.appHost).filter((r) => r.getAttribute('tabindex') === '0')).toHaveLength(1);
    expect(row(f.appHost, 'user-detail loading()').querySelectorAll('.wf-wait')).toHaveLength(1);
    expect(row(f.appHost, 'user-detail binding()').querySelectorAll('.wf-wait')).toHaveLength(0);
    expect(row(f.appHost, 'GET /users/1.json').classList.contains('wf-request')).toBe(true);
    expect(rows(f.appHost).slice(0, 3).map((r) => r.querySelector('.wf-name .wf-ms')!.textContent)).toEqual(['412 ms', '390 ms', '3.2 ms']);
    expect(row(f.appHost, 'user-detail loading()').querySelector('.wf-label')!.textContent).toBe('user-detail loading()');
    await f.stop(true);
  });

  it('goes from an activity to its row and to the details with Enter and back with Esc', async () => {
    const f = await shown();
    document.body.appendChild(f.appHost);
    const act = activities(f.appHost)[1];
    expect(await enterAndLeave(act, f.appHost.querySelector('.profiler-view')!)).toEqual([true, true]);
    expect(await enterAndLeave(rows(f.appHost)[1], f.appHost.querySelector('.profiler-detail')!)).toEqual([true, true]);
    await click(button(f.appHost, 'Ranked'));
    expect(await enterAndLeave(ranked(f.appHost)[0], f.appHost.querySelector('.profiler-detail')!)).toEqual([true, true]);
    await f.stop(true);
  });

  it('opens every closed row with *', async () => {
    const f = await shown();
    const all = rows(f.appHost).length;
    for (const at of [1, 0]) {
      rows(f.appHost)[at].focus();
      await settle();
      key(rows(f.appHost)[at], 'ArrowLeft');
      await settle();
    }
    expect(rows(f.appHost)).toHaveLength(1);
    key(rows(f.appHost)[0], '*');
    await settle();
    expect(rows(f.appHost)).toHaveLength(all);
    await f.stop(true);
  });

  it('collapses with Left, expands with Right, goes to the parent and selects with Enter', async () => {
    const f = await shown();
    key(rows(f.appHost)[0], 'ArrowDown');
    await settle();
    key(rows(f.appHost)[1], 'ArrowLeft');
    await settle();
    expect(rows(f.appHost)[1].getAttribute('aria-expanded')).toBe('false');
    expect(rows(f.appHost)).toHaveLength(2);
    key(rows(f.appHost)[1], 'ArrowRight');
    await settle();
    expect(rows(f.appHost)[1].getAttribute('aria-expanded')).toBe('true');
    expect(rows(f.appHost)).toHaveLength(8);
    key(rows(f.appHost)[1], 'ArrowRight');
    await settle();
    expect(rows(f.appHost)[2].getAttribute('tabindex')).toBe('0');
    key(rows(f.appHost)[2], 'ArrowLeft');
    await settle();
    expect(rows(f.appHost)[1].getAttribute('tabindex')).toBe('0');
    key(rows(f.appHost)[1], 'Enter');
    await settle();
    expect(rows(f.appHost)[1].getAttribute('aria-selected')).toBe('true');
    expect(detail(f.appHost)).toEqual(['user-detail · activate · 390 ms · own 386 ms · Aurelia 169 ms', 'loading() waits for GET /users/1.json']);
    await f.stop(true);
  });

  it('prevents the default of every key a Waterfall row uses, and of no other', async () => {
    const f = await shown();
    const prevented = async (k: string, init: KeyboardEventInit = {}) => {
      const used = !key(f.appHost.querySelector('.wf-row[tabindex="0"]')!, k, init);
      await settle();
      return used;
    };
    const used: string[] = [];
    for (const k of ['ArrowDown', 'ArrowUp', 'End', 'Home', 'PageDown', 'PageUp', 'ArrowLeft', 'ArrowRight', '*', ' ', 'Enter', '+', '-', '0']) if (await prevented(k)) used.push(k);
    expect(used).toEqual(['ArrowDown', 'ArrowUp', 'End', 'Home', 'PageDown', 'PageUp', 'ArrowLeft', 'ArrowRight', '*', ' ', 'Enter', '+', '-', '0']);
    expect([await prevented('Tab'), await prevented('x'), await prevented('ArrowDown', { altKey: true })]).toEqual([false, false, false]);
    await f.stop(true);
  });

  it('renders no row-type chips for fewer than two row types', async () => {
    const f = await shown(snapshot([activity(0, 600, 630, 'user-card activate', [span(40, 'activate', 600, 630, null, { componentId: 'aui-3', name: 'user-card' })])]));
    expect(f.appHost.querySelectorAll('.wf-legend .layer-chip')).toHaveLength(0);
    await f.stop(true);
  });

  it('keeps a single row-type chip while that type is hidden', () => {
    const waterfall = new ProfilerWaterfall();
    waterfall.spans = [span(40, 'activate', 600, 630, null, { componentId: 'aui-3', name: 'user-card' })];
    waterfall.hidden = { component: true };
    expect(waterfall.legend.map((entry) => [entry.word, entry.pressed])).toEqual([['Components', false]]);
  });

  it('hides a row type from the legend and keeps Waiting as a plain key', async () => {
    const f = await shown();
    const legend = f.appHost.querySelector('[role="toolbar"][aria-label="Row types"]')!;
    expect([...legend.querySelectorAll('button')].map((b) => b.querySelector('.btn-text')!.textContent)).toEqual(['Navigation', 'Components', 'Hooks', 'Router hooks', 'Requests', 'Templates']);
    expect(legend.querySelector('.chip-check')).toBeNull();
    expect(text(legend)).toContain('Waiting');
    expect(button(f.appHost, 'Waiting')).toBeUndefined();
    expect([...legend.querySelectorAll('button')].filter((b) => b.querySelector('.wf-swatch'))).toHaveLength(0);
    expect(button(f.appHost, 'Components').classList.contains('wf-component')).toBe(true);
    expect(button(f.appHost, 'Requests').classList.contains('wf-request')).toBe(true);
    expect([...legend.children].map((c) => c.tagName === 'BUTTON' ? 'chip' : c.className)).toEqual(['chip', 'chip', 'chip', 'chip', 'chip', 'chip', 'wf-key']);
    expect(row(f.appHost, 'user-detail loading()').querySelector('.wf-wait')!.getAttribute('title')).toBe('Waiting');
    button(f.appHost, 'Requests').click();
    await settle();
    expect(button(f.appHost, 'Requests').getAttribute('aria-pressed')).toBe('false');
    expect(rows(f.appHost).filter((r) => r.classList.contains('wf-request'))).toHaveLength(0);
    button(f.appHost, 'Components').click();
    await settle();
    expect(row(f.appHost, 'user-detail loading()').getAttribute('aria-level')).toBe('2');
    await f.stop(true);
  });

  it('reads a tiny span as "<0.1 ms" and starts the ruler at "0 ms"', async () => {
    const f = await shown(snapshot([activity(0, 0, 100, 'click', [span(1, 'router-hook', 10, 10.03, null, { ...UD, label: 'loading' })])]));
    expect(row(f.appHost, 'user-detail loading()').getAttribute('aria-label')).toContain('<0.1 ms');
    expect(f.appHost.querySelector('.wf-tick')!.textContent!.trim()).toBe('0 ms');
    await f.stop(true);
  });

  it('reads a span measured as 0 as "<0.1 ms", not "0 ms"', async () => {
    const f = await shown(snapshot([activity(0, 0, 100, 'click', [span(1, 'router-hook', 10, 10, null, { ...UD, label: 'loading' })])]));
    const r = row(f.appHost, 'user-detail loading()');
    expect(r.getAttribute('aria-label')).toContain('<0.1 ms');
    expect(r.getAttribute('aria-label')).not.toContain(' 0 ms');
    await f.stop(true);
  });

  it('zooms by two with the buttons and the + - 0 keys, and Fit shows the whole activity', async () => {
    const f = await shown();
    expect(ticks(f.appHost)).toBe(5);
    button(f.appHost, 'Zoom in').click();
    await settle();
    expect(ticks(f.appHost)).toBe(9);
    key(rows(f.appHost)[0], '+');
    key(rows(f.appHost)[0], '+');
    await settle();
    expect(ticks(f.appHost)).toBe(21);
    key(rows(f.appHost)[0], '-');
    key(rows(f.appHost)[0], '-');
    await settle();
    expect(ticks(f.appHost)).toBe(9);
    button(f.appHost, 'Fit').click();
    await settle();
    expect(ticks(f.appHost)).toBe(5);
    expect(button(f.appHost, 'Zoom out').disabled).toBe(true);
    key(rows(f.appHost)[0], '+');
    key(rows(f.appHost)[0], '0');
    await settle();
    expect(ticks(f.appHost)).toBe(5);
    expect(rows(f.appHost)[0].getAttribute('aria-selected')).toBe('true');
    await f.stop(true);
  });

  it('puts the Row types bar and the zoom buttons above the tree, and none in Ranked', async () => {
    const f = await shown();
    const order = [...f.appHost.querySelectorAll('[role="toolbar"][aria-label="Row types"], [role="group"][aria-label="Zoom"], [role="tree"][aria-label="Waterfall"]')].map((el) => el.getAttribute('aria-label'));
    expect(order).toEqual(['Row types', 'Zoom', 'Waterfall']);
    expect(controlNames(f.appHost, '[role="group"][aria-label="Zoom"]')).toEqual(['Zoom out', 'Zoom in', 'Fit']);
    expect(['Zoom in', 'Zoom out', 'Fit'].map((name) => button(f.appHost, name).textContent!.trim())).toEqual(['', '', 'Fit']);
    button(f.appHost, 'Ranked').click();
    await settle();
    expect(f.appHost.querySelectorAll('[aria-label="Row types"], [aria-label="Zoom"]')).toHaveLength(0);
    await f.stop(true);
  });

  it('names the wheel in the zoom titles, with Cmd on macOS', async () => {
    let f = await shown();
    expect([button(f.appHost, 'Zoom in').title, button(f.appHost, 'Zoom out').title, button(f.appHost, 'Fit').title]).toEqual(['Zoom in (+, or Ctrl+wheel)', 'Zoom out (-, or Ctrl+wheel)', 'Show the whole activity (0)']);
    await f.stop(true);
    const platform = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(navigator), 'platform');
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel', configurable: true });
    try {
      f = await shown();
      expect(button(f.appHost, 'Zoom in').title).toBe('Zoom in (+, or Cmd+wheel)');
      await f.stop(true);
    } finally {
      delete (navigator as { platform?: string }).platform;
      if (platform && !Object.getOwnPropertyDescriptor(navigator, 'platform')) Object.defineProperty(Object.getPrototypeOf(navigator), 'platform', platform);
    }
  });

  describe('wheel zoom', () => {
    const wheel = (target: Element, init: WheelEventInit) => {
      const event = new WheelEvent('wheel', { bubbles: true, cancelable: true, ...init });
      // happy-dom's WheelEvent drops the MouseEvent fields
      for (const name of ['ctrlKey', 'metaKey', 'clientX'] as const) Object.defineProperty(event, name, { value: init[name] ?? (name === 'clientX' ? 0 : false) });
      target.dispatchEvent(event);
      return event;
    };
    const frame = () => new Promise((r) => requestAnimationFrame(() => r(null)));
    async function wheelSetup() {
      const f = await shown();
      const scroller = f.appHost.querySelector('.wf-scroll') as HTMLElement;
      const track = f.appHost.querySelector('.wf-ruler .wf-track') as HTMLElement;
      track.getBoundingClientRect = () => ({ left: 100, width: 412, right: 512, top: 0, bottom: 20, height: 20, x: 100, y: 0, toJSON() {} }) as DOMRect;
      scroller.scrollLeft = 0;
      const waterfall = (f.appHost.querySelector('profiler-waterfall') as HTMLElement & { $au: { 'au:resource:custom-element': { viewModel: ProfilerWaterfall } } }).$au['au:resource:custom-element'].viewModel;
      return { f, scroller, waterfall };
    }

    it('zooms around the time under the pointer with Ctrl+wheel and keeps the page from scrolling', async () => {
      const { f, scroller, waterfall } = await wheelSetup();
      const event = wheel(scroller, { ctrlKey: true, deltaY: -100, clientX: 400 });
      expect(event.defaultPrevented).toBe(true);
      await frame();
      await settle();
      expect(waterfall.zoom).toBeCloseTo(1.25, 5);
      const trackLeft = 100 - scroller.scrollLeft;
      expect(Math.abs(trackLeft + (300 / 412) * 412 * 1.25 - 400)).toBeLessThan(1);
      await f.stop(true);
    });

    it('zooms with Meta+wheel, counts lines as 40 px, stays within 1 to 64 and redraws once per frame', async () => {
      const { f, scroller, waterfall } = await wheelSetup();
      const raf = spyOn(globalThis, 'requestAnimationFrame');
      wheel(scroller, { metaKey: true, deltaY: -5, deltaMode: 1, clientX: 100 });
      wheel(scroller, { metaKey: true, deltaY: -5, deltaMode: 1, clientX: 100 });
      expect(raf).toHaveBeenCalledTimes(1);
      raf.mockRestore();
      await frame();
      await settle();
      expect(waterfall.zoom).toBeCloseTo(1.25 ** 4, 5);
      wheel(scroller, { ctrlKey: true, deltaY: -10000, clientX: 100 });
      await frame();
      expect(waterfall.zoom).toBe(64);
      wheel(scroller, { ctrlKey: true, deltaY: 10000, clientX: 100 });
      await frame();
      expect(waterfall.zoom).toBe(1);
      await f.stop(true);
    });

    const point = (target: Element, type: string, clientX: number, button = 0) => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(event, { clientX, button, pointerId: 1 });
      target.dispatchEvent(event);
    };
    const drag = (track: Element, from: number, to: number) => {
      point(track, 'pointerdown', from);
      point(track, 'pointermove', to);
      point(track, 'pointerup', to);
    };
    const band = (root: Element) => root.querySelector('.wf-band') as HTMLElement;

    it('zooms to a range dragged on the ruler with its start at the left edge, and clears the band', async () => {
      const { f, scroller, waterfall } = await wheelSetup();
      const track = f.appHost.querySelector('.wf-ruler .wf-track') as HTMLElement;
      expect(track.title).toBe('Drag to zoom to a range');
      point(track, 'pointerdown', 203);
      point(track, 'pointermove', 306);
      await settle();
      expect(band(f.appHost).style.display).not.toBe('none');
      expect([band(f.appHost).style.left, band(f.appHost).style.width]).toEqual(['25.000%', '25.000%']);
      point(track, 'pointerup', 306);
      await settle();
      expect(waterfall.zoom).toBeCloseTo(4, 5);
      expect(scroller.scrollLeft).toBeCloseTo(412, 0);
      expect(band(f.appHost).style.display).toBe('none');
      await f.stop(true);
    });

    it('stops a drag zoom at 64 and ignores a short drag and Esc', async () => {
      const { f, scroller, waterfall } = await wheelSetup();
      const track = f.appHost.querySelector('.wf-ruler .wf-track') as HTMLElement;
      drag(track, 306, 303);
      await settle();
      expect(waterfall.zoom).toBe(1);
      point(track, 'pointerdown', 203);
      point(track, 'pointermove', 306);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      point(track, 'pointerup', 306);
      await settle();
      expect(waterfall.zoom).toBe(1);
      expect(band(f.appHost).style.display).toBe('none');
      waterfall.zoom = 32;
      await settle();
      const wide = { left: 100, width: 412 * 32, right: 100 + 412 * 32, top: 0, bottom: 20, height: 20, x: 100, y: 0, toJSON() {} } as DOMRect;
      track.getBoundingClientRect = () => wide;
      drag(track, 200, 303);
      await settle();
      expect(waterfall.zoom).toBe(64);
      expect(scroller.scrollLeft).toBeCloseTo(200, 0);
      await f.stop(true);
    });

    it('leaves a plain wheel to scrolling', async () => {
      const { f, scroller, waterfall } = await wheelSetup();
      const event = wheel(scroller, { deltaY: -100, clientX: 400 });
      await frame();
      expect(event.defaultPrevented).toBe(false);
      expect(waterfall.zoom).toBe(1);
      await f.stop(true);
    });
  });

  it('draws 1,000 rows of a large activity, then 500 more', async () => {
    const many = Array.from({ length: 1500 }, (_, i) => span(i + 1, 'update', i, i + 1, null, { componentId: `aui-${i}`, name: `c${i}`, count: 1 }));
    const f = await shown(snapshot([activity(0, 0, 1500, 'Updates', many)]));
    expect(rows(f.appHost)).toHaveLength(1000);
    button(f.appHost, 'Show 500 more').click();
    await settle();
    expect(rows(f.appHost)).toHaveLength(1500);
    expect(button(f.appHost, 'Show 500 more')).toBeUndefined();
    await f.stop(true);
  });
});

describe('profiler-tab detail', () => {
  const lines: Array<[string, string[]]> = [
    ['user-detail loading()', ['user-detail · loading() · 212 ms · own 4.0 ms · waiting 208 ms', 'waits for GET /users/1.json (177 ms)']],
    ['user-detail template compiled', ['user-detail template compiled · 3.2 ms · first use only']],
    ['user-detail rendered', ['user-detail rendered · 1.1 ms']],
    ['user-card activate', ['user-card · activate · 4.0 ms · own 4.0 ms · Aurelia 4.0 ms · parent user-detail']],
    ['GET /users/1.json', ['GET /users/1.json · 200 · 180 ms · started in user-detail loading()', 'http://localhost:4173/users/1.json', 'connect 12 ms · waiting for server 150 ms · download 3.0 ms']],
  ];
  for (const [name, expected] of lines) {
    it(`describes the ${name} row`, async () => {
      const f = await shown();
      await click(row(f.appHost, name));
      expect(detail(f.appHost)).toEqual(expected);
      await f.stop(true);
    });
  }

  it('says how long updates ran inside an activation or a hook', async () => {
    const act = span(40, 'activate', 0, 12, null, { componentId: 'aui-4', name: 'profile-card', label: 'activate', ownUpdates: 5 });
    const hook = span(41, 'hook', 1, 4, 40, { componentId: 'aui-4', name: 'profile-card', label: 'bound', ownUpdates: 2 });
    const f = await shown(snapshot([activity(0, 0, 12, 'profile-card activate', [act, hook])]));
    await click(row(f.appHost, 'profile-card activate'));
    expect(detail(f.appHost)).toEqual(['profile-card · activate · 12 ms · own 5.0 ms · Aurelia 4.0 ms · updates inside 5.0 ms']);
    await click(row(f.appHost, 'profile-card bound()'));
    expect(detail(f.appHost)).toEqual(['profile-card · bound() · 3.0 ms · own 1.0 ms · updates inside 2.0 ms']);
    await f.stop(true);
  });

  it('draws a read segment ending at the read end and says how long the body read took', async () => {
    const loading = span(1, 'router-hook', 0, 40, null, { componentId: 'aui-1', name: 'user-detail', label: 'loading' });
    const read = span(2, 'request', 0, 40, 1, { label: 'GET /big.json', request: request({ url: 'http://localhost/big.json', by: { spanId: 1, how: 'in' }, read: { start: 30, end: 40 } }) });
    const f = await shown(snapshot([activity(0, 0, 40, 'Navigation to /big', [loading, read])]));
    const bar = row(f.appHost, 'GET /big.json').querySelector('.wf-read') as HTMLElement | null;
    expect(bar?.style.width).toBe('25.000%');
    expect(row(f.appHost, 'GET /big.json').getAttribute('aria-label')).toBe('GET /big.json, 40 ms, read 10 ms');
    expect(row(f.appHost, 'user-detail loading()').querySelectorAll('.wf-read')).toHaveLength(0);
    expect(text(f.appHost.querySelector('.wf-legend')!)).toContain('Reading the body');
    expect(f.appHost.querySelector('.wf-legend')!.lastElementChild!.textContent).toBe('Reading the body');
    await click(row(f.appHost, 'GET /big.json'));
    expect(detail(f.appHost)[0]).toBe('GET /big.json · 200 · 40 ms · started in user-detail loading() · read 10 ms');
    await f.stop(true);
  });

  it('describes binding updates and a cancelled or failed navigation', async () => {
    const nav = (error?: string) => activity(0, 0, 5, 'Navigation to /x', [span(1, 'navigation', 0, 5, null, { label: '/x', ...(error ? { error } : {}) })]);
    let f = await shown(snapshot([activity(0, 0, 9, 'click → increment()', [span(30, 'update', 2, 3, null, { componentId: 'aui-4', name: 'counter', count: 1 })])]));
    await click(rows(f.appHost)[0]);
    expect(detail(f.appHost)).toEqual(['counter · 1 binding update · 1.0 ms']);
    await f.stop(true);
    const bindings = [{ expression: 'user.name', target: 'textContent', count: 120, time: 4.2 }, { expression: 'count', count: 1, time: 0.1 }];
    f = await shown(snapshot([activity(0, 0, 9, 'click → increment()', [span(30, 'update', 2, 7, null, { componentId: 'aui-4', name: 'counter', count: 121, bindings, moreBindings: 2 })])]));
    await click(rows(f.appHost)[0]);
    expect(detail(f.appHost)).toEqual(['counter · 121 binding updates · 5.0 ms', 'user.name in textContent · 120 times · 4.2 ms', 'count · 1 time · 0.1 ms', 'and 2 more']);
    expect(controlNames(f.appHost, '.detail-actions')).toEqual(['Select in Components', 'Show in Timeline: click → increment()']);
    await f.stop(true);
    f = await shown(snapshot([nav('cancelled')]));
    expect(detail(f.appHost)).toEqual(['Navigation to /x · 5.0 ms · cancelled']);
    await f.stop(true);
    f = await shown(snapshot([nav('Not found')]));
    expect(detail(f.appHost)).toEqual(['Navigation to /x · 5.0 ms · failed: Not found']);
    await f.stop(true);
  });

  it('lists at most three waited-for requests, then how many more, and never a probably started one', async () => {
    const hook = span(1, 'router-hook', 0, 2000, null, { ...UD, label: 'loading', waiting: 1900 });
    const req = (id: number, end: number, how: 'in' | 'probably' = 'in') => span(id, 'request', 10, end, 1, { label: `GET /r${id}`, request: request({ url: `http://localhost/r${id}`, by: { spanId: 1, how } }) });
    const f = await shown(snapshot([activity(0, 0, 2000, 'Navigation to /x', [hook, req(2, 2000), req(3, 1500), req(4, 1000), req(5, 500), req(6, 2000, 'probably'), req(7, 90)])]));
    await click(row(f.appHost, 'user-detail loading()'));
    expect(detail(f.appHost).slice(1)).toEqual(['waits for GET /r2 (1,900 ms)', 'waits for GET /r3 (1,400 ms)', 'waits for GET /r4 (900 ms)', 'and 1 more']);
    await f.stop(true);
  });

  it('repeats the longest wait in the activation when the router hook sits under the navigation', async () => {
    const spans = [
      span(1, 'navigation', 0, 300, null, { label: '/users/1' }),
      span(2, 'router-hook', 0, 200, 1, { ...UD, label: 'loading', waiting: 190 }),
      span(3, 'request', 5, 200, 2, { label: 'GET /users/1.json', request: request({ by: { spanId: 2, how: 'in' } }) }),
      span(4, 'activate', 210, 300, 1, UD),
    ];
    const f = await shown(snapshot([activity(0, 0, 300, 'Navigation to /users/1', spans)]));
    await click(row(f.appHost, 'user-detail activate'));
    expect(detail(f.appHost)[1]).toBe('loading() waits for GET /users/1.json');
    await f.stop(true);
  });

  it('says probably, not started by a hook, failed, headers only and hidden timing', async () => {
    const probably = span(9, 'request', 120, 130, 4, { label: 'GET /p', request: request({ url: 'http://localhost/p', by: { spanId: 4, how: 'probably' } }) });
    const f = await shown(snapshot([activity(0, 100, 512, 'Navigation to /users/1', [...NAV_SPANS, probably])], OTHER));
    await click(row(f.appHost, 'GET /p'));
    expect(detail(f.appHost)[0]).toBe('GET /p · 200 · 10 ms · probably started by user-detail loading() (it was waiting at the time)');
    await click(activities(f.appHost)[1]);
    await click(rows(f.appHost)[0]);
    expect(detail(f.appHost)).toEqual(['GET /poll · 200 · 10 ms · not started by a component hook · time until the response headers arrived', 'http://localhost:4173/poll']);
    await click(rows(f.appHost)[1]);
    expect(detail(f.appHost)[0]).toBe('POST /log · failed · 5.0 ms · not started by a component hook');
    await click(rows(f.appHost)[2]);
    expect(detail(f.appHost)).toEqual(['GET /cdn.js · 200 · 40 ms · not started by a component hook', 'http://cdn.test/cdn.js', HIDDEN_TIMING]);
    expect(HIDDEN_TIMING).toBe('The server hides timing details (no Timing-Allow-Origin header).');
    await f.stop(true);
  });

  it('shows the selected row in a region under the waterfall, and a hint without a selection', async () => {
    const f = await shown();
    const region = f.appHost.querySelector('[role="region"][aria-label="Selected row"]')!;
    expect([...region.querySelectorAll('h2, h3, h4, .section-title')].map((h) => h.textContent!.trim())).not.toContain('Selected row');
    expect(text(region)).not.toContain('Selected row');
    const tree = f.appHost.querySelector('[role="tree"][aria-label="Waterfall"]')!;
    expect(tree.compareDocumentPosition(region) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(f.appHost.querySelector('.profiler-toolbar')!.textContent).not.toContain('Navigation to /users/1 ·');
    f.tab.selectedSpanId = null;
    await settle();
    expect(text(region)).toContain('Select a row to see its details.');
    await f.stop(true);
  });

  it('opens the detail with the row name as its heading and the actions beside it, then the muted line', async () => {
    const f = await shown();
    await click(row(f.appHost, 'user-detail loading()'));
    const region = f.appHost.querySelector('[role="region"][aria-label="Selected row"]')!;
    const order = [...region.querySelectorAll('h3, .detail-meta, .detail-actions, .profiler-detail-text')].map((e) => e.className || e.tagName);
    expect(order[0]).toBe('detail-name');
    expect(order.slice(1, 3)).toEqual(['detail-actions', 'detail-meta']);
    expect([region.querySelector('h3')!.textContent, region.querySelector('.detail-meta')!.textContent]).toEqual(['user-detail', 'loading() · 212 ms · own 4.0 ms · waiting 208 ms']);
    await f.stop(true);
  });

  it('copies the full URL and announces it', async () => {
    const writeText = mock(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const f = await shown();
    await click(row(f.appHost, 'GET /users/1.json'));
    expect(controlNames(f.appHost, '.detail-actions')).toEqual(['Show in Timeline: Navigation to /users/1', 'Copy URL']);
    button(f.appHost, 'Copy URL').click();
    await settle();
    expect(writeText).toHaveBeenCalledWith('http://localhost:4173/users/1.json');
    expect(f.announcer.message).toBe('Copied the URL');
    await f.stop(true);
  });

  it('opens a hook row in Sources and in the editor as the hook function', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const f = await shown();
    await click(row(f.appHost, 'user-detail loading()'));
    expect(controlNames(f.appHost, '.detail-actions')).toEqual(['Select in Components', 'Show in Timeline: Navigation to /users/1', 'Open user-detail.loading() in Sources', 'Open user-detail.loading() in editor']);
    f.appHost.querySelector<HTMLButtonElement>('button[aria-label="Open user-detail.loading() in Sources"]')!.click();
    await settle();
    expect(f.host.openLifecycleHook).toHaveBeenCalledWith('aui-2', 'loading');
    f.appHost.querySelector<HTMLButtonElement>('button[aria-label="Open user-detail.loading() in editor"]')!.click();
    await settle();
    expect((f.host.openInEditor.mock.calls[0] as unknown[])[0]).toEqual({ kind: 'lifecycle', id: 'aui-2', hook: 'loading', componentName: 'user-detail' });
    expect(button(f.appHost, 'Select in Components').title).toBe('Select user-detail in Components (Alt+C)');
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC', key: 'c', altKey: true, bubbles: true, cancelable: true }));
    expect(f.shell.selectComponent).toHaveBeenCalledWith('aui-2');
    await f.stop(true);
  });

  it('opens an activation row as its class and refuses a component no longer on the page', async () => {
    const host = makeHost();
    host.openInSources.mockResolvedValueOnce({ error: 'boom' });
    const f = await render({ host });
    await recordAndStop(f);
    await click(row(f.appHost, 'user-detail activate'));
    f.appHost.querySelector<HTMLButtonElement>('button[aria-label="Open user-detail in Sources"]')!.click();
    await settle();
    expect(host.openInSources).toHaveBeenCalledWith('aui-2');
    expect(f.announcer.message).toBe('Could not open user-detail in Sources: boom');
    await click(row(f.appHost, 'user-card activate'));
    const show = button(f.appHost, 'Select in Components');
    expect(show.getAttribute('aria-disabled')).toBe('true');
    expect(show.title).toBe('This component is no longer on the page.');
    show.click();
    expect(f.shell.selectComponent).not.toHaveBeenCalled();
    await f.stop(true);
  });
});

describe('profiler-tab ranked', () => {
  it('ranks components by own plus update time with Own time, Waiting and Requests', async () => {
    const f = await shown();
    button(f.appHost, 'Ranked').click();
    await settle();
    expect(text(f.appHost.querySelector('.ranked-head')!).trim()).toBe('Component Instances Start Updates Average Time Own time Waiting Requests');
    await click(button(f.appHost, 'By instance'));
    expect(text(f.appHost.querySelector('.ranked-head')!).trim()).toBe('Component Start Updates Average Time Own time Waiting Requests');
    expect(ranked(f.appHost).map((o) => o.getAttribute('aria-label'))).toEqual(['user-detail, time 178 ms, own 178 ms, waiting 208 ms, 1 request, waits for 1 request', 'user-card, time 4.0 ms, own 4.0 ms']);
    expect([...ranked(f.appHost)[1].querySelectorAll('.ranked-num')].map((c) => c.textContent)).toEqual(['240 ms', '–', '–', '4.0 ms', '4.0 ms', '–', '–']);
    key(ranked(f.appHost)[0], 'ArrowDown');
    await settle();
    expect(ranked(f.appHost)[1].getAttribute('aria-selected')).toBe('true');
    expect(detail(f.appHost)).toEqual(['user-card', 'user-card · activate · 4.0 ms · own 4.0 ms · Aurelia 4.0 ms · parent user-detail']);
    await f.stop(true);
  });
});


describe('profiler-tab ranked waits for', () => {
  it('says how many requests a component without an activation waited for', async () => {
    const hook = span(1, 'hook', 0, 100, null, { componentId: 'aui-9', name: 'poller', label: 'attached', waiting: 90 });
    const req = span(2, 'request', 5, 100, 1, { label: 'GET /p', request: request({ by: { spanId: 1, how: 'in' } }) });
    const f = await shown(snapshot([activity(0, 0, 100, 'poller attached', [hook, req])]));
    await click(button(f.appHost, 'Ranked'));
    expect(ranked(f.appHost)[0].getAttribute('aria-label')).toBe('poller, 1 instance, time 10 ms, own 10 ms, waiting 90 ms, 1 request, waits for 1 request');
    await click(button(f.appHost, 'By instance'));
    await click(ranked(f.appHost)[0]);
    expect(detail(f.appHost)).toEqual(['poller · waits for 1 request', 'Slowest step: attached(), 10 ms in 1 call']);
    expect(numbers(f.appHost)).toEqual(['Own time 10 ms', 'Waiting 90 ms', 'Requests 1']);
    await f.stop(true);
  });
});

describe('profiler-tab ranked own time in the Selected row', () => {
  it('shows the list own time as a key number, above the activation with its own time', async () => {
    const f = await shown(snapshot([activity(0, 0, 3, 'Navigation to /about', [
      span(1, 'navigation', 0, 3, null, { label: '/about' }),
      span(2, 'compile', 0.2, 0.4, 1, { componentId: 'aui-7', name: 'about-page' }),
      span(3, 'activate', 1, 1.4, 1, { componentId: 'aui-7', name: 'about-page' }),
    ])]));
    await click(button(f.appHost, 'Ranked'));
    await click(button(f.appHost, 'By instance'));
    expect(ranked(f.appHost)[0].querySelector('.ranked-own')!.textContent).toBe('0.6 ms');
    await click(ranked(f.appHost)[0]);
    expect(numbers(f.appHost)).toEqual(['Own time 0.6 ms']);
    expect(detail(f.appHost)).toEqual(['about-page', 'about-page · activate · 0.4 ms · own 0.4 ms · Aurelia 0.4 ms']);
    await f.stop(true);
  });
});

describe('profiler-tab ranked counts each component once', () => {
  const total = (option: HTMLElement) => option.querySelector<HTMLElement>('.ranked-total')!;
  const shownRanked = async (...spans: WaterfallSpan[]) => {
    const f = await shown(snapshot([activity(0, 0, 200, 'click → toggleSale()', spans)]));
    await click(button(f.appHost, 'Ranked'));
    return f;
  };
  const joined = (start: number, end: number, count: number) => span(1, 'update', start, end, null, { componentId: 'aui-1', name: 'app', count, label: 'updates' });
  const tag = span(2, 'activate', 4, 153, null, { componentId: 'aui-2', name: 'price-tag' });

  it('ranks the slow child first and says on Time when updates were joined', async () => {
    const f = await shownRanked(joined(0, 157, 3), tag);
    expect(ranked(f.appHost).map((o) => [o.querySelector('.ranked-name')!.textContent, total(o).textContent!.trim(), total(o).title])).toEqual([
      ['price-tag', '149 ms', ''],
      ['app', '8.0 ms', 'Approximate: several updates were joined.'],
    ]);
    await click(ranked(f.appHost)[0]);
    expect(share(f.appHost)).toBe('95 % of all component time in this activity');
    await f.stop(true);
  });

  it('has no title on Time for a single update', async () => {
    const f = await shownRanked(joined(0, 157, 1), tag);
    expect(ranked(f.appHost).map((o) => total(o).title)).toEqual(['', '']);
    await f.stop(true);
  });

  it('shows no share for a component that waited longer than it worked', async () => {
    const f = await shownRanked(span(1, 'activate', 0, 113, null, { componentId: 'aui-1', name: 'slow-panel', waiting: 101 }));
    await click(ranked(f.appHost)[0]);
    expect(numbers(f.appHost)).toEqual(['Own time 12 ms', 'Waiting 101 ms']);
    expect(share(f.appHost)).toBeUndefined();
    await f.stop(true);
  });
});

describe('profiler-tab from the slow component to its code', () => {
  const FRAME = { start: 0, duration: 160, blocking: 110 };
  /** `count` price-tags of `each` ms inside one update of app, nearly all of it in `hook` */
  const sale = (count: number, each: number, hook = 'binding', frame = FRAME, extra: WaterfallSpan[] = []) => {
    const tags = Array.from({ length: count }, (_, i) => {
      const tag = { componentId: `aui-${i + 10}`, name: 'price-tag' };
      const at = 2 + i * each;
      return [span(100 + i * 2, 'activate', at, at + each, null, tag), span(101 + i * 2, 'hook', at, at + each * 0.98, 100 + i * 2, { ...tag, label: hook })];
    }).flat();
    return snapshot([activity(0, 0, 157, 'click → toggleSale()', [span(1, 'update', 0, 157, null, { componentId: 'aui-1', name: 'app', count: 1, label: 'updates' }), ...tags, ...extra], { frames: [frame] })]);
  };
  const line = (root: Element) => root.querySelector('.profiler-most-time');
  const lineText = (root: Element) => line(root)?.textContent!.replace(/\s+/g, ' ').trim();
  const openLabels = (root: Element) => controlNames(root, '.detail-actions').filter((name) => name!.startsWith('Open '));
  const selectedRow = (root: Element) => ranked(root).filter((o) => o.getAttribute('aria-selected') === 'true').map((o) => o.getAttribute('aria-label')!.split(', time')[0]);

  it('names the component behind a long frame and opens its row in Ranked', async () => {
    const f = await shown(sale(30, 5));
    expect(lineText(f.appHost)).toBe('Most time in: price-tag, 150 ms in 30 instances, 147 ms of it in binding()');
    f.tab.filterText = 'long';
    await settle();
    await click(line(f.appHost)!.querySelector('button')!);
    for (let i = 0; i < 5; i++) await new Promise((done) => setTimeout(done));
    expect([f.tab.view, f.tab.filterText, selectedRow(f.appHost)]).toEqual(['ranked', '', ['price-tag, 30 instances']]);
    expect(document.activeElement?.id).toBe('profiler-ranked-name:price-tag');
    await f.stop(true);
  });

  it('says one instance in the singular, and has no line below half of the frame', async () => {
    const f = await shown(sale(1, 80));
    expect(lineText(f.appHost)).toBe('Most time in: price-tag, 80 ms in 1 instance, 78 ms of it in binding()');
    await f.stop(true);
    const g = await shown(sale(1, 78.5));
    expect(line(g.appHost) === null).toBe(true);
    await g.stop(true);
  });

  it('With By instance names the one instance without a count, and many together as a component', async () => {
    localStorage.setItem('au-devtools.profiler.group', 'false');
    const f = await shown(sale(1, 150));
    expect(lineText(f.appHost)).toBe('Most time in: price-tag, 150 ms, 147 ms of it in binding()');
    await click(line(f.appHost)!.querySelector('button')!);
    expect([f.tab.grouped, selectedRow(f.appHost)]).toEqual([false, ['price-tag']]);
    await f.stop(true);
    const g = await shown(sale(30, 5));
    expect(lineText(g.appHost)).toBe('Most time in: price-tag, 150 ms in 30 instances, 147 ms of it in binding()');
    await click(line(g.appHost)!.querySelector('button')!);
    expect([g.tab.grouped, selectedRow(g.appHost)]).toEqual([true, ['price-tag, 30 instances']]);
    await g.stop(true);
  });

  it('names the slowest step of a component, leaves Average update out and opens that step of an instance on the page', async () => {
    const own = span(900, 'update', 153, 154, null, { componentId: 'aui-10', name: 'price-tag', count: 4, label: 'updates' });
    const host = makeHost(sale(30, 5, 'binding', FRAME, [own]));
    const tree = await host.getComponentTreeV2();
    tree.apps[0].children[0].componentId = 'aui-12';
    host.getComponentTreeV2.mockResolvedValue(tree);
    const f = await render({ host });
    await recordAndStop(f);
    await click(line(f.appHost)!.querySelector('button')!);
    expect(detail(f.appHost)).toEqual(['30 instances of price-tag in this activity.', 'Slowest step: binding(), 147 ms in 30 calls']);
    expect(numbers(f.appHost)).toEqual(['Own time 150 ms', 'Updates 4']);
    expect(openLabels(f.appHost)).toEqual(['Open price-tag.binding() in Sources', 'Open price-tag.binding() in editor']);
    await click(button(f.appHost, 'Open price-tag.binding() in Sources'));
    expect(host.openLifecycleHook.mock.calls as unknown[]).toEqual([['aui-12', 'binding']]);
    await f.stop(true);
  });

  it('shows Average update from a tenth of the total on', async () => {
    const f = await shown(snapshot([activity(0, 0, 10, 'click', [span(1, 'activate', 0, 9, null, UD), span(2, 'update', 9, 10, null, { ...UD, count: 2, label: 'updates' })])]));
    await click(button(f.appHost, 'Ranked'));
    await click(ranked(f.appHost)[0]);
    expect(numbers(f.appHost)).toEqual(['Own time 9.0 ms', 'Updates 2', 'Average update 0.5 ms']);
    expect([detail(f.appHost).length, openLabels(f.appHost)]).toEqual([1, ['Open user-detail in Sources', 'Open user-detail in editor']]);
    await f.stop(true);
  });

  it('opens the class for a slow constructor, by component and by instance', async () => {
    const f = await shown(sale(1, 150, 'constructor'));
    await click(line(f.appHost)!.querySelector('button')!);
    expect(detail(f.appHost)[1]).toBe('Slowest step: constructor(), 147 ms in 1 call');
    expect(openLabels(f.appHost)).toEqual(['Open price-tag in Sources', 'Open price-tag in editor']);
    await click(button(f.appHost, 'By instance'));
    await click(ranked(f.appHost)[0]);
    expect(detail(f.appHost)[1]).toBe('Slowest step: constructor(), 147 ms in 1 call');
    expect(openLabels(f.appHost)).toEqual(['Open price-tag in Sources', 'Open price-tag in editor']);
    await f.stop(true);
  });
});

describe('profiler-tab ranked by component', () => {
  const by = (spanId: number) => ({ label: 'GET /x', request: request({ by: { spanId, how: 'in' } }) });
  const CARDS = snapshot([
    activity(0, 0, 20, 'app activate', [
      span(1, 'activate', 0, 20, null, { componentId: 'aui-1', name: 'app' }),
      span(2, 'activate', 1, 11, 1, { componentId: 'aui-2', name: 'user-list' }),
      span(3, 'activate', 2, 5, 2, { componentId: 'aui-3', name: 'user-card' }),
      span(4, 'activate', 5, 10, 2, { componentId: 'aui-4', name: 'user-card' }),
      span(5, 'request', 2, 4, 3, by(3)),
      span(6, 'request', 5, 6, 4, by(4)),
      span(7, 'request', 6, 7, 4, by(4)),
    ]),
    activity(1, 100, 101, 'click → increment()', [span(30, 'update', 100, 101, null, { componentId: 'aui-5', name: 'counter', count: 1, label: 'updates' })]),
  ]);
  const byComponent = (root: Element) => button(root, 'By component') ?? null;
  const pressed = (b: Element | null) => b?.getAttribute('aria-pressed');
  const filter = (root: Element) => root.querySelector<HTMLInputElement>('input[aria-label="Filter components"]')!;
  const labels = (root: Element) => ranked(root).map((o) => o.getAttribute('aria-label'));
  const type = async (input: HTMLInputElement, value: string) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
  };
  async function rankedShown() {
    const f = await shown(CARDS);
    await click(button(f.appHost, 'Ranked'));
    await click(button(f.appHost, 'By instance'));
    return f;
  }
  async function grouped() {
    const f = await rankedShown();
    await click(byComponent(f.appHost)!);
    return f;
  }

  it('shows By component and By instance only in Ranked and Filter components above the rows of both views', async () => {
    const f = await shown(CARDS);
    expect(byComponent(f.appHost) === null).toBe(true);
    expect(filter(f.appHost).closest('.profiler-view')).not.toBeNull();
    await click(button(f.appHost, 'Ranked'));
    const toggle = byComponent(f.appHost)!;
    expect([pressed(toggle), toggle.title, !!toggle.closest('.profiler-toolbar')]).toEqual(['true', 'Add up all instances of each component', true]);
    expect(pressed(button(f.appHost, 'By instance'))).toBe('false');
    await click(button(f.appHost, 'By instance'));
    expect([pressed(toggle), pressed(button(f.appHost, 'By instance'))]).toEqual(['false', 'true']);
    expect(f.appHost.querySelector('input[type="checkbox"].profiler-group, .profiler-ranked-tools') === null).toBe(true);
    expect(filter(f.appHost).placeholder).toBe('Filter components');
    expect(labels(f.appHost)).toEqual(['app, time 10 ms, own 10 ms', 'user-card, time 5.0 ms, own 5.0 ms, 2 requests', 'user-card, time 3.0 ms, own 3.0 ms, 1 request', 'user-list, time 2.0 ms, own 2.0 ms']);
    await f.stop(true);
  });

  it('filters the Waterfall to matching rows and their ancestors, with the match count', async () => {
    const f = await shown(CARDS);
    await type(filter(f.appHost), 'card');
    expect(rows(f.appHost).map((r) => r.getAttribute('aria-label')!.split(',')[0])).toEqual(['app activate', 'user-list activate', 'user-card activate', 'user-card activate']);
    expect(f.tab.matchText).toBe('2 matches');
    expect(f.tab.spanFilter).toBe(f.tab.spanFilter);
    await f.stop(true);
  });

  it('matches a regular expression with the toggle and moves to the list on Esc in an empty field', async () => {
    const f = await rankedShown();
    await click(f.appHost.querySelector<HTMLButtonElement>('.profiler-view .filter-regex')!);
    await type(filter(f.appHost), '^user-c');
    expect(labels(f.appHost).map((l) => l!.split(',')[0])).toEqual(['user-card', 'user-card']);
    key(filter(f.appHost), 'Escape');
    await settle();
    filter(f.appHost).focus();
    key(filter(f.appHost), 'Escape');
    await settle();
    expect(document.activeElement!.getAttribute('role')).toBe('option');
    await f.stop(true);
  });

  it('adds up the instances of each component with an Instances column', async () => {
    const f = await grouped();
    expect(text(f.appHost.querySelector('.ranked-head')!).trim()).toBe('Component Instances Start Updates Average Time Own time Waiting Requests');
    expect(labels(f.appHost)).toEqual(['app, 1 instance, time 10 ms, own 10 ms', 'user-card, 2 instances, time 8.0 ms, own 8.0 ms, 3 requests', 'user-list, 1 instance, time 2.0 ms, own 2.0 ms']);
    expect([...ranked(f.appHost)[1].querySelectorAll('.ranked-num')].map((c) => c.textContent)).toEqual(['2', '2.0 ms', '–', '–', '8.0 ms', '8.0 ms', '–', '3']);
    await f.stop(true);
  });

  it('remembers By instance', async () => {
    const f = await rankedShown();
    expect(localStorage.getItem('au-devtools.profiler.group')).toBe('false');
    await f.stop(true);
    const again = await shown(CARDS);
    await click(button(again.appHost, 'Ranked'));
    expect(pressed(button(again.appHost, 'By instance'))).toBe('true');
    expect(labels(again.appHost)).toHaveLength(4);
    await click(byComponent(again.appHost)!);
    expect(localStorage.getItem('au-devtools.profiler.group')).toBe('true');
    await again.stop(true);
  });

  it('says how many instances a grouped row holds and lists them with Show instances', async () => {
    const f = await grouped();
    await click(ranked(f.appHost)[1]);
    expect(detail(f.appHost)).toEqual(['2 instances of user-card in this activity.']);
    const show = button(f.appHost, 'Show instances');
    expect(show.getAttribute('title')).toBe('List each instance of user-card');
    expect(controlNames(f.appHost, '.detail-actions')).toEqual(['Show instances', 'Show in Timeline: app activate', 'Open user-card in Sources', 'Open user-card in editor']);
    await click(show);
    expect(pressed(button(f.appHost, 'By instance'))).toBe('true');
    expect(filter(f.appHost).value).toBe('user-card');
    expect(labels(f.appHost)).toEqual(['user-card, time 5.0 ms, own 5.0 ms, 2 requests', 'user-card, time 3.0 ms, own 3.0 ms, 1 request']);
    expect(localStorage.getItem('au-devtools.profiler.group')).toBe('false');
    await f.stop(true);
  });

  it('lists only the shown component with Show instances until the filter text changes', async () => {
    const f = await shown(snapshot([
      activity(0, 0, 20, 'app activate', [
        span(1, 'activate', 0, 20, null, { componentId: 'aui-1', name: 'app' }),
        span(2, 'activate', 1, 11, 1, { componentId: 'aui-2', name: 'user-card-list' }),
        span(3, 'activate', 2, 5, 2, { componentId: 'aui-3', name: 'user-card' }),
        span(4, 'activate', 5, 6, 2, { componentId: 'aui-4', name: 'user-card' }),
      ]),
    ]));
    await click(button(f.appHost, 'Ranked'));
    await click(ranked(f.appHost).find((o) => o.getAttribute('aria-label')!.startsWith('user-card,'))!);
    await click(button(f.appHost, 'Show instances'));
    expect(labels(f.appHost).map((l) => l!.split(',')[0])).toEqual(['user-card', 'user-card']);
    await type(filter(f.appHost), 'user-card-');
    await type(filter(f.appHost), 'user-card');
    expect(labels(f.appHost).map((l) => l!.split(',')[0]).sort()).toEqual(['user-card', 'user-card', 'user-card-list']);
    await f.stop(true);
  });

  it('offers Select in Components for one instance on the page, neither button once it is gone, and the disabled one in a loaded profile', async () => {
    const gone = await grouped();
    await click(ranked(gone.appHost)[0]);
    expect(button(gone.appHost, 'Select in Components').getAttribute('aria-disabled')).toBe('false');
    gone.tab.presentNames = {};
    await settle();
    expect(controlNames(gone.appHost, '.detail-actions').slice(0, 1)).toEqual(['Show in Timeline: app activate']);
    await gone.tab.loadFile(new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: new Date().toISOString(), page: { url: 'http://other.test/', aureliaVersion: 2 }, profile: CARDS })], 'one.json'));
    await settle();
    await click(ranked(gone.appHost)[0]);
    const off = button(gone.appHost, 'Select in Components');
    expect([off.getAttribute('aria-disabled'), off.title]).toEqual(['true', LOADED_TITLE]);
    await gone.stop(true);

    const selectComponent = mock();
    const f = await render({ host: makeHost(CARDS), shell: { ...makeShell(), selectComponent } });
    await recordAndStop(f);
    await click(button(f.appHost, 'Ranked'));
    await click(ranked(f.appHost)[0]);
    const select = button(f.appHost, 'Select in Components');
    expect([select.getAttribute('aria-keyshortcuts'), select.getAttribute('aria-disabled'), button(f.appHost, 'Show instances') === undefined]).toEqual(['Alt+C', 'false', true]);
    await click(select);
    expect(selectComponent.mock.calls).toEqual([['aui-1']]);
    await f.stop(true);
  });

  it('reads a duration in the filter: the length of Waterfall rows, long frames included, and the Time of Ranked', async () => {
    const profile = structuredClone(CARDS);
    profile.activities[0].frames = [{ start: 0, duration: 60, blocking: 10 }];
    const f = await shown(profile);
    const waterfall = () => rows(f.appHost).map((r) => r.getAttribute('aria-label')!.split(',')[0]);
    expect(filter(f.appHost).title).toBe('Name, or >1 for rows longer than 1 ms');
    await type(filter(f.appHost), '>=5 card');
    expect(waterfall()).toEqual(['app activate', 'user-list activate', 'user-card activate']);
    expect(f.tab.matchText).toBe('1 match');
    await type(filter(f.appHost), '>50');
    expect(waterfall()).toEqual(['Long frame']);
    await type(filter(f.appHost), '>x');
    expect(waterfall()).toEqual([]);
    await click(button(f.appHost, 'Ranked'));
    await type(filter(f.appHost), '>5');
    expect(labels(f.appHost).map((l) => l!.split(',')[0])).toEqual(['app', 'user-card']);
    await type(filter(f.appHost), '>5 card');
    expect(labels(f.appHost).map((l) => l!.split(',')[0])).toEqual(['user-card']);
    await type(filter(f.appHost), '>50');
    expect(f.tab.rankedEmptyText).toBe('No components match ">50".');
    await f.stop(true);
  });

  it('names a single instance in the singular', async () => {
    const f = await grouped();
    await click(ranked(f.appHost)[0]);
    expect(detail(f.appHost)).toEqual(['1 instance of app in this activity.']);
    await f.stop(true);
  });

  it('filters by name in both modes, ignoring case, and says when nothing matches', async () => {
    const f = await rankedShown();
    await type(filter(f.appHost), 'USER');
    expect(labels(f.appHost).map((l) => l!.split(',')[0])).toEqual(['user-card', 'user-card', 'user-list']);
    await click(byComponent(f.appHost)!);
    expect(labels(f.appHost).map((l) => l!.split(',')[0])).toEqual(['user-card', 'user-list']);
    await type(filter(f.appHost), 'zzz');
    expect(ranked(f.appHost)).toHaveLength(0);
    expect(f.appHost.querySelector('.profiler-ranked-empty')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('No components match "zzz". Clear filter');
    await click(f.appHost.querySelector('.profiler-ranked-empty button')!);
    expect([ranked(f.appHost).length > 0, document.activeElement?.getAttribute('aria-label')]).toEqual([true, 'Filter components']);
    await f.stop(true);
  });

  it('focuses the filter with Ctrl+F or Cmd+F in both views and clears it with Escape', async () => {
    const f = await rankedShown();
    key(document.body, 'f', { ctrlKey: true });
    await settle();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Filter components');
    filter(f.appHost).blur();
    expect(key(document.body, 'f', { metaKey: true })).toBe(false);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Filter components');
    await type(filter(f.appHost), 'card');
    key(filter(f.appHost), 'Escape');
    await settle();
    expect(filter(f.appHost).value).toBe('');
    expect(labels(f.appHost)).toHaveLength(4);
    await click(button(f.appHost, 'Waterfall'));
    filter(f.appHost).blur();
    expect(key(document.body, 'f', { ctrlKey: true })).toBe(false);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Filter components');
    await f.stop(true);
  });

  it('keeps the filter when another activity is selected and empties it on Clear', async () => {
    const f = await rankedShown();
    await type(filter(f.appHost), 'counter');
    expect(ranked(f.appHost)).toHaveLength(0);
    await click(activities(f.appHost)[1]);
    expect(labels(f.appHost)).toEqual(['counter, time 1.0 ms, 1 update']);
    await click(button(f.appHost, 'Clear'));
    await recordAndStop(f);
    await click(button(f.appHost, 'Ranked'));
    expect(filter(f.appHost).value).toBe('');
    await f.stop(true);
  });
});

describe('profiler-tab all activities and sorting', () => {
  const update = (id: number, start: number, ms: number, name: string, count = 1, componentId = `aui-${name}`) => span(id, 'update', start, start + ms, null, { componentId, name, count, label: 'updates' });
  const TWO = (truncated: ProfileSnapshotV3['truncated'] = false) => snapshot([
    activity(0, 0, 10, 'click → a()', [update(1, 0, 3, 'counter', 2), update(2, 4, 3, 'user-card')]),
    activity(1, 100, 130, 'click → b()', [update(1, 101, 4, 'counter', 4), span(2, 'activate', 110, 125, null, { componentId: 'aui-page', name: 'page' })]),
  ], [], truncated);
  const names = (root: Element) => ranked(root).map((o) => o.querySelector('.ranked-name')!.textContent);
  const head = (root: Element, label: string) => [...root.querySelectorAll<HTMLButtonElement>('.ranked-head .ranked-sort')].find((b) => b.textContent!.trim() === label)!;
  async function all(profile = TWO()) {
    const f = await shown(profile);
    await click(allActivities(f.appHost));
    return f;
  }

  it('starts the list with All activities and shows them in Ranked, each instance once', async () => {
    const f = await all();
    expect(activityOptions(f.appHost)[0].textContent!.trim()).toBe('All activities');
    expect(ranked(f.appHost).map((o) => o.getAttribute('aria-label'))).toEqual(['page, 1 instance, time 15 ms, own 15 ms', 'counter, 1 instance, time 7.0 ms, 6 updates', 'user-card, 1 instance, time 3.0 ms, 1 update']);
    await click(ranked(f.appHost)[2]);
    expect(detail(f.appHost)).toEqual(['1 instance of user-card in this recording.']);
    expect([numbers(f.appHost), share(f.appHost)]).toEqual([['Updates 1', 'Average update 3.0 ms'], '12 % of all component time in this recording']);
    await f.stop(true);
  });

  it('offers no Waterfall for All activities and returns to it with the next activity', async () => {
    const f = await all();
    const waterfall = button(f.appHost, 'Waterfall');
    expect([waterfall.getAttribute('aria-disabled'), waterfall.getAttribute('aria-pressed'), waterfall.title]).toEqual(['true', 'false', NO_WATERFALL_TITLE]);
    await click(waterfall);
    expect([rows(f.appHost).length, ranked(f.appHost).length]).toEqual([0, 3]);
    await click(activities(f.appHost)[0]);
    expect([rows(f.appHost).length, ranked(f.appHost).length, waterfall.getAttribute('aria-disabled')]).toEqual([2, 0, 'false']);
    await f.stop(true);
  });

  it('selects a single activity and lists no All activities, also in a file loaded over All activities', async () => {
    const one = snapshot([activity(0, 0, 10, 'click → a()', [update(1, 0, 3, 'counter')])], OTHER);
    const options = (root: Element) => activityOptions(root).map((o) => [o.querySelector('.profiler-activity-text')!.textContent, o.getAttribute('aria-selected')]);
    const expected = [['click → a()', 'true'], ['Other requests (3)', 'false']];
    let f = await shown(one);
    expect(options(f.appHost)).toEqual(expected);
    await f.stop(true);
    f = await all();
    await f.tab.loadFile(new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: new Date().toISOString(), page: { url: 'http://other.test/', aureliaVersion: 2 }, profile: one })], 'one.json'));
    await settle();
    expect(options(f.appHost)).toEqual(expected);
    expect([f.tab.shownView, button(f.appHost, 'Waterfall').getAttribute('aria-disabled')]).toEqual(['waterfall', 'false']);
    await f.stop(true);
  });

  it('has no All activities entry when no activity was recorded', async () => {
    const f = await shown(snapshot([], OTHER));
    expect(activityOptions(f.appHost).map((o) => o.textContent!.trim())).toEqual(['Other requests (3)']);
    await f.stop(true);
  });

  it('says beside the share that the recording was cut', async () => {
    const f = await all(TWO('spans'));
    await click(ranked(f.appHost)[0]);
    expect(share(f.appHost)).toBe('60 % of all component time in this recording. The recording was cut at its limit.');
    await f.stop(true);
  });

  it('shows the same share inside one activity against that activity', async () => {
    const f = await all();
    await click(activities(f.appHost)[0]);
    await click(button(f.appHost, 'Ranked'));
    await click(ranked(f.appHost)[0]);
    expect(share(f.appHost)).toBe('50 % of all component time in this activity');
    await f.stop(true);
  });

  it('opens by Time, turns the order on a second press and says it', async () => {
    const f = await all();
    expect(ranked(f.appHost).map((o) => o.querySelector('.ranked-total')!.textContent!.trim())).toEqual(['15 ms', '7.0 ms', '3.0 ms']);
    expect(ranked(f.appHost).map((o) => o.querySelector<HTMLElement>('.ranked-bar > span')!.style.width)).toEqual(['100%', `${(7 / 15) * 100}%`, '20%']);
    expect(head(f.appHost, 'Time').getAttribute('aria-label')).toBe('Time, sorted descending');
    const updates = head(f.appHost, 'Updates');
    updates.focus();
    await click(updates);
    expect([names(f.appHost), updates.getAttribute('aria-label'), head(f.appHost, 'Time').getAttribute('aria-label')]).toEqual([['counter', 'user-card', 'page'], 'Updates, sorted descending', 'Time']);
    await click(updates);
    expect([names(f.appHost), updates.getAttribute('aria-label')]).toEqual([['page', 'user-card', 'counter'], 'Updates, sorted ascending']);
    expect(document.activeElement!.textContent!.trim()).toBe('Updates');
    await click(head(f.appHost, 'Component'));
    expect(names(f.appHost)).toEqual(['counter', 'page', 'user-card']);
    f.tab.rankedColumns.toggle('start');
    await settle();
    await click(head(f.appHost, 'Start'));
    expect(names(f.appHost)).toEqual(['counter', 'user-card', 'page']);
    await f.stop(true);
  });

  it('sorts by Time again when the sorted column is hidden or gone', async () => {
    const f = await all();
    await click(head(f.appHost, 'Updates'));
    f.tab.rankedColumns.toggle('updates');
    await settle();
    expect([names(f.appHost)[0], head(f.appHost, 'Time').getAttribute('aria-label')]).toEqual(['page', 'Time, sorted descending']);
    await click(head(f.appHost, 'Instances'));
    await click(button(f.appHost, 'By instance'));
    expect(head(f.appHost, 'Time').getAttribute('aria-label')).toBe('Time, sorted descending');
    await f.stop(true);
  });

  it('keeps the stored width of the Time column', async () => {
    localStorage.setItem('au-devtools.columns.profiler-ranked', JSON.stringify({ w: { total: 150 }, h: [] }));
    const f = await all();
    expect(f.tab.rankedColumns.style).toBe('--col-total: 150px');
    await f.stop(true);
  });

  it('compares the longest activity when All activities is selected', async () => {
    const f = await all();
    const saved = { format: 'aurelia-devtools-profile', version: 1, savedAt: new Date().toISOString(), page: { url: 'http://other.test/', aureliaVersion: 2 }, profile: TWO() };
    await f.tab.compareFile(new File([JSON.stringify(saved)], 'before.json'));
    await settle();
    expect([f.tab.selectedActivity, f.tab.showComparison, f.tab.comparedIndex]).toEqual([1, true, 1]);
    await f.stop(true);
  });

  it('draws a bounded number of rows and counts the rest', async () => {
    const f = await shown(snapshot([activity(0, 0, 10, 'click', Array.from({ length: RANKED_CAP + 1500 }, (_, i) => update(i + 1, 0, 1, 'row', 1, `aui-r${i}`)))]));
    await click(button(f.appHost, 'Ranked'));
    await click(button(f.appHost, 'By instance'));
    expect([ranked(f.appHost).length, f.appHost.querySelector('.profiler-ranked-more')!.textContent]).toEqual([RANKED_CAP, 'and 1,500 more; filter to see them']);
    f.tab.filterText = 'row';
    await settle();
    expect(f.tab.matchText).toBe('2,000 matches');
    await f.stop(true);
  });
});

describe('profiler-tab reload and profile', () => {
  it('runs Reload and record on Ctrl+Shift+E', async () => {
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(async (_cfg: unknown) => true) });
    const f = await render({ host });
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'E', ctrlKey: true, shiftKey: true, bubbles: true, cancelable: true }));
    await settle();
    expect(host.reloadAndRecord.mock.calls).toEqual([[{ profile: true }]]);
    expect(host.startProfiling).not.toHaveBeenCalled();
    await f.stop(true);
  });

  it('reloads with the profile flag and shows the recording state until Stop', async () => {
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(async (_cfg: unknown) => true) });
    const f = await render({ host });
    const reload = button(f.appHost, 'Reload and record');
    expect(reload.getAttribute('title')).toBe('Reload the page and record from the start (Ctrl+Shift+E)');
    await click(reload);
    expect(host.reloadAndRecord.mock.calls).toEqual([[{ profile: true }]]);
    expect(host.startProfiling).not.toHaveBeenCalled();
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Stop');
    expect(recordBtn(f.appHost).getAttribute('aria-pressed')).toBe('true');
    expect(f.announcer.message).toBe('Reloading the page and recording');
    await click(recordBtn(f.appHost));
    expect(host.stopProfiling).toHaveBeenCalledTimes(1);
    expect(activities(f.appHost)).toHaveLength(4);
    await f.stop(true);
  });

  it('says so with Retry when the page cannot be reloaded', async () => {
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(async (_cfg: unknown) => false) });
    const f = await render({ host });
    await click(button(f.appHost, 'Reload and record'));
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Record');
    expect(text(f.appHost)).toContain('Could not reload the page');
    await f.stop(true);
  });

  it('keeps recording when the page that is still unloading answers not recording', async () => {
    jest.useFakeTimers();
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(async (_cfg: unknown) => true) });
    host.getProfilingStatus.mockImplementation(async () => status({ recording: false }));
    const f = await render({ host });
    await click(button(f.appHost, 'Reload and record'));
    jest.advanceTimersByTime(STATUS_POLL_MS);
    await settle();
    expect(host.stopProfiling).not.toHaveBeenCalled();
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Stop');

    host.getProfilingStatus.mockImplementation(async () => status({ activities: 1 }));
    jest.advanceTimersByTime(STATUS_POLL_MS);
    await settle();
    expect(f.appHost.querySelector('[role="status"]')!.textContent).toMatch(/^Recording… \d+ s, 1 activity$/);

    host.getProfilingStatus.mockImplementation(async () => status({ recording: false, truncated: 'activities' }));
    jest.advanceTimersByTime(STATUS_POLL_MS);
    await settle();
    expect(host.stopProfiling).toHaveBeenCalledTimes(1);
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Record');
    await f.stop(true);
  });

  it('stops waiting for the new page after RELOAD_WAIT_MS when it never records', async () => {
    jest.useFakeTimers();
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(async (_cfg: unknown) => true) });
    host.getProfilingStatus.mockImplementation(async () => status({ recording: false }));
    const f = await render({ host });
    await click(button(f.appHost, 'Reload and record'));
    for (let t = STATUS_POLL_MS; t < RELOAD_WAIT_MS; t += STATUS_POLL_MS) {
      jest.advanceTimersByTime(STATUS_POLL_MS);
      await settle();
    }
    expect(host.stopProfiling).not.toHaveBeenCalled();
    jest.advanceTimersByTime(STATUS_POLL_MS);
    await settle();
    expect(host.stopProfiling).toHaveBeenCalledTimes(1);
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Record');
    await f.stop(true);
  });

  it('keeps recording past RELOAD_WAIT_MS when the new page records in time', async () => {
    jest.useFakeTimers();
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(async (_cfg: unknown) => true) });
    const f = await render({ host });
    await click(button(f.appHost, 'Reload and record'));
    host.getProfilingStatus.mockImplementation(async () => status({ activities: 1 }));
    for (let t = 0; t < RELOAD_WAIT_MS * 2; t += STATUS_POLL_MS) {
      jest.advanceTimersByTime(STATUS_POLL_MS);
      await settle();
    }
    expect(host.stopProfiling).not.toHaveBeenCalled();
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Stop');
    await f.stop(true);
  });

  it('starts no poll and marks nothing when the reload call resolves after detaching', async () => {
    jest.useFakeTimers();
    let resolveReload!: (ok: boolean) => void;
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(() => new Promise<boolean>((done) => (resolveReload = done))) });
    const setRecording = mock();
    const f = await render({ host, shell: makeShell({ setRecording }) });
    const tab = f.tab;
    const pending = tab.reloadAndProfile();
    await settle();
    await f.stop(true);
    resolveReload(true);
    await pending;
    const polls = host.getProfilingStatus.mock.calls.length;
    jest.advanceTimersByTime(STATUS_POLL_MS * 3);
    await settle();
    expect(host.getProfilingStatus.mock.calls.length).toBe(polls);
    expect(setRecording.mock.calls.some(([, on]) => on === true)).toBe(false);
    expect(tab.recording).toBe(false);
  });
});

describe('profiler-tab recording state on mount', () => {
  it('shows Stop and the live text and polls when the page records', async () => {
    jest.useFakeTimers();
    const host = makeHost();
    host.getProfilingStatus.mockImplementation(async () => status({ activities: 3 }));
    const setRecording = mock();
    const f = await render({ host, shell: makeShell({ setRecording }) });
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Stop');
    expect(f.appHost.querySelector('[role="status"]')!.textContent).toBe('Recording… 0 s, 3 activities');
    expect(setRecording).toHaveBeenLastCalledWith('profiler', true);
    jest.advanceTimersByTime(STATUS_POLL_MS);
    await settle();
    expect(host.getProfilingStatus).toHaveBeenCalledTimes(2);
    await f.stop(true);
  });

  it('stays idle with no poll when the page does not record or the call fails', async () => {
    jest.useFakeTimers();
    for (const answer of [status({ recording: false }), { error: 'no hook' }]) {
      const host = makeHost();
      host.getProfilingStatus.mockImplementation(async () => answer as ProfilingStatus);
      const f = await render({ host });
      expect(recordBtn(f.appHost).textContent!.trim()).toBe('Record');
      jest.advanceTimersByTime(STATUS_POLL_MS * 3);
      await settle();
      expect(host.getProfilingStatus).toHaveBeenCalledTimes(1);
      await f.stop(true);
    }
  });

  it('leaves no poll timer behind when Record is pressed while the mount read is pending', async () => {
    jest.useFakeTimers();
    const set = spyOn(globalThis, 'setInterval');
    const clear = spyOn(globalThis, 'clearInterval');
    const host = makeHost();
    const mountStatus = Promise.withResolvers<ProfilingStatus>();
    const started = Promise.withResolvers<ProfilingStatus>();
    host.getProfilingStatus.mockImplementationOnce(() => mountStatus.promise);
    host.startProfiling.mockImplementationOnce(() => started.promise);
    const f = await render({ host });
    recordBtn(f.appHost).click();
    await settle();
    mountStatus.resolve(status({ activities: 3 }));
    await settle();
    started.resolve(status());
    await settle();
    await f.stop(true);
    const cleared = new Set<unknown>(clear.mock.calls.map(([id]) => id));
    expect(set.mock.results.filter((r) => !cleared.has(r.value)).length).toBe(0);
  });

  it('does not ask the page for a file only', async () => {
    const host = makeHost();
    const f = await render({ host, shell: makeShell({ fileOnly: true }) });
    expect(host.getProfilingStatus).not.toHaveBeenCalled();
    await f.stop(true);
  });
});

describe('profiler-tab links to the Timeline', () => {
  const timed = { ...PROFILE, timeOrigin: 1000 };

  it('shows the selected navigation row or the activity in the Timeline', async () => {
    const showTimelineAt = mock((_t: number) => undefined);
    const f = await render({ host: makeHost(timed), shell: makeShell({ showTimelineAt }) });
    await recordAndStop(f);
    const show = () => f.appHost.querySelector<HTMLButtonElement>('.profiler-detail [aria-label^="Show in Timeline"]');
    expect(show()!.getAttribute('aria-label')).toBe('Show in Timeline: Navigation to /users/1');
    await click(show()!);
    await click(row(f.appHost, 'user-detail loading()'));
    expect(show()!.getAttribute('aria-label')).toBe('Show in Timeline: Navigation to /users/1');
    await click(activities(f.appHost)[2]);
    expect(show()!.getAttribute('aria-label')).toBe('Show in Timeline: user-card activate');
    await click(show()!);
    expect(showTimelineAt.mock.calls).toEqual([[1100], [1600]]);
    await f.stop(true);
  });

  it('hides Show in Timeline when the Timeline has no row near, and keeps it off for a loaded profile', async () => {
    const hasRowNear = mock((t: number) => t === 1600);
    const f = await render({ host: makeHost(timed), shell: makeShell({ timelineTab: { hasRowNear } }) });
    await recordAndStop(f);
    const show = () => f.appHost.querySelector<HTMLButtonElement>('.profiler-detail [aria-label^="Show in Timeline"]');
    expect(show() === null).toBe(true);
    expect(hasRowNear).toHaveBeenLastCalledWith(1100);
    await click(activities(f.appHost)[2]);
    expect(show()?.getAttribute('aria-disabled')).toBe('false');
    await click(activities(f.appHost)[0]);
    expect(show() === null).toBe(true);
    f.tab.loaded = { name: 'p.json', line: '' };
    await settle();
    expect([show()?.getAttribute('aria-disabled'), show()?.title]).toEqual(['true', LOADED_TITLE]);
    await f.stop(true);
  });

  it('Link to the Timeline: Caused by shows the causing row, as text for a loaded profile, and is absent without a cause', async () => {
    const caused = { ...timed, activities: [{ ...PROFILE.activities[0], cause: { rowId: 'tl-4', label: 'click button.save', parent: 'publish a' } }, PROFILE.activities[1]] };
    const showTimelineRow = mock((_rowId: string, _t: number) => undefined);
    let left = () => {};
    const f = await render({ host: makeHost(caused), shell: makeShell({ showTimelineRow, onPageNavigated: (listener: () => void) => ((left = listener), () => {}) }) });
    await recordAndStop(f);
    await click(activities(f.appHost)[0]);
    const line = () => f.appHost.querySelector('.profiler-cause');
    expect(text(line()!).trim()).toBe('Caused by click button.save ← publish a');
    await click(line()!.querySelector('button.link-btn')!);
    expect(showTimelineRow.mock.calls as unknown[][]).toEqual([['tl-4', 1000, 0]]);
    left();
    f.tab.showCause();
    expect(showTimelineRow.mock.calls.at(-1) as unknown[]).toEqual(['tl-4', 1000, 1]);
    f.tab.loaded = { name: 'p.json', line: '' };
    await settle();
    expect(line()!.querySelector('button')).toBeNull();
    expect(line()!.textContent).toContain('click button.save');
    await click(activities(f.appHost)[1]);
    expect(line()).toBeNull();
    await f.stop(true);
  });

  it('showMoment selects the activity and the deepest row at a Timeline time', async () => {
    const f = await render({ host: makeHost(timed) });
    await recordAndStop(f);
    f.tab.setView('ranked');
    f.tab.showMoment(1005, false);
    await settle();
    expect([f.tab.view, f.tab.selectedActivity, f.tab.selectedSpanId]).toEqual(['waterfall', 0, 30]);
    f.tab.showMoment(1120, false);
    expect([f.tab.selectedActivity, f.tab.selectedSpanId]).toEqual([1, 5]);
    f.tab.showMoment(1100.4, true);
    expect([f.tab.selectedActivity, f.tab.selectedSpanId]).toEqual([1, 1]);
    f.tab.showMoment(9000, false);
    expect([f.tab.selectedActivity, f.tab.selectedSpanId]).toEqual([1, 1]);
    await f.stop(true);
  });
});

describe('profiler-tab saved page', () => {
  const USERS_1 = 'http://localhost:4173/users/1';

  function captureSaves() {
    spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const blobs: Blob[] = [];
    spyOn(URL, 'createObjectURL').mockImplementation((blob: Blob | MediaSource) => {
      blobs.push(blob as Blob);
      return 'blob:profile';
    });
    return async () => {
      await new Promise((resolve) => setTimeout(resolve));
      return JSON.parse(await blobs.at(-1)!.text()).page;
    };
  }

  const laterUrl = (host: ReturnType<typeof makeHost>, url: string | null) =>
    host.getPageUrl.mockImplementation(() => (url === null ? new Promise<string>(() => {}) : Promise.resolve(url)));

  it('saves the page where recording started when Save comes before the URL read answers', async () => {
    const page = captureSaves();
    const f = await render();
    await f.tab.start();
    laterUrl(f.host, null);
    void f.tab.stop();
    await settle();
    f.tab.save();
    expect(await page()).toEqual({ url: USERS_1, aureliaVersion: 2 });
    expect(f.announcer.message).toMatch(/^Saved aurelia-profile-localhost-\d{4}-\d{2}-\d{2}-\d{4}\.json$/);
    await f.stop(true);
  });

  it('saves a file that still opens when the Hide pattern matches the file format keys', async () => {
    localStorage.setItem(PREF_HIDE_KEYS, 'id|url');
    const page = captureSaves();
    const f = await render();
    await f.tab.start();
    await f.tab.stop();
    f.tab.save();
    localStorage.removeItem(PREF_HIDE_KEYS);
    expect((await page()).url).toBe(USERS_1);
    await f.stop(true);
  });

  it('keeps the start page when the page navigates during recording', async () => {
    const page = captureSaves();
    const f = await render({ shell: makeShell({ status: { version: 1 } }) });
    await f.tab.start();
    laterUrl(f.host, 'http://localhost:4173/users/2');
    await f.tab.stop();
    f.tab.save();
    expect(await page()).toEqual({ url: USERS_1, aureliaVersion: 1 });
    await f.stop(true);
  });

  it('names the start page when Stop finds nothing recording', async () => {
    const page = captureSaves();
    const f = await render({ host: makeHost({ error: 'not recording' }) });
    await f.tab.start();
    laterUrl(f.host, 'http://localhost:4173/users/2');
    await f.tab.stop();
    f.tab.save();
    expect((await page()).url).toBe(USERS_1);
    await f.stop(true);
  });

  it('saves the URL read before Reload and record, and Close of a loaded file restores it', async () => {
    const page = captureSaves();
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(async (_cfg: unknown) => true) });
    const f = await render({ host });
    await f.tab.reloadAndProfile();
    laterUrl(host, 'http://localhost:4173/users/2');
    await f.tab.stop();
    const file = { format: 'aurelia-devtools-profile', version: 1, savedAt: new Date().toISOString(), page: { url: 'http://other.test/', aureliaVersion: 2 }, profile: PROFILE };
    await f.tab.loadFile(new File([JSON.stringify(file)], 'other.json'));
    f.tab.save();
    expect((await page()).url).toBe('http://other.test/');
    await click(button(f.appHost, 'Close'));
    f.tab.save();
    expect((await page()).url).toBe(USERS_1);
    await f.stop(true);
  });
});

describe('profiler-tab save and load', () => {
  const AT = new Date(2026, 11, 6, 14, 12);
  const NAME = 'aurelia-profile-localhost-2026-12-06-1412.json';
  const saved = (extra: object = {}) =>
    new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: AT.toISOString(), page: { url: 'http://localhost:4173/users/1', aureliaVersion: 2 }, profile: PROFILE, ...extra })], NAME, { type: 'application/json' });

  it('holds Load, and with a profile Save and Compare…, in More actions, off while recording', async () => {
    const f = await render();
    const items = () => fileItems(f.appHost).map((item) => [item.textContent!.trim(), item.title, item.getAttribute('aria-disabled')]);
    const load = (disabled: string) => ['Load…', 'Load a profile saved with Save', disabled];
    await openFileMenu(f.appHost);
    expect(items()).toEqual([load('false')]);
    await openFileMenu(f.appHost);
    await recordAndStop(f);
    await openFileMenu(f.appHost);
    expect(items()).toEqual([
      ['Save', "Save this profile as a JSON file. It contains this page's component names and request URLs.", null],
      load('false'),
      ['Compare…', 'Compare this profile with a saved one', 'false'],
    ]);
    const opened = spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    await click(fileItems(f.appHost)[2]);
    expect([opened.mock.calls.length, items().length]).toEqual([1, 0]);
    recordBtn(f.appHost).click();
    await settle();
    await openFileMenu(f.appHost);
    expect(items()).toEqual([load('true')]);
    await click(fileItems(f.appHost)[0]);
    expect(opened).toHaveBeenCalledTimes(1);
    await f.stop(true);
  });

  it('shows the menu at every width', () => {
    expect(readFileSync('src/panel/tabs/profiler-tab.css', 'utf8')).not.toMatch(/toolbar-(file|more)/);
  });

  it('saves the profile through a blob link and announces the file name', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(AT);
    const create = spyOn(URL, 'createObjectURL').mockReturnValue('blob:profile');
    const revoke = spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clicks: { href: string; download: string }[] = [];
    spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push({ href: this.href, download: this.download });
    });
    const f = await shown();
    await f.tab.save();
    jest.runAllTimers();
    expect(create).toHaveBeenCalledTimes(1);
    const blob = create.mock.calls[0][0] as Blob;
    expect(blob.type).toBe('application/json');
    const file = JSON.parse(await blob.text());
    expect([file.format, file.page.url, file.page.aureliaVersion, JSON.stringify(file.profile)]).toEqual(['aurelia-devtools-profile', 'http://localhost:4173/users/1', 2, JSON.stringify(PROFILE)]);
    expect(clicks).toEqual([{ href: 'blob:profile', download: NAME }]);
    expect(revoke).toHaveBeenCalledWith('blob:profile');
    expect(f.announcer.message).toBe(`Saved ${NAME}`);
    await f.stop(true);
  });

  it('names Aurelia 1 activations attach and detach, keeping the saved words', async () => {
    const spans = [span(40, 'activate', 600, 630, null, { componentId: 'aui-3', name: 'user-card' }), span(41, 'deactivate', 605, 610, 40, { componentId: 'aui-5', name: 'old-card' })];
    const v1 = snapshot([activity(0, 600, 630, 'user-card activate', spans, { trigger: { kind: 'activation', text: 'user-card activate' } })]);
    const f = await render();
    await f.tab.loadFile(new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: '', page: { url: 'http://localhost:4173/', aureliaVersion: 1 }, profile: v1 })], 'p.json'));
    await settle();
    expect(activities(f.appHost)[0].textContent).toContain('user-card attach');
    expect(rowNames(f.appHost).map((n) => n!.split(',')[0])).toEqual(['user-card attach', 'old-card detach']);
    expect(f.tab.profile!.activities[0].trigger.text).toBe('user-card activate');
    await f.stop(true);
  });

  it('clears an earlier file error when it saves', async () => {
    spyOn(URL, 'createObjectURL').mockReturnValue('blob:profile');
    spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const f = await shown();
    f.tab.fileError = 'This file is not an Aurelia profile.';
    await f.tab.save();
    await settle();
    expect(f.tab.fileError).toBeNull();
    expect(f.appHost.querySelector('[role="alert"]') === null).toBe(true);
    expect(f.announcer.message).toMatch(/^Saved aurelia-profile-.+\.json$/);
    await f.stop(true);
  });

  it('shows a loaded profile with its line, disables live actions and closes back to the empty state', async () => {
    const f = await render();
    await f.tab.loadFile(saved());
    await settle();
    expect(activities(f.appHost).map((a) => a.querySelector('.profiler-activity-text')!.textContent)).toEqual(['click → increment()', 'Navigation to /users/1', 'user-card activate', 'Other requests (3)']);
    expect(f.appHost.querySelector('.profiler-loaded [role="status"], .profiler-loaded[role="status"]')!.textContent!.replace(/\s+/g, ' ').trim()).toBe(`Loaded from ${NAME} (saved 2026-12-06 14:12 from http://localhost:4173/users/1).`);
    await click(activities(f.appHost)[1]);
    await click(row(f.appHost, 'user-detail activate'));
    for (const name of ['Select in Components', 'Open in Sources', 'Open in editor', 'Show in Timeline']) {
      const b = button(f.appHost, name);
      expect([name, b.getAttribute('aria-disabled'), b.title]).toEqual([name, 'true', 'Not available for a loaded profile']);
      b.click();
    }
    await settle();
    expect(f.shell.selectComponent).not.toHaveBeenCalled();
    expect(f.host.openInSources).not.toHaveBeenCalled();
    expect(f.host.getComponentTreeV2).not.toHaveBeenCalled();
    await click(row(f.appHost, 'GET /users/1.json'));
    expect(button(f.appHost, 'Copy URL').getAttribute('aria-disabled')).toBeNull();
    expect(button(f.appHost, 'Close').title).toBe('Close this profile. Nothing is recorded.');
    await click(button(f.appHost, 'Close'));
    expect(f.appHost.querySelector('.profiler-loaded')).toBeNull();
    expect(text(f.appHost)).toContain(EMPTY_TEXT);
    await f.stop(true);
  });

  it('returns to the last recorded profile on Close, and Record closes the loaded one', async () => {
    const recorded = snapshot([activity(0, 0, 5, 'click → save()', [])]);
    const f = await shown(recorded);
    await f.tab.loadFile(saved());
    await settle();
    expect(activities(f.appHost)).toHaveLength(4);
    await click(button(f.appHost, 'Close'));
    expect(activities(f.appHost).map((a) => a.querySelector('.profiler-activity-text')!.textContent)).toEqual(['click → save()']);
    await f.tab.loadFile(saved());
    await settle();
    recordBtn(f.appHost).click();
    await settle();
    expect(f.appHost.querySelector('.profiler-loaded')).toBeNull();
    expect(f.tab.recording).toBe(true);
    await f.stop(true);
  });

  const measured = (profile = PROFILE, startedAt = 7) => ({ format: 'aurelia-devtools-profile' as const, version: 1 as const, savedAt: AT.toISOString(), page: { url: 'http://localhost:4173/', aureliaVersion: 2 as const }, profile: { ...profile, startedAt } });

  it('shows a measured startup beside a loaded profile, at the activation, and goes back one by one', async () => {
    const recorded = snapshot([activity(0, 0, 5, 'click → save()', [])]);
    const f = await shown(recorded);
    await f.tab.loadFile(saved());
    await settle();
    f.tab.showStartup('user-detail', 'aui-2', measured());
    f.tab.showStartup('user-detail', 'aui-2', measured(PROFILE, 8));
    await settle();
    const line = () => f.appHost.querySelector('.profiler-loaded [role="status"]')!.textContent;
    expect(line()).toBe('Startup of user-detail, measured 2026-12-06 14:12.');
    expect(activities(f.appHost).findIndex((a) => a.getAttribute('aria-selected') === 'true')).toBe(1);
    expect(detail(f.appHost)[0]).toStartWith('user-detail · activate · ');
    expect(button(f.appHost, 'Close').title).toBe(`Close this profile and show ${NAME}`);
    await click(button(f.appHost, 'Close'));
    expect(line()).toStartWith(`Loaded from ${NAME} `);
    expect(button(f.appHost, 'Close').title).toBe('Close this profile and show the recorded one');
    await click(button(f.appHost, 'Close'));
    expect(f.tab.loaded).toBeNull();
    expect(activities(f.appHost)).toHaveLength(1);
    await f.stop(true);
  });

  it('Record closes a measured startup and the loaded profile below it', async () => {
    const f = await shown(PROFILE);
    await f.tab.loadFile(saved());
    f.tab.showStartup('user-detail', 'aui-2', measured());
    recordBtn(f.appHost).click();
    await settle();
    expect([f.tab.loaded, f.tab.recording]).toEqual([null, true]);
    await f.stop(true);
  });

  it('shows a startup from its own recording in place', async () => {
    const f = await shown(PROFILE);
    expect(f.tab.pageProfile).toMatchObject({ page: { aureliaVersion: 2 }, profile: { startedAt: 0 } });
    f.tab.showStartup('user-card', 'aui-3', f.tab.pageProfile!);
    await settle();
    expect(f.tab.loaded).toBeNull();
    expect(detail(f.appHost)[0]).toStartWith('user-card · activate · ');
    await f.stop(true);
  });

  it('forgets the page recording when the page is left, but keeps showing it', async () => {
    let left = () => {};
    const shell = makeShell({ onPageNavigated: (listener: () => void) => ((left = listener), () => {}) });
    const f = await render({ shell });
    await f.tab.start();
    await f.tab.stop();
    left();
    expect(f.tab.pageProfile).toBeNull();
    expect(f.tab.profile).not.toBeNull();
    await f.stop(true);
  });

  it('links no component of a profile once the page is left, as the new page gives its ids out again', async () => {
    let left = () => {};
    const f = await render({ shell: makeShell({ onPageNavigated: (listener: () => void) => ((left = listener), () => {}) }) });
    await f.tab.start();
    await f.tab.stop();
    f.tab.presentNames = { 'aui-2': 'user-detail' };
    left();
    expect(f.tab.presentNames).toEqual({});
    await f.stop(true);
  });

  it('does not record while Components measures a startup', async () => {
    const f = await render({ shell: makeShell({ measuringStartup: true }) });
    await f.tab.start();
    await f.tab.reloadAndProfile();
    await settle();
    expect(f.host.startProfiling).not.toHaveBeenCalled();
    expect(f.appHost.querySelector('.notice-error .notice-title')!.textContent).toBe('Components is measuring a startup. Wait for it or stop it there first.');
    await f.stop(true);
  });

  it('shows a profile opened without an app with Load, Compare…, Close profile and the filter only', async () => {
    const opened = { name: NAME, saved: { format: 'aurelia-devtools-profile' as const, version: 1, savedAt: AT.toISOString(), page: { url: 'http://localhost:4173/users/1', aureliaVersion: 2 as const }, profile: PROFILE } };
    const shell = makeShell({ status: { version: null }, fileOnly: true, openedProfile: opened, closeFileOnly: mock() });
    const f = await render({ shell });
    expect(shell.openedProfile).toBeNull();
    expect(controlNames(f.appHost, '.profiler-toolbar')).toEqual(['Load…', 'Compare…', 'Close profile', 'Waterfall', 'Ranked']);
    expect(button(f.appHost, 'Close profile').title).toBe('Close the profile and go back');
    expect(f.appHost.querySelector('.profiler-loaded [role="status"]')!.textContent).toBe(`Loaded from ${NAME} (saved 2026-12-06 14:12 from http://localhost:4173/users/1).`);
    expect(f.appHost.querySelector('.profiler-loaded button')).toBeNull();
    expect(activities(f.appHost)).toHaveLength(4);
    key(f.appHost.querySelector('.profiler-tab')!, 'e', { ctrlKey: true });
    key(f.appHost.querySelector('.profiler-tab')!, 'l', { ctrlKey: true });
    await settle();
    expect(f.host.startProfiling).not.toHaveBeenCalled();
    expect(activities(f.appHost)).toHaveLength(4);
    await click(button(f.appHost, 'Close profile'));
    expect(shell.closeFileOnly).toHaveBeenCalledTimes(1);
    expect(f.tab.loaded).toBeNull();
    await f.stop(true);
  });

  it('switches to the normal toolbar when the app is detected and keeps the file', async () => {
    const opened = { name: NAME, saved: { format: 'aurelia-devtools-profile' as const, version: 1, savedAt: AT.toISOString(), page: { url: 'http://localhost:4173/users/1', aureliaVersion: 2 as const }, profile: PROFILE } };
    const shell = makeShell({ fileOnly: true, openedProfile: opened, closeFileOnly: mock() });
    const f = await render({ shell });
    shell.fileOnly = false;
    await settle();
    expect(controlNames(f.appHost, '.profiler-toolbar')).toEqual(['Record', 'Reload and record', 'Clear', 'More actions', 'Waterfall', 'Ranked']);
    expect(f.appHost.querySelector('.profiler-loaded [role="status"]')!.textContent).toStartWith('Loaded from');
    await click(button(f.appHost, 'Close'));
    expect(text(f.appHost)).toContain(EMPTY_TEXT);
    expect(shell.closeFileOnly).not.toHaveBeenCalled();
    await f.stop(true);
  });

  it('keeps the shown profile and says why a file is refused', async () => {
    const f = await shown();
    await f.tab.loadFile(saved({ version: 2 }));
    await settle();
    expect(f.appHost.querySelector('[role="alert"]')!.textContent!.trim()).toBe('This profile was saved by a newer version of the extension.');
    expect(f.appHost.querySelector('.profiler-loaded')).toBeNull();
    expect(activities(f.appHost)).toHaveLength(4);
    await f.tab.loadFile(new File(['nope'], 'x.json'));
    await settle();
    expect(f.appHost.querySelector('[role="alert"]')!.textContent!.trim()).toBe('This file is not an Aurelia DevTools profile.');
    await f.tab.loadFile(saved());
    await settle();
    expect(f.appHost.querySelector('[role="alert"]')).toBeNull();
    await f.stop(true);
  });
});

describe('profiler-tab slow interactions', () => {
  const SLOW = { type: 'click', target: 'button "Slow click"', componentId: 'aui-1', componentName: 'app', start: 1, duration: 312, inputDelay: 4, processing: 300, presentation: 8, script: { name: 'slowClick', url: 'http://localhost:4173/src/app.ts?t=1', charPosition: 40, duration: 298.4 } };
  const KEY = { type: 'keydown', target: 'input', start: 700, duration: 208, inputDelay: 0.4, processing: 200, presentation: 7.6 };
  const UPDATED = activity(0, 0, 9, 'click → increment()', [
    span(30, 'update', 2, 3, null, { componentId: 'aui-1', name: 'app', count: 3, label: 'updates' }),
    span(31, 'update', 2, 3, null, { componentId: 'aui-4', name: 'counter', count: 1, label: 'updates' }),
    span(32, 'activate', 4, 5, null, { componentId: 'aui-5', name: 'counter' }),
  ]);
  const WITH = { ...snapshot([UPDATED, ...PROFILE.activities.slice(1)], OTHER), interactions: [SLOW, KEY] };
  const tree = (root: Element) => [...root.querySelectorAll('[role="tree"][aria-label="Slow interactions"] [role="treeitem"]')] as HTMLElement[];
  const last = (root: Element) => activities(root).at(-1)!;

  it('ends the Activities list with Slow interactions only when there are any', async () => {
    const f = await shown(WITH);
    expect(last(f.appHost).querySelector('.profiler-activity-text')!.textContent).toBe('Slow interactions (2)');
    await f.stop(true);
    const g = await shown();
    expect(activities(g.appHost).some((a) => a.textContent!.includes('Slow interactions'))).toBe(false);
    await g.stop(true);
  });

  it('lists the interactions with a three-part bar and selects the first', async () => {
    const f = await shown(WITH);
    await click(last(f.appHost));
    expect(rows(f.appHost).length).toBe(0);
    expect(tree(f.appHost).map((r) => r.getAttribute('aria-label'))).toEqual(['click on button "Slow click", 312 ms', 'keydown on input, 208 ms']);
    expect(tree(f.appHost).map((r) => [r.querySelector('.wf-label')!.textContent, r.querySelector('.wf-ms')!.textContent])).toEqual([['click on button "Slow click"', '312 ms'], ['keydown on input', '208 ms']]);
    expect(tree(f.appHost)[0].getAttribute('aria-selected')).toBe('true');
    expect([...tree(f.appHost)[0].querySelectorAll('.si-bar > span')].map((s) => s.className)).toEqual(['si-delay', 'si-processing', 'si-presentation']);
    await f.stop(true);
  });

  it('describes the selected interaction exactly', async () => {
    const f = await shown(WITH);
    await click(last(f.appHost));
    expect(detail(f.appHost)).toEqual(['click on button "Slow click" in app', '312 ms: input delay 4 ms, processing 300 ms, presentation 8 ms', 'Longest script: slowClick (298 ms)', 'Updated: app, counter (2 times)']);
    key(tree(f.appHost)[0], 'ArrowDown');
    await settle();
    expect(detail(f.appHost)).toEqual(['keydown on input', '208 ms: input delay 0 ms, processing 200 ms, presentation 8 ms']);
    expect(button(f.appHost, 'Select in Components')).toBeUndefined();
    expect(button(f.appHost, 'Open in Sources')).toBeUndefined();
    await f.stop(true);
  });

  it('shows the activity, selects the owner and opens the script', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const f = await shown(WITH);
    Object.assign(f.host, { openScriptAt: mock(async () => ({ ok: true, message: 'Opened app.ts:3 in Sources' })) });
    await click(last(f.appHost));
    expect(button(f.appHost, 'Open in Sources').title).toBe('Open slowClick in Sources (app.ts) (Alt+O)');
    await click(button(f.appHost, 'Open in Sources'));
    expect((f.host as any).openScriptAt.mock.calls[0]).toEqual(['http://localhost:4173/src/app.ts?t=1', 40]);
    expect(f.announcer.message).toBe('Opened app.ts:3 in Sources');
    Object.assign(f.host, { scriptSiteAt: mock(async () => ({ url: 'http://localhost:4173/src/app.ts', line: 3, column: 5 })) });
    await settle();
    expect(button(f.appHost, 'Open in editor').title).toBe('Open slowClick in JetBrains IDEs (Alt+Shift+O)');
    await click(button(f.appHost, 'Open in editor'));
    await settle();
    expect((f.host.openInEditor.mock.calls[0] as unknown[])[0]).toEqual({ kind: 'site', site: { url: 'http://localhost:4173/src/app.ts', line: 3, column: 5 } });
    await click(button(f.appHost, 'Select in Components'));
    expect(f.shell.selectComponent).toHaveBeenCalledWith('aui-1');
    await click(button(f.appHost, 'Show activity'));
    expect(f.tab.selectedActivity).toBe(0);
    expect(activities(f.appHost)[0].getAttribute('aria-selected')).toBe('true');
    await f.stop(true);
  });

  const ONCLICK = { name: 'BUTTON.onclick', url: '', charPosition: -1, duration: 301 };

  it('names a script without a URL and offers no Open in Sources for it', async () => {
    const f = await shown({ ...WITH, interactions: [{ ...SLOW, start: -5, script: ONCLICK }] });
    await click(last(f.appHost));
    expect(detail(f.appHost)[2]).toBe('Longest script: click → increment() (301 ms)');
    expect(button(f.appHost, 'Open in Sources')).toBeUndefined();
    await f.stop(true);
  });

  it('blames no innocent handler for the second of two quick clicks', async () => {
    const twice = activity(0, 0, 370, 'click → increment()', [
      span(30, 'update', 1, 2, null, { componentId: 'aui-4', name: 'counter', count: 1, label: 'updates' }),
      span(31, 'update', 366, 367, null, { componentId: 'aui-1', name: 'app', count: 1, label: 'updates' }),
    ]);
    const f = await shown(snapshot([{ ...twice, frames: [{ start: 62, duration: 305, blocking: 250, script: ONCLICK }] }], []) as any);
    expect(activities(f.appHost)[0].getAttribute('aria-label')).toBe('click → increment(), 370 ms');
    await f.stop(true);

    const g = await shown({ ...snapshot([{ ...twice, frames: [{ start: 62, duration: 305, blocking: 250, script: ONCLICK }] }], []), interactions: [{ ...SLOW, start: 60, script: ONCLICK }] });
    expect(activities(g.appHost).map((a) => a.getAttribute('aria-label'))).toEqual(['click → increment() and more, 370 ms', 'Slow interactions (1)']);
    expect(button(g.appHost, 'Show in Timeline: click → increment() and more')).toBeDefined();
    await click(row(g.appHost, 'Long frame'));
    expect(detail(g.appHost)).toEqual(['Long frame · 305 ms', 'Longest script: click on button "Slow click" (301 ms)']);
    await click(last(g.appHost));
    expect(detail(g.appHost)).toEqual(['click on button "Slow click" in app', '312 ms: input delay 4 ms, processing 300 ms, presentation 8 ms', 'Updated: app']);
    await g.stop(true);
  });

  it('keeps Show activity but disables live actions for a loaded profile', async () => {
    const f = await render();
    await f.tab.loadFile(new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: '', page: { url: 'http://localhost:4173/', aureliaVersion: 2 }, profile: WITH })], 'p.json'));
    await settle();
    await click(last(f.appHost));
    for (const name of ['Select in Components', 'Open in Sources']) {
      const b = button(f.appHost, name);
      expect([name, b.getAttribute('aria-disabled'), b.title]).toEqual([name, 'true', 'Not available for a loaded profile']);
    }
    await click(button(f.appHost, 'Show activity'));
    expect(f.tab.selectedActivity).toBe(0);
    await f.stop(true);
  });
});

describe('profiler-tab long frames', () => {
  const FRAMES = [
    { start: 2, duration: 180, blocking: 130, script: { name: 'renderChart', url: 'http://localhost:4173/src/app.ts', charPosition: 40, duration: 150.4 } },
    { start: 3, duration: 90, blocking: 40, script: { name: 'BUTTON.onclick', url: '', charPosition: -1, duration: 80 } },
    { start: 5, duration: 60.2, blocking: 10 },
  ];
  const WITH = snapshot([{ ...PROFILE.activities[0], frames: FRAMES }, ...PROFILE.activities.slice(1)], OTHER);
  const openButtons = (root: Element) => [...root.querySelectorAll<HTMLButtonElement>('.profiler-detail .open-actions button')];
  const selected = (root: Element) => rows(root).filter((r) => r.getAttribute('aria-selected') === 'true').map((r) => r.getAttribute('aria-label'));
  const slowClick = (extra: Partial<Activity> = {}) => ({
    ...snapshot([
      activity(0, 0, 40, 'click → increment()', PROFILE.activities[0].spans),
      activity(1, 104, 405, 'click → slowClick()', [span(50, 'update', 405, 405.3, null, { componentId: 'aui-1', name: 'app', count: 1, label: 'updates' })], { frames: [{ start: 102, duration: 303, blocking: 250, script: { name: 'BUTTON.onclick', url: '', charPosition: -1, duration: 301 } }], ...extra }),
    ]),
    interactions: [{ type: 'click', target: 'button "Slow click"', start: 100, duration: 312, inputDelay: 4, processing: 301, presentation: 7 }],
  });

  it('selects the long frame of a slow click after Stop, named after its handler', async () => {
    const f = await shown(slowClick());
    expect(rowNames(f.appHost)).toEqual(['Long frame · click → slowClick(), 303 ms', 'app: 1 update, 0.3 ms']);
    expect(selected(f.appHost)).toEqual(['Long frame · click → slowClick(), 303 ms']);
    expect(detail(f.appHost)).toEqual(['Long frame · click → slowClick() · 303 ms', 'Longest script: click → slowClick() (301 ms)']);
    expect(openButtons(f.appHost).length).toBe(0);
    expect(button(f.appHost, 'Select in Components')).toBeUndefined();
    await f.stop(true);
  });

  const OWNED = { ...slowClick(), interactions: [{ ...slowClick().interactions[0], componentId: 'aui-1', componentName: 'app', script: { name: 'BUTTON.onclick', url: '', charPosition: -1, duration: 301 } }] };
  const methodHost = (profile: ProfileSnapshotV3, exists = true) => Object.assign(makeHost(profile), { hasMethod: mock(async (_componentId: string, _member: string) => exists), openMemberSource: mock(async (): Promise<boolean | { error: string }> => true) });

  it('opens the method of a slow click from its long frame and its interaction', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const host = methodHost(OWNED);
    const f = await render({ host });
    await recordAndStop(f);
    for (const place of ['frame', 'interaction']) {
      if (place === 'interaction') await click(activities(f.appHost).at(-1)!);
      expect([place, openButtons(f.appHost).map((b) => b.title)]).toEqual([place, ['Open slowClick() of app in Sources (Alt+O)', 'Open slowClick() of app in JetBrains IDEs (Alt+Shift+O)']]);
    }
    expect(host.hasMethod.mock.calls as unknown[]).toEqual([['aui-1', 'slowClick']]);
    const [sources, editor] = openButtons(f.appHost);
    await click(sources);
    expect(host.openMemberSource.mock.calls as unknown[]).toEqual([['aui-1', 'slowClick']]);
    await click(editor);
    expect((host.openInEditor.mock.calls[0] as unknown[])[0]).toEqual({ kind: 'member', id: 'aui-1', member: 'slowClick', componentName: 'app' });
    host.openMemberSource.mockResolvedValue({ error: 'gone' });
    await click(sources);
    expect(f.announcer.message).toBe('Could not open slowClick() of app in Sources: It is no longer on the page.');
    await f.stop(true);
  });

  it('has no buttons to a method the component does not have, or for a frame of two interactions', async () => {
    const f = await render({ host: methodHost(OWNED, false) });
    await recordAndStop(f);
    expect(openButtons(f.appHost).length).toBe(0);
    await f.stop(true);

    const host = methodHost({ ...OWNED, interactions: [...OWNED.interactions, { ...OWNED.interactions[0], start: 200 }] });
    const g = await render({ host });
    await recordAndStop(g);
    expect(detail(g.appHost)[1]).toBe('Longest script: click → slowClick() (301 ms)');
    expect(openButtons(g.appHost).length).toBe(0);
    expect(host.hasMethod).not.toHaveBeenCalled();
    await g.stop(true);
  });

  it('disables the way to the method for a loaded profile and does not ask the page', async () => {
    const host = methodHost(OWNED);
    const f = await render({ host });
    await f.tab.loadFile(new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: '', page: { url: 'http://localhost:4173/', aureliaVersion: 2 }, profile: OWNED })], 'p.json'));
    await settle();
    expect(openButtons(f.appHost).map((b) => [b.getAttribute('aria-disabled'), b.title])).toEqual([['true', LOADED_TITLE], ['true', LOADED_TITLE]]);
    await click(openButtons(f.appHost)[0]);
    expect([host.hasMethod.mock.calls.length, host.openMemberSource.mock.calls.length]).toEqual([0, 0]);
    await f.stop(true);
  });

  it('says above Ranked what took longer and is not in it, and opens that activity', async () => {
    const f = await shown(slowClick());
    const line = () => f.appHost.querySelector('.profiler-unranked');
    await click(button(f.appHost, 'Ranked'));
    expect(text(line()!).trim()).toBe('Not ranked: click → slowClick() 301 ms');
    await click(activities(f.appHost)[0]);
    expect(line()).toBeNull();
    await click(allActivities(f.appHost));
    await click(line()!.querySelector('button')!);
    expect([f.tab.selectedActivity, selected(f.appHost)]).toEqual([1, ['Long frame · click → slowClick(), 303 ms']]);
    expect(document.activeElement?.id).toBe('profiler-activity-1');
    await f.stop(true);
  });

  it('has no such line when a component took longer', async () => {
    const f = await shown(slowClick({ end: 730, spans: [span(50, 'update', 405, 730, null, { componentId: 'aui-1', name: 'app', count: 1, label: 'updates' })] }));
    await click(button(f.appHost, 'Ranked'));
    expect(ranked(f.appHost).length).toBe(1);
    expect(f.appHost.querySelector('.profiler-unranked')).toBeNull();
    expect(button(f.appHost, 'Time, sorted descending').title).toBe('Hooks and updates of this component. Without child components and event handlers.');
    await f.stop(true);
  });

  it('shows no view buttons in Slow interactions, and both again with an activity', async () => {
    const f = await shown(slowClick());
    const views = () => ['Waterfall', 'Ranked'].map((name) => !!button(f.appHost, name));
    expect(views()).toEqual([true, true]);
    await click(activities(f.appHost).at(-1)!);
    expect(views()).toEqual([false, false]);
    await click(activities(f.appHost)[0]);
    expect(views()).toEqual([true, true]);
    await f.stop(true);
  });

  it('widens the time axis to hold the long frames', async () => {
    const f = await shown(slowClick({ end: 104.5, spans: [] }));
    const bar = rows(f.appHost)[0].querySelector('.wf-bar') as HTMLElement;
    expect([bar.style.left, bar.style.width]).toEqual(['0.000%', '100.000%']);
    await f.stop(true);
  });

  it('draws a row per long frame before the spans and describes the selected one', async () => {
    const f = await shown(WITH);
    expect(selected(f.appHost)).toEqual(['Navigation to /users/1, 412 ms']);
    expect(rowNames(f.appHost).some((name) => name!.startsWith('Long frame'))).toBe(false);
    await click(activities(f.appHost)[0]);
    expect(rowNames(f.appHost)).toEqual(['Long frame, 180 ms', 'Long frame, 90 ms', 'Long frame, 60 ms', 'counter: 1 update, 1.0 ms']);
    const seen: unknown[] = [];
    for (const frame of rows(f.appHost).slice(0, 3)) {
      await click(frame);
      seen.push([detail(f.appHost), f.appHost.querySelector('.profiler-detail-text')!.getAttribute('title'), openButtons(f.appHost).map((b) => b.getAttribute('aria-label'))]);
    }
    expect(seen).toEqual([
      [['Long frame · 180 ms', 'Longest script: renderChart (150 ms)'], 'blocking 130 ms · app.ts', ['Open renderChart in Sources', 'Open renderChart in editor']],
      [['Long frame · 90 ms', 'Longest script: BUTTON.onclick (80 ms)'], 'blocking 40 ms', []],
      [['Long frame · 60 ms', 'no script attribution'], 'blocking 10 ms', []],
    ]);
    await click(row(f.appHost, 'counter'));
    expect(detail(f.appHost)).toEqual(['counter · 1 binding update · 1.0 ms']);
    expect(f.appHost.querySelector('[aria-label="Long frames"]')).toBeNull();
    await f.stop(true);
  });

  it('moves through the frame rows with the keyboard and finds them with the filter', async () => {
    const f = await shown(WITH);
    await click(activities(f.appHost)[0]);
    const focused = () => document.activeElement?.getAttribute('aria-label');
    rows(f.appHost)[0].focus();
    key(rows(f.appHost)[0], 'End');
    await settle();
    expect(focused()).toBe('counter: 1 update, 1.0 ms');
    key(rows(f.appHost)[3], 'ArrowUp');
    await settle();
    expect(focused()).toBe('Long frame, 60 ms');
    key(rows(f.appHost)[2], 'Enter');
    await settle();
    expect(selected(f.appHost)).toEqual(['Long frame, 60 ms']);
    f.tab.filterText = 'long';
    await settle();
    expect(rowNames(f.appHost)).toEqual(['Long frame, 180 ms', 'Long frame, 90 ms', 'Long frame, 60 ms']);
    expect(f.tab.matchText).toBe('3 matches');
    f.tab.filterText = 'counter';
    await settle();
    expect(rowNames(f.appHost)).toEqual(['counter: 1 update, 1.0 ms']);
    await f.stop(true);
  });

  it('has no row type for a long frame and shows none in Ranked', async () => {
    const f = await shown(WITH);
    await click(activities(f.appHost)[0]);
    expect(f.appHost.querySelectorAll('[aria-label="Row types"] button').length).toBe(0);
    await click(button(f.appHost, 'Ranked'));
    expect(ranked(f.appHost).map((r) => r.querySelector('.ranked-name')!.textContent)).toEqual(['counter']);
    expect(text(f.appHost.querySelector('.profiler-detail')!)).toContain('Select a row to see its details.');
    await f.stop(true);
  });

  it('shows one time per activity, with the longest frame in its title and marked when it outlasts the activity', async () => {
    const f = await shown(snapshot([{ ...PROFILE.activities[0], frames: FRAMES }, { ...PROFILE.activities[1], frames: [FRAMES[0]] }], OTHER));
    expect(activities(f.appHost).map((a) => {
      const time = a.querySelector('.profiler-activity-ms')!;
      return [time.textContent, time.classList.contains('slow'), time.getAttribute('title'), a.getAttribute('aria-label')];
    })).toEqual([
      ['9.0 ms', true, '9.0 ms from the first event to the end of the last row. The rows on the right show each part. 180 ms frame.', 'click → increment(), 9.0 ms, longest frame 180 ms'],
      ['412 ms', false, '412 ms from the first event to the end of the last row. The rows on the right show each part. 180 ms frame.', 'Navigation to /users/1, 412 ms'],
      ['', false, '', 'Other requests (3)'],
    ]);
    expect(activities(f.appHost)[0].textContent).not.toContain('180');
    await f.stop(true);
  });

  it('opens the frame script in Sources and in the editor', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const f = await shown(WITH);
    await click(activities(f.appHost)[0]);
    Object.assign(f.host, {
      openScriptAt: mock(async () => ({ ok: true, message: 'Opened app.ts:3 in Sources' })),
      scriptSiteAt: mock(async () => ({ url: 'http://localhost:4173/src/app.ts', line: 3, column: 5 })),
    });
    const [sources, editor] = openButtons(f.appHost);
    await click(sources);
    expect((f.host as any).openScriptAt.mock.calls[0]).toEqual(['http://localhost:4173/src/app.ts', 40]);
    expect(f.announcer.message).toBe('Opened app.ts:3 in Sources');
    await click(editor);
    await settle();
    expect((f.host as any).scriptSiteAt.mock.calls[0]).toEqual(['http://localhost:4173/src/app.ts', 40]);
    expect((f.host.openInEditor.mock.calls[0] as unknown[])[0]).toEqual({ kind: 'site', site: { url: 'http://localhost:4173/src/app.ts', line: 3, column: 5 } });
    await f.stop(true);
  });

  it('disables the frame actions for a loaded profile', async () => {
    const f = await render();
    await f.tab.loadFile(new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: '', page: { url: 'http://localhost:4173/', aureliaVersion: 2 }, profile: WITH })], 'p.json'));
    await settle();
    await click(activities(f.appHost)[0]);
    const buttons = openButtons(f.appHost);
    expect(buttons.map((b) => [b.getAttribute('aria-disabled'), b.title])).toEqual([['true', 'Not available for a loaded profile'], ['true', 'Not available for a loaded profile']]);
    await f.stop(true);
  });
});

describe('profiler-tab compare', () => {
  const AT = new Date(2026, 11, 6, 14, 12);
  const NAME = 'aurelia-profile-localhost-2026-12-06-1412.json';
  const AFTER = snapshot([
    activity(0, 0, 5, 'Page load', [], { trigger: { kind: 'navigation', text: 'Page load' } }),
    activity(1, 10, 100, 'click → open(1)', [span(1, 'router-hook', 10, 32.3, null, { ...UD, label: 'loading' })]),
  ]);
  const BEFORE = snapshot([
    activity(0, 0, 5, 'click → other()', []),
    activity(1, 5, 8, 'Page load', [], { trigger: { kind: 'navigation', text: 'Page load' } }),
    activity(2, 10, 100, 'click → open(1)', [span(1, 'router-hook', 10, 20, null, { ...UD, label: 'loading' }), span(2, 'activate', 30, 34, null, { componentId: 'aui-3', name: 'user-card' })]),
  ]);
  const file = (profile: ProfileSnapshotV3 = BEFORE) => new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: AT.toISOString(), page: { url: 'http://localhost:4173/users/1', aureliaVersion: 2 }, profile })], NAME);
  const line = (root: Element) => root.querySelector('.profiler-comparing [role="status"]')?.textContent!.replace(/\s+/g, ' ').trim();
  const table = (root: Element) => root.querySelector('table.profiler-compare-table');
  const cells = (root: Element) => [...table(root)!.querySelectorAll('tbody tr')].map((tr) => [...tr.querySelectorAll('th, td')].map((c) => c.textContent!.trim()));
  const select = (root: Element) => root.querySelector('select.profiler-compared-with') as HTMLSelectElement;
  const selectedText = (root: Element) => select(root).options[select(root).selectedIndex]?.textContent!.trim();
  const waterfall = (root: Element) => root.querySelector('[role="tree"][aria-label="Waterfall"]');

  async function comparing() {
    const f = await shown(AFTER);
    await f.tab.compareFile(file());
    await settle();
    return f;
  }

  it('says which file the profile is compared with and makes no page call', async () => {
    const f = await comparing();
    expect(line(f.appHost)).toBe(`Comparing with ${NAME} (saved 2026-12-06 14:12 from http://localhost:4173/users/1).`);
    expect(f.host.getComponentTreeV2).toHaveBeenCalledTimes(1);
    expect(f.host.getPageUrl).toHaveBeenCalledTimes(1);
    await f.stop(true);
  });

  it('shows the Load error for a broken file and keeps the waterfall', async () => {
    const f = await shown(AFTER);
    await f.tab.compareFile(new File(['nope'], 'x.json'));
    await settle();
    expect(f.appHost.querySelector('[role="alert"]')!.textContent!.trim()).toBe('This file is not an Aurelia DevTools profile.');
    expect(f.appHost.querySelector('.profiler-comparing')).toBeNull();
    expect(waterfall(f.appHost)).not.toBeNull();
    await f.stop(true);
  });

  it('replaces the waterfall with a Differences table, largest change first', async () => {
    const f = await comparing();
    expect(waterfall(f.appHost)).toBeNull();
    expect(table(f.appHost)!.querySelector('caption')!.textContent!.trim()).toBe('Differences');
    expect([...table(f.appHost)!.querySelectorAll('thead th')].map((th) => [th.textContent!.trim(), th.getAttribute('scope')])).toEqual([
      ['Component', 'col'],
      ['Step', 'col'],
      ['Before', 'col'],
      ['After', 'col'],
      ['Change', 'col'],
    ]);
    expect(cells(f.appHost)).toEqual([
      ['user-detail', 'loading', '10 ms', '22 ms', '+12 ms'],
      ['user-card', 'activate', '4.0 ms', '–', '−4.0 ms'],
    ]);
    expect([...table(f.appHost)!.querySelectorAll('tbody tr td:last-child')].map((td) => td.className.trim())).toEqual(['num profiler-change pc-change diff-up', 'num profiler-change pc-change diff-down']);
    expect(f.appHost.querySelector('.profiler-compare-unchanged')).toBeNull();
    await f.stop(true);
  });

  it('colours only changes of at least 1 ms and 10% of Before, and reads tiny times as "<0.1 ms"', async () => {
    const row = (id: number, start: number, end: number) => span(id, 'activate', start, end, null, { componentId: `aui-${id}`, name: `c${id}` });
    const f = await shown(snapshot([activity(0, 0, 100, 'click', [row(1, 0, 10.4), row(2, 0, 12), row(3, 0, 0.9), row(4, 0, 3), row(5, 0, 0.13)])]));
    await f.tab.compareFile(file(snapshot([activity(0, 0, 100, 'click', [row(1, 0, 10), row(2, 0, 10), row(3, 0, 0.3), row(5, 0, 0.03)])])));
    await settle();
    const byName = Object.fromEntries([...table(f.appHost)!.querySelectorAll('tbody tr')].map((tr) => [tr.firstElementChild!.textContent!.trim(), tr.querySelector('td:last-child')!.className.trim()]));
    expect(byName).toEqual({
      c1: 'num profiler-change pc-change',
      c2: 'num profiler-change pc-change diff-up',
      c3: 'num profiler-change pc-change',
      c4: 'num profiler-change pc-change diff-up',
      c5: 'num profiler-change pc-change',
    });
    expect(cells(f.appHost).find((r) => r[0] === 'c5')!.slice(2, 4)).toEqual(['<0.1 ms', '0.1 ms']);
    await f.stop(true);
  });

  it('folds rows that did not change into one muted "<n> unchanged" row at the end', async () => {
    const same = (id: number) => span(id, 'activate', 30, 34, null, { componentId: `aui-${id}`, name: `c${id}` });
    const f = await shown(snapshot([activity(0, 0, 100, 'click → open(1)', [span(1, 'router-hook', 10, 32.3, null, { ...UD, label: 'loading' }), same(2), same(3)])]));
    await f.tab.compareFile(file(snapshot([activity(0, 0, 100, 'click → open(1)', [span(1, 'router-hook', 10, 20, null, { ...UD, label: 'loading' }), same(2), same(3)])])));
    await settle();
    expect(cells(f.appHost)).toEqual([
      ['user-detail', 'loading', '10 ms', '22 ms', '+12 ms'],
      ['2 unchanged'],
    ]);
    expect(f.appHost.querySelector('tbody tr:last-child')!.className).toContain('profiler-compare-unchanged');
    await f.stop(true);
  });

  it('says how many rows are not shown after 200', async () => {
    const many = snapshot([activity(0, 0, 500, 'click', Array.from({ length: 212 }, (_, i) => span(i, 'hook', 0, i + 1, null, { label: `h${i}`, name: 'c' })))]);
    const f = await shown(many);
    await f.tab.compareFile(file(snapshot([])));
    await settle();
    expect(cells(f.appHost)).toHaveLength(200);
    expect(f.appHost.querySelector('.profiler-compare-more')!.textContent!.trim()).toBe('and 12 more');
    await f.stop(true);
  });

  it('compares with the file activity of the same trigger and follows the select', async () => {
    const f = await comparing();
    expect(f.appHost.querySelector('label.profiler-compared')!.textContent!.replace(/\s+/g, ' ').trim()).toStartWith('Compared with');
    expect(selectedText(f.appHost)).toBe('click → open(1)');
    expect([...select(f.appHost).options].map((o) => o.textContent!.trim())).toEqual(['No matching activity', 'click → other()', 'Page load', 'click → open(1)']);
    select(f.appHost).selectedIndex = 2;
    select(f.appHost).dispatchEvent(new Event('change'));
    await settle();
    expect(cells(f.appHost)[0]).toEqual(['user-detail', 'loading', '–', '22 ms', '+22 ms']);
    await click(activities(f.appHost)[0]);
    expect(selectedText(f.appHost)).toBe('Page load');
    await f.stop(true);
  });

  it('pairs a dispatch with the longer name an rc.4 file gave it', async () => {
    const f = await shown(snapshot([activity(0, 0, 5, 'click → other()', []), activity(1, 10, 100, 'click → dispatch addLine', [])]));
    await f.tab.compareFile(file(snapshot([activity(0, 0, 5, "click → {'type':'addLine','name':'Pencil'}", []), activity(1, 10, 20, 'click → third()', [])])));
    await settle();
    expect(selectedText(f.appHost)).toBe("click → {'type':'addLine','name':'Pencil'}");
    await f.stop(true);
  });

  it('offers No matching activity when nothing matches', async () => {
    const f = await shown(AFTER);
    await f.tab.compareFile(file(snapshot([activity(0, 0, 5, 'click → other()', [])])));
    await settle();
    expect(selectedText(f.appHost)).toBe('No matching activity');
    expect(cells(f.appHost)[0]).toEqual(['user-detail', 'loading', '–', '22 ms', '+22 ms']);
    await f.stop(true);
  });

  it('closes the comparison with Close comparison, Load and Record', async () => {
    const f = await comparing();
    await click(button(f.appHost, 'Close comparison'));
    expect(f.appHost.querySelector('.profiler-comparing')).toBeNull();
    expect(table(f.appHost)).toBeNull();
    expect(waterfall(f.appHost)).not.toBeNull();
    await f.tab.compareFile(file());
    await f.tab.loadFile(file());
    await settle();
    expect(f.appHost.querySelector('.profiler-comparing')).toBeNull();
    await f.tab.compareFile(file());
    await settle();
    recordBtn(f.appHost).click();
    await settle();
    recordBtn(f.appHost).click();
    await settle();
    expect(f.appHost.querySelector('.profiler-comparing')).toBeNull();
    expect(waterfall(f.appHost)).not.toBeNull();
    await f.stop(true);
  });
  describe("columns", () => {
    beforeEach(() => localStorage.clear());
    const labels = (root: Element | null) => [...(root?.querySelectorAll("[role=\"separator\"]") ?? [])].map((s) => s.getAttribute("aria-label"));
    const menu = async (root: Element, header: Element) => {
      header.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
      await settle();
      return [...root.querySelectorAll<HTMLElement>("[role=\"menu\"] [role^=\"menuitem\"]")];
    };

    it("resizes and hides the ranked list columns", async () => {
      const f = await shown();
      button(f.appHost, "Ranked").click();
      await settle();
      const head = f.appHost.querySelector(".ranked-head")!;
      expect(head.hasAttribute("aria-hidden")).toBe(false);
      expect(labels(head)).toEqual(["Instances", "Start", "Updates", "Average", "Time", "Own time", "Waiting", "Requests"].map((c) => `${c} column width`));
      const view = f.appHost.querySelector<HTMLElement>(".profiler-ranked-view")!;
      head.querySelector("[aria-label=\"Own time column width\"]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
      await settle();
      expect(view.style.getPropertyValue("--col-own")).toBe("32px");
      const items = await menu(f.appHost, head);
      expect(items.map((i) => i.textContent!.trim())).toEqual(["Component", "Instances", "Start", "Updates", "Average", "Time", "Own time", "Waiting", "Requests", "Reset columns"]);
      expect(items.filter((i) => i.getAttribute("aria-checked") === "false").map((i) => i.textContent!.trim())).toEqual(["Start", "Average"]);
      items[7].click();
      await settle();
      expect(view.classList.contains("col-hidden-waiting")).toBe(true);
      await f.stop(true);
    });

    it("resizes the waterfall name column only", async () => {
      const f = await shown();
      const ruler = f.appHost.querySelector(".wf-ruler")!;
      expect(labels(ruler)).toEqual(["Name column width"]);
      expect(ruler.querySelector(".column-menu-btn")).toBeNull();
      ruler.querySelector("[role=\"separator\"]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
      await settle();
      expect(f.appHost.querySelector<HTMLElement>(".wf")!.style.getPropertyValue("--col-name")).toBe("32px");
      expect(JSON.parse(localStorage.getItem("au-devtools.columns.profiler-waterfall")!)).toEqual({ w: { name: 32 }, h: [] });
      await f.stop(true);
    });

    it("resizes and hides the compare table columns", async () => {
      const f = await comparing();
      const head = table(f.appHost)!.querySelector("thead")!;
      expect(labels(head)).toEqual(["Step column width", "Before column width", "After column width", "Change column width"]);
      const items = await menu(f.appHost, head);
      expect(items.map((i) => [i.textContent!.trim(), i.getAttribute("aria-disabled")])).toEqual([
        ["Component", "true"], ["Step", "false"], ["Before", "false"], ["After", "false"], ["Change", "false"], ["Reset columns", null],
      ]);
      items[1].click();
      await settle();
      expect(f.appHost.querySelector(".profiler-compare-scroll")!.classList.contains("col-hidden-step")).toBe(true);
      await f.stop(true);
    });

    it("uses the custom properties with today's widths as defaults", () => {
      const css = readFileSync(resolvePath("src/panel/tabs/profiler-tab.css"), "utf8");
      expect(css).toContain("var(--col-own, 68px)");
      expect(css).toContain("var(--col-count, 64px)");
      expect(css).toContain("var(--col-step, 24ch)");
      expect(readFileSync(resolvePath("src/panel/tabs/profiler-waterfall.css"), "utf8")).toContain("var(--col-name, min(260px, 40cqw))");
    });
  });
});
