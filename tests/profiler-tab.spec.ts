import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { ProfilerTab, EMPTY_TEXT, GONE_TITLE, NOTHING_RECORDED, STATUS_POLL_MS } from '@/panel/tabs/profiler-tab';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import type { Activity, ProfileFrame, ProfileSnapshotV3, ProfileSpan, ProfilingStatus, WaterfallSpan } from '@/shared/types';
import { controlNames, defineElement } from './helpers';

const TabElement = await defineElement('profiler-tab', ProfilerTab, 'src/panel/tabs/profiler-tab.html');

const span = (componentId: string, name: string, start: number, end: number, parentId: string | null = null): ProfileSpan => ({ componentId, name, hook: 'activate', start, end, parentId });
const frame = (index: number, start: number, ms: number, spans: ProfileSpan[] = [], updates: ProfileFrame['updates'] = []): ProfileFrame => ({ index, start, end: start + ms, spans, updates });
// The hook answers with activities; the tab turns them back into these frames until the waterfall view
const snapshot = (frames: ProfileFrame[], truncated = false): ProfileSnapshotV3 => {
  let id = 0;
  const activity = (f: ProfileFrame): Activity => {
    const spans: WaterfallSpan[] = f.spans.map((s) => ({ id: ++id, parent: null, kind: s.hook, label: s.hook, componentId: s.componentId, name: s.name, start: s.start, end: s.end, ...(s.awaited ? { waiting: s.awaited } : {}) }));
    spans.forEach((w, i) => (w.parent = spans.find((p) => p.componentId === f.spans[i].parentId)?.id ?? null));
    const updates: WaterfallSpan[] = f.updates.map((u) => ({ id: ++id, parent: null, kind: 'update', label: 'updates', componentId: u.componentId, name: u.name, start: u.start, end: u.start + u.time, count: u.count }));
    return { index: f.index, start: f.start, end: f.end, trigger: { kind: 'updates', text: 'Updates' }, spans: [...spans, ...updates] };
  };
  return { version: 3, timeOrigin: 0, startedAt: 0, stoppedAt: 100, truncated: truncated ? 'activities' : false, activities: frames.map(activity), otherRequests: [] };
};

const PROFILE = snapshot([
  frame(0, 0, 2, [span('aui-1', 'app-root', 0, 1)]),
  frame(1, 10, 9, [span('aui-1', 'app-root', 10, 18), span('aui-2', 'user-card', 11, 16, 'aui-1'), span('aui-3', 'counter', 16.5, 17.5, 'aui-1')], [{ componentId: 'aui-2', name: 'user-card', count: 2, time: 2, start: 12 }]),
  frame(2, 30, 4, [span('aui-3', 'counter', 30, 31)]),
]);

const status = (extra: Partial<ProfilingStatus> = {}): ProfilingStatus => ({ recording: true, activities: 0, spans: 0, truncated: false, ...extra });

function makeHost(profile: ProfileSnapshotV3 | { error: string } = PROFILE) {
  return {
    startProfiling: mock(async (): Promise<ProfilingStatus | { error: string }> => status()),
    stopProfiling: mock(async () => profile),
    getProfilingStatus: mock(async () => status({ activities: 12 })),
    openInSources: mock(async (): Promise<boolean | { error: string }> => true),
    openInEditor: mock(async () => ({ ok: true, message: 'Opened src/user-card.ts:1 in JetBrains IDEs' })),
    getComponentTreeV2: mock(async () => ({
      version: 2,
      generatedAt: 0,
      apps: [{ componentId: 'aui-1', name: 'app-root', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [{ componentId: 'aui-2', name: 'user-card', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [] }] }],
    })),
  };
}

function makeShell(overrides: Record<string, unknown> = {}) {
  return { aureliaVersion: 2 as number | null, profilerTab: null as unknown, selectComponent: mock(), showTab: mock(), ...overrides };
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
    [TabElement, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
  );
  await fixture.startPromise;
  await settle();
  const tab = shell.profilerTab as ProfilerTab;
  return Object.assign(fixture, { host, shell, tab, announcer });
}

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

const text = (root: Element) => root.textContent!.replace(/\s+/g, ' ');
const button = (root: Element, name: string) => [...root.querySelectorAll('button')].find((b) => (b.querySelector('.btn-text') ?? b).textContent!.trim() === name) as HTMLButtonElement;
const recordBtn = (root: Element) => root.querySelector('button.record-btn') as HTMLButtonElement;
const frames = (root: Element) => [...root.querySelectorAll('[role="listbox"][aria-label="Frames"] [role="option"]')] as HTMLElement[];
const bars = (root: Element) => [...root.querySelectorAll('[role="list"][aria-label="Flame graph"] [role="listitem"]')] as HTMLElement[];
const ranked = (root: Element) => [...root.querySelectorAll('[role="listbox"][aria-label="Ranked components"] [role="option"]')] as HTMLElement[];
const key = (target: Element, k: string, init: KeyboardEventInit = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));

async function recordAndStop(f: Awaited<ReturnType<typeof render>>) {
  recordBtn(f.appHost).click();
  await settle();
  recordBtn(f.appHost).click();
  await settle();
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  mock.restore();
  jest.useRealTimers();
});

describe('profiler-tab states', () => {
  it('orders the toolbar as Record, Clear, views once there is a profile', async () => {
    const f = await render();
    await recordAndStop(f);
    expect(controlNames(f.appHost, '.profiler-toolbar')).toEqual(['Record', '⊘ Clear', 'Flame graph', 'Ranked']);
    await f.tearDown();
  });

  it('has a disabled Clear and no view switch before the first profile', async () => {
    const f = await render();
    expect(controlNames(f.appHost, '.profiler-toolbar')).toEqual(['Record', '⊘ Clear']);
    expect(button(f.appHost, 'Clear').disabled).toBe(true);
    await f.tearDown();
  });

  it('shows the toolbar and the first empty text', async () => {
    const f = await render();
    expect(text(f.appHost)).toContain(EMPTY_TEXT);
    expect(recordBtn(f.appHost).getAttribute('aria-pressed')).toBe('false');
    expect(recordBtn(f.appHost).title).toBe('Record component activity (Ctrl+E)');
    expect(recordBtn(f.appHost).getAttribute('aria-keyshortcuts')).toBe('Control+E');
    expect(button(f.appHost, 'Clear').title).toBe('Clear the profile (Ctrl+L)');
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Record');
    await recordAndStop(f);
    expect(button(f.appHost, 'Flame graph').getAttribute('aria-pressed')).toBe('true');
    expect(button(f.appHost, 'Ranked').getAttribute('aria-pressed')).toBe('false');
    await f.tearDown();
  });

  it('shows the recording text in a polite status, polled once per second while visible', async () => {
    jest.useFakeTimers();
    const now = Date.now();
    const f = await render();
    recordBtn(f.appHost).click();
    await settle();
    expect(recordBtn(f.appHost).getAttribute('aria-pressed')).toBe('true');
    expect(recordBtn(f.appHost).title).toBe('Stop recording (Ctrl+E)');
    expect(recordBtn(f.appHost).textContent!.trim()).toBe('Stop');
    expect(button(f.appHost, 'Clear').disabled).toBe(true);
    jest.setSystemTime(now + 2000);
    jest.advanceTimersByTime(STATUS_POLL_MS);
    await settle();
    expect(f.host.getProfilingStatus).toHaveBeenCalledTimes(1);
    expect(f.appHost.querySelector('[role="status"]')!.textContent).toBe('Recording… 3 s, 12 frames');
    f.appHost.querySelector('.tab-panel')!.setAttribute('hidden', '');
    jest.advanceTimersByTime(STATUS_POLL_MS * 3);
    await settle();
    expect(f.host.getProfilingStatus).toHaveBeenCalledTimes(1);
    await f.tearDown();
  });

  it('fetches the profile when the status reports an automatic stop and says why', async () => {
    jest.useFakeTimers();
    const host = makeHost(snapshot(Array.from({ length: 500 }, (_, i) => frame(i, i * 20, 1, [span('aui-3', 'counter', i * 20, i * 20 + 1)])), true));
    host.getProfilingStatus.mockImplementation(async () => status({ recording: false, activities: 500, truncated: 'activities' }));
    const f = await render({ host });
    recordBtn(f.appHost).click();
    await settle();
    jest.advanceTimersByTime(STATUS_POLL_MS);
    await settle();
    expect(host.stopProfiling).toHaveBeenCalledTimes(1);
    expect(text(f.appHost)).toContain('Recording stopped at the limit of 500 frames.');
    expect(recordBtn(f.appHost).getAttribute('aria-pressed')).toBe('false');
    await f.tearDown();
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
    expect(recordBtn(f.appHost).getAttribute('aria-pressed')).toBe('true');
    await f.tearDown();
  });

  it('says when nothing was recorded', async () => {
    const f = await render({ host: makeHost(snapshot([])) });
    await recordAndStop(f);
    expect(text(f.appHost)).toContain(NOTHING_RECORDED);
    expect(frames(f.appHost)).toHaveLength(0);
    await f.tearDown();
  });

  it('says it needs Aurelia 2 on Aurelia 1, points to the Timeline and has no Record button', async () => {
    const shell = makeShell({ aureliaVersion: 1 });
    const f = await render({ shell });
    expect(f.appHost.querySelector('.notice-title')!.textContent).toBe('The Profiler needs Aurelia 2');
    expect(text(f.appHost)).toContain('This page runs Aurelia 1. The Timeline shows its navigations, messages and errors.');
    expect(recordBtn(f.appHost)).toBeNull();
    button(f.appHost, 'Show in Timeline').click();
    expect(shell.showTab).toHaveBeenCalledWith('timeline');
    await f.tearDown();
  });
});

describe('profiler-tab narrow toolbar', () => {
  it('keeps the Record and Clear words and wraps instead of going icon-only', async () => {
    const f = await render();
    const toolbar = f.appHost.querySelector('.profiler-toolbar')!;
    expect(toolbar.classList.contains('toolbar-wrap')).toBe(true);
    expect([...toolbar.querySelectorAll('.btn-text')].map((b) => b.textContent!.trim()).slice(0, 2)).toEqual(['Record', 'Clear']);
    expect(toolbar.querySelectorAll('.icon-only')).toHaveLength(0);
    await f.tearDown();
  });
});

describe('profiler-tab shortcut', () => {
  it('toggles recording with Ctrl+E while the tab is shown', async () => {
    const f = await render();
    key(window as unknown as Element, 'e', { ctrlKey: true });
    await settle();
    expect(f.host.startProfiling).toHaveBeenCalledTimes(1);
    await f.tearDown();
  });

  it('ignores Ctrl+E while another tab is active', async () => {
    const f = await render();
    f.appHost.querySelector('.tab-panel')!.setAttribute('hidden', '');
    key(window as unknown as Element, 'e', { ctrlKey: true });
    await settle();
    expect(f.host.startProfiling).not.toHaveBeenCalled();
    await f.tearDown();
  });
});

describe('profiler-tab results', () => {
  it('selects the longest frame and names every frame', async () => {
    const f = await render();
    await recordAndStop(f);
    expect(frames(f.appHost).map((o) => o.getAttribute('aria-label'))).toEqual(['Frame 1: 2.0 ms, 1 component', 'Frame 2: 9.0 ms, 3 components', 'Frame 3: 4.0 ms, 1 component']);
    expect(frames(f.appHost).filter((o) => o.getAttribute('aria-selected') === 'true').map((o) => o.getAttribute('aria-label'))).toEqual(['Frame 2: 9.0 ms, 3 components']);
    await f.tearDown();
  });

  it('moves the selected frame with arrows, Home and End', async () => {
    const f = await render();
    await recordAndStop(f);
    const selected = () => frames(f.appHost).findIndex((o) => o.getAttribute('aria-selected') === 'true');
    key(frames(f.appHost)[1], 'ArrowRight');
    await settle();
    expect(selected()).toBe(2);
    key(frames(f.appHost)[2], 'Home');
    await settle();
    expect(selected()).toBe(0);
    key(frames(f.appHost)[0], 'End');
    await settle();
    expect(selected()).toBe(2);
    await f.tearDown();
  });

  it('draws flame bars in depth-first order with one tab stop and selects with the keyboard', async () => {
    const f = await render();
    await recordAndStop(f);
    expect(bars(f.appHost).map((b) => b.getAttribute('aria-label'))).toEqual(['app-root activate 8.0 ms', 'user-card activate 5.0 ms', 'user-card update 2.0 ms', 'counter activate 1.0 ms']);
    expect(bars(f.appHost).map((b) => b.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1']);
    key(bars(f.appHost)[0], 'ArrowDown');
    await settle();
    key(bars(f.appHost)[1], 'Enter');
    await settle();
    expect(bars(f.appHost)[1].getAttribute('class')).toContain('selected');
    expect(text(f.appHost.querySelector('.profiler-detail')!)).toContain('user-card · activate · wall time 5.0 ms · self 5.0 ms · parent app-root');
    await f.tearDown();
  });

  it('has no parent part for a root bar', async () => {
    const f = await render();
    await recordAndStop(f);
    bars(f.appHost)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    expect(f.appHost.querySelector('.profiler-detail-text')!.textContent).toBe('app-root · activate · wall time 8.0 ms · self 2.0 ms');
    await f.tearDown();
  });

  it('ranks components by self plus update time', async () => {
    const f = await render();
    await recordAndStop(f);
    button(f.appHost, 'Ranked').click();
    await settle();
    expect(ranked(f.appHost).map((o) => o.getAttribute('aria-label'))).toEqual(['user-card, 7.0 ms (2 updates), waiting 0.0 ms', 'app-root, 2.0 ms (0 updates), waiting 0.0 ms', 'counter, 1.0 ms (0 updates), waiting 0.0 ms']);
    key(ranked(f.appHost)[0], 'ArrowDown');
    await settle();
    expect(ranked(f.appHost)[1].getAttribute('aria-selected')).toBe('true');
    await f.tearDown();
  });

  it('shows the selected component in the Components tab', async () => {
    const f = await render();
    await recordAndStop(f);
    bars(f.appHost)[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    button(f.appHost, 'Select in Components').click();
    expect(f.shell.selectComponent).toHaveBeenCalledWith('aui-2');
    await f.tearDown();
  });

  it('opens the selected component class in Sources and in the editor', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const host = makeHost();
    host.openInSources.mockResolvedValueOnce({ error: 'boom' });
    const f = await render({ host });
    await recordAndStop(f);
    bars(f.appHost)[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    const sources = f.appHost.querySelector<HTMLButtonElement>('button[aria-label="Open user-card in Sources"]')!;
    expect(sources.textContent!.trim()).toBe('Open in Sources');
    sources.click();
    await settle();
    expect(host.openInSources).toHaveBeenCalledWith('aui-2');
    expect(f.announcer.message).toBe('Could not open user-card in Sources: boom');
    f.appHost.querySelector<HTMLButtonElement>('button[aria-label="Open user-card in editor"]')!.click();
    await settle();
    expect((host.openInEditor.mock.calls[0] as unknown[])[0]).toEqual({ kind: 'component', id: 'aui-2', componentName: 'user-card' });
    await f.tearDown();
  });

  it('disables Select in Components for a component no longer on the page', async () => {
    const f = await render();
    await recordAndStop(f);
    bars(f.appHost)[3].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    const show = button(f.appHost, 'Select in Components');
    expect(show.getAttribute('aria-disabled')).toBe('true');
    expect(show.title).toBe(GONE_TITLE);
    show.click();
    expect(f.shell.selectComponent).not.toHaveBeenCalled();
    for (const label of ['Open counter in Sources', 'Open counter in editor']) {
      const open = f.appHost.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
      expect(open.getAttribute('aria-disabled')).toBe('true');
      expect(open.title).toBe(GONE_TITLE);
      open.click();
    }
    await settle();
    expect(f.host.openInSources).not.toHaveBeenCalled();
    expect(f.host.openInEditor).not.toHaveBeenCalled();
    await f.tearDown();
  });

  it('clears the profile', async () => {
    const f = await render();
    await recordAndStop(f);
    expect(button(f.appHost, 'Clear').title).toBe('Clear the profile (Ctrl+L)');
    button(f.appHost, 'Clear').click();
    await settle();
    expect(frames(f.appHost)).toHaveLength(0);
    expect(text(f.appHost)).toContain(EMPTY_TEXT);
    await f.tearDown();
  });

  it('clears the profile with Ctrl+L while the tab is shown', async () => {
    const f = await render();
    await recordAndStop(f);
    key(window as unknown as Element, 'l', { ctrlKey: true });
    await settle();
    expect(frames(f.appHost)).toHaveLength(0);
    await f.tearDown();
  });
});

describe('profiler-tab awaited time', () => {
  const AWAITED = snapshot([frame(0, 0, 10, [{ ...span('aui-1', 'app-root', 0, 10), awaited: 6 }, span('aui-2', 'user-card', 1, 3, 'aui-1')])]);

  it('draws the awaited part of a bar as its own segment and names it in the detail line', async () => {
    const f = await render({ host: makeHost(AWAITED) });
    await recordAndStop(f);
    const segment = bars(f.appHost)[0].querySelector('.flame-awaited')!;
    expect(segment.getAttribute('x')).toBe('40.000%');
    expect(segment.getAttribute('width')).toBe('60.000%');
    expect(bars(f.appHost)[1].querySelector('.flame-awaited')).toBeNull();
    expect(bars(f.appHost)[0].querySelector('title')!.textContent).toBe('app-root activate 10.0 ms, waiting 6.0 ms');
    bars(f.appHost)[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    expect(f.appHost.querySelector('.profiler-detail-text')!.textContent).toBe('app-root · activate · wall time 10.0 ms · waiting 6.0 ms · self 2.0 ms');
    await f.tearDown();
  });

  it('shows a Waiting column in the ranked chart, apart from the ranked time', async () => {
    const f = await render({ host: makeHost(AWAITED) });
    await recordAndStop(f);
    button(f.appHost, 'Ranked').click();
    await settle();
    expect(text(f.appHost.querySelector('.ranked-head')!).trim()).toBe('Component Time Waiting');
    expect(ranked(f.appHost).map((o) => o.getAttribute('aria-label'))).toEqual(['app-root, 2.0 ms (0 updates), waiting 6.0 ms', 'user-card, 2.0 ms (0 updates), waiting 0.0 ms']);
    expect(ranked(f.appHost).map((o) => o.querySelector('.ranked-awaited')!.textContent)).toEqual(['6.0 ms', '–']);
    ranked(f.appHost)[0].click();
    await settle();
    expect(f.appHost.querySelector('.profiler-detail-text')!.textContent).toBe('app-root · self 2.0 ms · waiting 6.0 ms · updates 0.0 ms (0 updates)');
    await f.tearDown();
  });
});

describe('profiler-tab update bars', () => {
  it('describes a bar of binding updates', async () => {
    const f = await render();
    await recordAndStop(f);
    bars(f.appHost)[2].dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    expect(f.appHost.querySelector('.profiler-detail-text')!.textContent).toBe('user-card · update · 2 binding updates · 2.0 ms');
    await f.tearDown();
  });
});
