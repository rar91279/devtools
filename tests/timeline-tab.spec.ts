import { describe, it, expect, beforeEach, afterEach, mock, spyOn, jest } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { storeRowId } from '@/panel/store-rows';
import { TimelineTab, QUIET_MS } from '@/panel/tabs/timeline-tab';
import { TYPING_PAUSE_MS } from '@/sidebar/typing-pause';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { HighlightSource } from '@/sidebar/components/highlight-source';
import { PropertyList } from '@/sidebar/components/property-list';
import { SplitPane } from '@/sidebar/components/split-pane';
import { StackTrace } from '@/sidebar/components/stack-trace';
import { PREF_HIDE_KEYS, PREF_TIMELINE_BUFFER, PREF_TIMELINE_LAYERS, PREF_TIMELINE_LAYERS_OFF } from '@/sidebar/preferences';
import { formatTimestamp } from '@/sidebar/format';
import type { HookEvent, PanelTimelineRow, ProfileSnapshotV3, StoreActionRecord, StoreSnapshot, TimelineConfig, TimelineLayer, TimelineRow, SourceSite } from '@/shared/types';
import type { Located } from '@/sidebar/source-locator';
import { stubSites, controlNames, defineElement, nextTick, original, typeAndPress, useButtonKeys } from './helpers';
import { NAVIGATION_RETRY_MS } from '@/panel/tabs/navigation-retry';
import { IEditorOpener } from '@/sidebar/editor-opener';
import { saveTimelineFile } from '@/panel/timeline-file';

useButtonKeys();

const TabElement = await defineElement('timeline-tab', TimelineTab, 'src/panel/tabs/timeline-tab.html');
const PropertyListElement = await defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html');
const SplitPaneElement = await defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html');
const StackTraceElement = await defineElement('stack-trace', StackTrace, 'src/sidebar/components/stack-trace.html');

const ALL: TimelineLayer[] = ['events', 'event-bus', 'navigation', 'errors', 'warnings', 'plugins'];
const T0 = new Date(2026, 0, 1, 12, 1, 3, 120).getTime();
let nextSeq = 0;

const row = (extra: Partial<TimelineRow> = {}): TimelineRow => {
  const seq = ++nextSeq;
  return { id: `tl-${seq}`, seq, t: T0, layer: 'events', title: 'click', componentId: 'aui-3', componentName: 'counter', ...extra };
};
const config = (extra: Partial<TimelineConfig> = {}): TimelineConfig => ({ recording: false, layers: ALL, bufferSize: 500, ...extra });

let frames: FrameRequestCallback[];
const runFrame = () => {
  const pending = frames;
  frames = [];
  pending.forEach((cb) => cb(0));
};

function makeHost() {
  return {
    sites: stubSites(),
    configureTimeline: mock(async (cfg: Partial<TimelineConfig>) => config({ ...cfg })),
    getTimeline: mock(async (_since?: number) => ({ rows: [] as TimelineRow[], dropped: 0, config: config() })),
    clearTimeline: mock(async () => true),
    getComponentTreeV2: mock(async () => ({ version: 2, apps: [{ componentId: 'aui-3', name: 'counter', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [] }], generatedAt: 0 })),
    highlight: mock(async (_id: string | null) => true),
    hasMethod: mock(async (_componentId: string, _member: string) => false),
    getStoreSnapshot: mock(async (_name?: string): Promise<unknown> => ({ error: 'x' })),
  };
}

function makeShell(overrides: Record<string, unknown> = {}) {
  let listener: ((rows: TimelineRow[], dropped?: number) => void) | null = null;
  let page: (() => void) | null = null;
  let recordingListener: ((recording: boolean, agent?: boolean, at?: number) => void) | null = null;
  let actionListener: ((events: HookEvent<StoreActionRecord>[]) => void) | null = null;
  return {
    onStoreActions: mock((fn: (events: HookEvent<StoreActionRecord>[]) => void) => {
      actionListener = fn;
      return mock();
    }),
    dispatched: (...records: StoreActionRecord[]) => actionListener?.(records.map((payload, seq) => ({ kind: 'store-action', seq, t: Date.now(), payload }))),
    dispatchedAt: (at: number, ...records: StoreActionRecord[]) => actionListener?.(records.map((payload, seq) => ({ kind: 'store-action', seq, t: at, payload }))),
    onTimelineRecording: mock((fn: (recording: boolean, agent?: boolean, at?: number) => void) => {
      recordingListener = fn;
      return mock();
    }),
    pushRecording: (recording: boolean, agent?: boolean, at?: number) => recordingListener?.(recording, agent, at),
    onPageNavigated: mock((fn: () => void) => {
      page = fn;
      return mock();
    }),
    navigate: () => page?.(),
    timelineBufferSize: 500,
    status: { version: 2 },
    timelineTab: null as unknown,
    onTimelineRows: mock((fn: (rows: TimelineRow[], dropped?: number) => void) => {
      listener = fn;
      return mock();
    }),
    push: (...rows: TimelineRow[]) => listener?.(rows),
    pushDropped: (dropped: number, ...rows: TimelineRow[]) => listener?.(rows, dropped),
    selectComponent: mock(),
    openSettings: mock(),
    setRecording: mock(),
    onTimelineCleared: mock(),
    ...overrides,
  };
}

async function render(options: { host?: ReturnType<typeof makeHost>; shell?: ReturnType<typeof makeShell> } = {}) {
  const host = options.host ?? makeHost();
  const shell = options.shell ?? makeShell();
  const announcer = new Announcer();
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class {
      tab = TabElement;
      shell = shell;
    },
    [TabElement, PropertyListElement, SplitPaneElement, StackTraceElement, HighlightSource, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)]
  );
  await fixture.startPromise;
  fixture.container.get(IEditorOpener).setOrigin('http://localhost:4173');
  fixture.container.get(IEditorOpener).claimOldRoot();
  await settle();
  const tab = shell.timelineTab as TimelineTab;
  return Object.assign(fixture, { host, shell, announcer, tab });
}

async function settle() {
  for (let i = 0; i < 4; i++) await Promise.resolve();
  await tasksSettled();
}

const q = (root: Element, selector: string) => root.querySelector(selector) as HTMLElement | null;
const byLabel = (root: Element, label: string) => q(root, `[aria-label="${label}"]`)!;
const recordBtn = (root: Element) => q(root, 'button[aria-pressed].record-btn')!;
const options = (root: Element) => [...root.querySelectorAll('[role="option"]')] as HTMLElement[];
const chips = (root: Element) => [...root.querySelectorAll('[role="toolbar"][aria-label="Types"] button')] as HTMLElement[];
const key = (target: Element, k: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));

beforeEach(() => {
  localStorage.clear();
  nextSeq = 0;
  frames = [];
  spyOn(window, 'requestAnimationFrame').mockImplementation((cb: FrameRequestCallback) => (frames.push(cb), frames.length));
  spyOn(window, 'cancelAnimationFrame').mockImplementation(() => undefined);
});

afterEach(() => {
  mock.restore();
  jest.useRealTimers();
});

describe('timeline-tab controls', () => {
  it('orders the rows as primary actions, Clear, More actions, then layer chips, then the search row', async () => {
    const { appHost, stop } = await render();
    expect(controlNames(appHost, '.timeline-toolbar, .timeline-layers, search-row')).toEqual([
      'Record', 'Reload and record', 'Clear timeline', 'More actions',
      'DOM events', 'Messages', 'Navigation', 'Errors', 'Warnings',
      'Filter events', 'Use regular expression',
    ]);
    const toolbar = appHost.querySelector('.timeline-toolbar')!;
    expect(toolbar.classList.contains('toolbar-wrap')).toBe(true);
    expect([...toolbar.querySelectorAll('.btn-text')].map((b) => b.textContent!.trim())).toEqual(['Record', 'Reload and record', 'Clear']);
    expect(toolbar.querySelectorAll('.icon-only')).toHaveLength(0);
    await stop(true);
  });

  it('shows the controls with checked chips and the empty text on first open', async () => {
    const { appHost, stop } = await render();
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('false');
    expect([recordBtn(appHost).getAttribute('aria-label'), recordBtn(appHost).title]).toEqual([null, 'Start recording (Ctrl+E)']);
    const clear = byLabel(appHost, 'Clear timeline') as HTMLButtonElement;
    expect([clear.disabled, clear.title]).toEqual([true, 'Nothing to clear (Ctrl+L)']);
    expect(byLabel(appHost, 'Filter events').tagName).toBe('INPUT');
    expect(chips(appHost).map((c) => [c.textContent!.trim(), c.getAttribute('aria-pressed')])).toEqual([
      ['DOM events', 'true'], ['Messages', 'true'], ['Navigation', 'true'], ['Errors', 'true'], ['Warnings', 'true'],
    ]);
    expect(q(appHost, '.timeline-count')).toBeNull();
    expect(recordBtn(appHost).textContent!.trim()).toBe('Record');
    expect(appHost.textContent).toContain('Press Record, use the app, then press Stop. DOM events, messages and navigations show up here.');
    expect(appHost.textContent).toContain('Select an event to see its details.');
    expect(q(appHost, '[role="listbox"]')!.getAttribute('aria-label')).toBe('Timeline events');
    await stop(true);
  });

  it('Record sends the full config, presses the toggle, sets the tab dot and announces', async () => {
    const { appHost, host, shell, announcer, stop } = await render();
    expect(recordBtn(appHost).getAttribute('data-icon')).toBe('record');
    recordBtn(appHost).click();
    await settle();
    expect(host.configureTimeline).toHaveBeenLastCalledWith({ recording: true, layers: ALL, bufferSize: 500 });
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('true');
    expect([recordBtn(appHost).getAttribute('aria-label'), recordBtn(appHost).title]).toEqual([null, 'Stop recording (Ctrl+E)']);
    expect(recordBtn(appHost).textContent!.trim()).toBe('Stop');
    expect(recordBtn(appHost).getAttribute('data-icon')).toBe('stop');
    expect(shell.setRecording).toHaveBeenLastCalledWith('timeline', true);
    expect(announcer.message).toBe('Recording started');
    expect(appHost.textContent).toContain('Recording. Interact with the page.');
    await stop(true);
  });

  it('Clear empties rows, selection and the dropped banner but keeps recording', async () => {
    const { appHost, host, shell, tab, announcer, stop } = await render();
    recordBtn(appHost).click();
    await settle();
    tab.onBufferSizeChanged(50);
    shell.push(...Array.from({ length: 60 }, () => row()));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(appHost.textContent).toContain('Showing the last 50 events. Older ones were dropped.');
    byLabel(appHost, 'Clear timeline').click();
    await settle();
    expect(host.clearTimeline).toHaveBeenCalled();
    expect(shell.onTimelineCleared).toHaveBeenCalledTimes(1);
    expect(options(appHost)).toHaveLength(0);
    expect(appHost.textContent).not.toContain('Older ones were dropped');
    expect(appHost.textContent).toContain('Select an event to see its details.');
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('true');
    expect(announcer.message).toBe('Timeline cleared');
    await stop(true);
  });

  it('chips show counts above 0', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(...Array.from({ length: 42 }, () => row()));
    await settle();
    expect(chips(appHost)[0].textContent!.trim()).toBe('DOM events 42');
    expect(chips(appHost)[1].textContent!.trim()).toBe('Messages');
    expect(chips(appHost)[1].title).toBe('Show or hide event aggregator messages');
    expect(chips(appHost).map((c) => c.classList.contains('chip-empty'))).toEqual([false, true, true, true, true]);
    expect(appHost.querySelector('.chip-check')).toBeNull();
    chips(appHost)[4].click();
    await settle();
    expect(chips(appHost)[4].getAttribute('aria-pressed')).toBe('false');
    await stop(true);
  });

  it('chip counts follow the text filter, also for a chip that is off, and say so in the title', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(...Array.from({ length: 10 }, () => row({ title: 'input' })), row(), row(), row({ layer: 'event-bus', title: 'click:bus', componentId: undefined, componentName: undefined }));
    await settle();
    expect(chips(appHost)[0].textContent!.trim()).toBe('DOM events 12');
    tab.layerOn['event-bus'] = false;
    tab.filter = 'click';
    await settle();
    expect(chips(appHost)[0].textContent!.trim()).toBe('DOM events 2');
    expect(chips(appHost)[0].title).toBe('Show or hide DOM events handled by event bindings, and watched property changes. 2 shown with the current filter');
    expect(chips(appHost)[1].textContent!.trim()).toBe('Messages 1');
    expect(chips(appHost)[2].textContent!.trim()).toBe('Navigation');
    tab.filter = '';
    await settle();
    expect(chips(appHost)[0].textContent!.trim()).toBe('DOM events 12');
    expect(chips(appHost)[0].title).toBe('Show or hide DOM events handled by event bindings, and watched property changes');
    await stop(true);
  });

  it('gives the status bar the kept events, the shown count while chips hide rows, and the matches while filtering', async () => {
    const { shell, tab, stop } = await render();
    shell.push(...Array.from({ length: 10 }, () => row({ title: 'input' })), row(), row({ layer: 'event-bus', title: 'click:bus', componentId: undefined, componentName: undefined }));
    await settle();
    expect([tab.statusItems, tab.matchText]).toEqual([['12 events'], '']);
    tab.layerOn['event-bus'] = false;
    await settle();
    expect(tab.statusItems).toEqual(['12 events', '11 shown']);
    tab.filter = 'click';
    await settle();
    expect([tab.statusItems, tab.matchText]).toEqual([['12 events', '1 shown'], '1 match']);
    await stop(true);
  });

  it('labels the duration column Duration', async () => {
    const { appHost, stop } = await render();
    expect(q(appHost, '.timeline-header .timeline-duration')!.textContent!.trim()).toBe('Duration');
    await stop(true);
  });

  it('toggling a chip sends layers without it, hides its rows and persists', async () => {
    const { appHost, host, shell, stop } = await render();
    shell.push(row(), row({ layer: 'event-bus', title: 'counter:changed', componentId: undefined, componentName: undefined }));
    await settle();
    chips(appHost)[1].click();
    await settle();
    expect(host.configureTimeline).toHaveBeenLastCalledWith({ layers: ['events', 'navigation', 'errors', 'warnings', 'plugins'] });
    expect(options(appHost)).toHaveLength(1);
    expect(chips(appHost)[1].getAttribute('aria-pressed')).toBe('false');
    expect(chips(appHost)[1].textContent!.trim()).toBe('Messages 1');
    expect(JSON.parse(localStorage.getItem(PREF_TIMELINE_LAYERS_OFF)!)).toEqual(['event-bus']);
    await stop(true);
  });

  it('turns every layer on when nothing is saved', async () => {
    const { host, stop } = await render();
    expect(host.configureTimeline.mock.calls[0][0].layers).toEqual(['events', 'event-bus', 'navigation', 'errors', 'warnings', 'plugins']);
    await stop(true);
  });

  it('reads a layer list saved before warnings existed once, with warnings on', async () => {
    localStorage.setItem(PREF_TIMELINE_LAYERS, JSON.stringify(['events', 'navigation', 'errors']));
    const { host, stop } = await render();
    expect(host.configureTimeline.mock.calls[0][0].layers).toEqual(['events', 'navigation', 'errors', 'warnings', 'plugins']);
    expect(JSON.parse(localStorage.getItem(PREF_TIMELINE_LAYERS_OFF)!)).toEqual(['event-bus']);
    expect(localStorage.getItem(PREF_TIMELINE_LAYERS)).toBeNull();
    await stop(true);
  });

  it('keeps warnings off once the user turned them off', async () => {
    const first = await render();
    chips(first.appHost)[4].click();
    await settle();
    await first.stop(true);
    const { host, stop } = await render();
    expect(host.configureTimeline.mock.calls[0][0].layers).toEqual(['events', 'event-bus', 'navigation', 'errors', 'plugins']);
    await stop(true);
  });

  it('all layers off shows the note and Show all turns them back on', async () => {
    const { appHost, stop } = await render();
    for (const chip of chips(appHost)) chip.click();
    await settle();
    expect(appHost.textContent).toContain('All types are off.');
    [...appHost.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Show all')!.click();
    await settle();
    expect(chips(appHost).every((c) => c.getAttribute('aria-pressed') === 'true')).toBe(true);
    await stop(true);
  });
});

describe('timeline-tab page reload', () => {
  it('turns the built-in plugin rows on while recording with the Plugins layer, and again after a reload', async () => {
    const host = Object.assign(makeHost(), { pluginTimeline: mock(async (_on: boolean) => true) });
    const { shell, tab, stop } = await render({ host, shell: makeShell({ hasTimelinePlugins: true, hasI18n: true }) });
    await tab.setRecording(true);
    await tab.setRecording(true);
    shell.navigate();
    await settle();
    tab.toggleLayer('plugins');
    await settle();
    await tab.setRecording(false);
    tab.toggleLayer('plugins');
    await settle();
    expect(host.pluginTimeline.mock.calls.map(([on]) => on)).toEqual([true, true, false]);
    await stop(true);
  });

  it('turns the built-in plugin rows off again when Stop overtakes a slow first on', async () => {
    let resolveOn: (hooked: boolean) => void = () => {};
    const host = Object.assign(makeHost(), {
      pluginTimeline: mock((on: boolean) => on ? new Promise<boolean>((resolve) => { resolveOn = resolve; }) : Promise.resolve(false)),
    });
    const { tab, stop } = await render({ host, shell: makeShell({ hasTimelinePlugins: true, hasI18n: true }) });
    await tab.setRecording(true);
    await tab.setRecording(false);
    resolveOn(true);
    await settle();
    expect(host.pluginTimeline.mock.calls.map(([on]) => on)).toEqual([true, false, false]);
    await stop(true);
  });

  it('keeps the built-in plugin rows off without i18n or Validation', async () => {
    const host = Object.assign(makeHost(), { pluginTimeline: mock(async (_on: boolean) => true) });
    const { tab, stop } = await render({ host, shell: makeShell({ hasTimelinePlugins: true }) });
    await tab.setRecording(true);
    expect(host.pluginTimeline).not.toHaveBeenCalled();
    await stop(true);
  });

  it('resumes a recording as the agent\'s or the user\'s, whoever began it', async () => {
    const host = Object.assign(makeHost(), { reloadAndRecord: mock(async () => true) });
    const { shell, tab, stop } = await render({ host });
    const resumed = async () => {
      shell.navigate();
      await settle();
      return host.configureTimeline.mock.lastCall![0];
    };
    shell.pushRecording(true, true);
    expect(await resumed()).toMatchObject({ recording: true, agent: true });
    expect(await resumed()).toMatchObject({ recording: true, agent: true });
    shell.pushRecording(false);
    await tab.setRecording(true);
    expect(await resumed()).toEqual({ recording: true, layers: ALL, bufferSize: 500 });
    // read instead of pushed: the tab was mounted after the agent's start
    host.getTimeline.mockResolvedValueOnce({ rows: [], dropped: 0, config: config({ recording: true, agent: true }) });
    await tab.catchUp();
    expect(await resumed()).toMatchObject({ recording: true, agent: true });
    await tab.reloadAndRecord();
    expect(await resumed()).not.toHaveProperty('agent');
    await stop(true);
  });

  it('resumes recording on the reloaded page and keeps rows whose seq starts again', async () => {
    const { host, shell, tab, stop } = await render();
    await tab.setRecording(true);
    shell.push(row(), row());
    await settle();
    jest.useFakeTimers();
    host.configureTimeline.mockImplementationOnce(async () => ({ error: 'unavailable' }) as any);
    const calls = host.configureTimeline.mock.calls.length;
    shell.navigate();
    await settle();
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await settle();
    expect(host.configureTimeline.mock.calls.slice(calls).map(([cfg]) => cfg.recording)).toEqual([true, true]);
    nextSeq = 0;
    shell.push(row({ layer: 'navigation', title: 'Page loaded at /old-users → /users/1' }));
    await settle();
    expect(tab.items.map((item) => item.row.title)).toEqual(['click', 'click', 'Page loaded at /old-users → /users/1']);
    await stop(true);
  });

  it('keeps each row once when a snapshot of the same document arrives', async () => {
    const { appHost, host, shell, tab, stop } = await render();
    const nav = (title: string) => row({ layer: 'navigation', title });
    const held = [nav('a'), nav('b'), nav('c')];
    const later = [nav('d'), nav('e'), nav('f'), nav('g')];
    host.getTimeline.mockResolvedValue({ rows: [], dropped: 0, config: config({ recording: true }), timeOrigin: 1733480000000.5 } as any);
    await tab.setRecording(true);
    shell.push(...held);
    await settle();
    host.getTimeline.mockResolvedValue({ rows: [...held, ...later], dropped: 0, config: config({ recording: true }), timeOrigin: 1733480000000.5 } as any);
    await tab.catchUp();
    await settle();
    expect(tab.items.length).toBe(7);
    expect(chips(appHost).find((c) => c.textContent!.includes('Navigation'))!.textContent!.trim()).toBe('Navigation 7');
    await stop(true);
  });

  it('reads again from the start once when the document changed', async () => {
    const { host, shell, tab, stop } = await render();
    host.getTimeline.mockResolvedValue({ rows: [], dropped: 0, config: config({ recording: true }), timeOrigin: 1 } as any);
    await tab.catchUp();
    await tab.setRecording(true);
    shell.push(row(), row());
    await settle();
    host.getTimeline.mockClear();
    host.getTimeline.mockResolvedValue({ rows: [], dropped: 0, config: config({ recording: true }), timeOrigin: 2 } as any);
    await tab.catchUp();
    expect(host.getTimeline.mock.calls.map((call: unknown[]) => call[0])).toEqual([2, 0]);
    await stop(true);
  });

  it('does not start recording on a reload while stopped', async () => {
    const { host, shell, stop } = await render();
    const calls = host.configureTimeline.mock.calls.length;
    shell.navigate();
    await settle();
    expect(host.configureTimeline.mock.calls.length).toBe(calls);
    await stop(true);
  });

  const reloaded = async () => {
    const view = await render();
    await view.tab.setRecording(true);
    jest.useFakeTimers();
    view.host.getTimeline.mockClear();
    return view;
  };

  it('reads again when the first read after a reload is empty', async () => {
    const { host, shell, tab, stop } = await reloaded();
    const pageLoad = row({ layer: 'navigation', title: 'Page loaded at /' });
    host.getTimeline.mockResolvedValueOnce({ rows: [], dropped: 0, config: config({ recording: true }) });
    host.getTimeline.mockResolvedValueOnce({ rows: [pageLoad], dropped: 0, config: config({ recording: true }) });
    shell.navigate();
    await settle();
    expect(tab.items.length).toBe(0);
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await settle();
    expect(tab.items.map((item) => item.row.title)).toEqual(['Page loaded at /']);
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS * 3);
    await settle();
    expect(host.getTimeline).toHaveBeenCalledTimes(2);
    await stop(true);
  });

  it('reads once after a reload when the first read has rows', async () => {
    const { host, shell, tab, stop } = await reloaded();
    host.getTimeline.mockResolvedValueOnce({ rows: [row({ layer: 'navigation', title: 'Page loaded at /' })], dropped: 0, config: config({ recording: true }) });
    shell.navigate();
    await settle();
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS * 3);
    await settle();
    expect(tab.items.length).toBe(1);
    expect(host.getTimeline).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('stops reading again after a reload once a pushed row arrived', async () => {
    const { host, shell, tab, stop } = await reloaded();
    host.getTimeline.mockResolvedValue({ rows: [], dropped: 0, config: config({ recording: true }) });
    shell.navigate();
    await settle();
    nextSeq = 0;
    shell.push(row({ layer: 'navigation', title: 'Page loaded at /' }));
    await settle();
    for (let i = 0; i < 3; i++) {
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await settle();
    }
    expect(tab.items.length).toBe(1);
    expect(host.getTimeline.mock.calls.length).toBeLessThanOrEqual(2);
    await stop(true);
  });
});

describe('timeline-tab read errors', () => {
  it('a good read clears the error of a failed read, and of nothing else', async () => {
    const { host, tab, stop } = await render();
    host.getTimeline.mockResolvedValueOnce({ error: 'no execution context' } as any);
    await tab.catchUp();
    expect(tab.error).toContain('no execution context');
    await tab.catchUp();
    expect(tab.error).toBeNull();
    (tab as any).fail('Could not stop', () => {});
    await tab.catchUp();
    expect(tab.error).toBe('Could not stop');
    await stop(true);
  });
});

describe('timeline-tab reload and record', () => {
  const withReload = (result: boolean) => Object.assign(makeHost(), { reloadAndRecord: mock(async (_cfg: unknown) => result) });

  it('reloads with the active layers and limit, clears the list and shows recording', async () => {
    const host = withReload(true);
    host.getTimeline.mockResolvedValue({ rows: [], dropped: 0, config: config({ layers: ['errors', 'navigation'] }) });
    const { appHost, shell, tab, announcer, stop } = await render({ host: host as any });
    shell.push(row());
    await settle();
    const button = byLabel(appHost, 'Reload and record');
    expect(button.getAttribute('title')).toBe('Reload the page and record from the start (Ctrl+Shift+E)');
    const announce = spyOn(announcer, 'announce');
    button.click();
    await settle();
    expect(host.reloadAndRecord).toHaveBeenCalledWith({ layers: ['navigation', 'errors'], bufferSize: 500 });
    expect(tab.items).toEqual([]);
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('true');
    expect(shell.setRecording).toHaveBeenLastCalledWith('timeline', true);
    expect(announce).toHaveBeenCalledWith('Reloading the page and recording');
    await stop(true);
  });

  it('Ctrl+Shift+E reloads and records, Ctrl+E still only toggles recording', async () => {
    const host = withReload(true);
    const { appHost, stop } = await render({ host: host as any });
    const list = q(appHost, '.timeline-list')!;
    key(list, 'E', { ctrlKey: true, shiftKey: true });
    await settle();
    expect(host.reloadAndRecord).toHaveBeenCalledTimes(1);
    key(list, 'e', { ctrlKey: true });
    await settle();
    expect(host.reloadAndRecord).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('shows an error with Retry when the page cannot be reloaded', async () => {
    const host = withReload(false);
    const { appHost, stop } = await render({ host: host as any });
    byLabel(appHost, 'Reload and record').click();
    await settle();
    expect(appHost.textContent).toContain('Could not reload the page');
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('false');
    await stop(true);
  });
});

describe('timeline-tab list', () => {
  it('starts the Event section with Subscribers and leaves out what the row shows', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row(), row({ layer: 'event-bus', title: 'user:login', componentId: undefined, componentName: undefined, detail: { channel: 'user:login', subscribers: 2 } }));
    await settle();
    const eventRows = () => [...appHost.querySelectorAll('.timeline-detail dl.facts dt')].map((dt) => [dt.textContent!.trim(), dt.nextElementSibling!.textContent!.trim()]);
    options(appHost)[0].click();
    await settle();
    expect(eventRows()).toEqual([['Subscribers', '2']]);
    expect(options(appHost)[0].querySelector('.timeline-component')!.textContent).toBe('');
    expect(eventRows().map(([name]) => name)).not.toContain('layer');
    expect(eventRows().map(([name]) => name)).not.toContain('listeners');
    expect(eventRows().map(([name]) => name)).not.toContain('subscribers');
    options(appHost)[1].click();
    await settle();
    expect(eventRows()).toEqual([]);
    expect(eventRows().map(([name]) => name)).not.toContain('Subscribers');
    await stop(true);
  });

  it('filters after 150 ms over title, component, target and channel without a host call', async () => {
    const { appHost, host, shell, tab, stop } = await render();
    shell.push(row({ detail: { target: 'button.increment' } }), row({ layer: 'event-bus', title: 'counter:changed', componentId: undefined, componentName: undefined, detail: { channel: 'counter:changed' } }));
    await settle();
    const calls = host.configureTimeline.mock.calls.length;
    jest.useFakeTimers();
    tab.filterText = 'CHANG';
    jest.advanceTimersByTime(TYPING_PAUSE_MS - 1);
    await settle();
    expect(options(appHost)).toHaveLength(2);
    jest.advanceTimersByTime(1);
    await settle();
    expect(options(appHost).map((o) => o.getAttribute('aria-label')!.split(', ')[2])).toEqual(['counter:changed']);
    tab.filterText = 'INCREMENT';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    await settle();
    expect(options(appHost)).toHaveLength(1);
    tab.filterText = 'zzz';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    await settle();
    expect(appHost.textContent).toContain('No events of the selected types match "zzz".');
    [...appHost.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Clear filter')!.click();
    await settle();
    expect(options(appHost)).toHaveLength(2);
    expect(host.configureTimeline.mock.calls.length).toBe(calls);
    await stop(true);
  });

  it('filters by regular expression with the .* toggle, keeps all rows for an invalid pattern and remembers the toggle', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(
      row({ layer: 'event-bus', title: 'counter:changed', componentId: undefined, componentName: undefined }),
      row({ layer: 'event-bus', title: 'wizard:step', componentId: undefined, componentName: undefined }),
      row({ layer: 'event-bus', title: 'user:login', componentId: undefined, componentName: undefined })
    );
    await settle();
    const toggle = byLabel(appHost, 'Use regular expression');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    jest.useFakeTimers();
    tab.filterText = 'counter|wizard';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    await settle();
    expect(options(appHost)).toHaveLength(0);
    toggle.click();
    await settle();
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('au-devtools.filter-regex.timeline')).toBe('true');
    expect(options(appHost)).toHaveLength(2);
    tab.filterText = 'counter(';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    await settle();
    const input = q(appHost, 'search-row input')!;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('title')).toBe('Invalid regular expression');
    expect(options(appHost)).toHaveLength(3);
    await stop(true);
    const again = await render();
    expect(byLabel(again.appHost, 'Use regular expression').getAttribute('aria-pressed')).toBe('true');
    await again.stop(true);
  });

  it('puts the cursor into the filter on Clear filter', async () => {
    const { appHost, shell, tab, stop } = await render();
    document.body.appendChild(appHost);
    shell.push(row());
    tab.filterText = tab.filter = 'zzz';
    await settle();
    ([...appHost.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Clear filter') as HTMLElement).click();
    await settle();
    expect([tab.filterText, document.activeElement!.getAttribute('aria-label')]).toEqual(['', 'Filter events']);
    await stop(true);
  });

  it('Enter before the typing pause ends goes to the first matching event', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row({ title: 'wizard:step' }), row({ title: 'user:login' }));
    await settle();
    expect(await typeAndPress(appHost, 'Filter events', 'wizard', 'Enter')).toContain('wizard:step');
    expect(options(appHost)).toHaveLength(1);
    await stop(true);
  });

  it('names options "time, Type, title, component" with a type word', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row(), row({ layer: 'navigation', title: 'navigation-end', componentId: undefined, componentName: undefined }));
    await settle();
    const time = formatTimestamp(T0);
    expect(options(appHost).map((o) => o.getAttribute('aria-label'))).toEqual([`${time}, Navigation, navigation-end, -`, `${time}, DOM events, click, counter`]);
    expect([...appHost.querySelectorAll('[role="option"] .timeline-tag')].map((t) => t.textContent!.trim())).toEqual(['Navigation', 'DOM event']);
    expect(q(appHost, '.timeline-header .timeline-tag')!.textContent!.trim()).toBe('Type');
    expect(q(appHost, '[role="option"] .timeline-time-short')!.textContent!.trim()).toBe(time.slice(6));
    await stop(true);
  });

  it('says "click: handler threw" for an event whose handler threw', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row({ detail: { error: 'boom' } }));
    await settle();
    const title = q(appHost, '[role="option"] .timeline-title')!;
    expect(title.textContent!.trim()).toBe('click: handler threw');
    expect(title.classList.contains('error')).toBe(true);
    await stop(true);
  });
});

describe('timeline-tab names of DOM event rows', () => {
  const NAMED = { target: 'button.store-code-btn', handler: 'addFromCode()' };
  const names = (root: Element) => options(root).map((o) => q(o, '.timeline-title')!.textContent!.trim());

  it('names the row after its handler, else after its element, else after the event', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row(), row({ detail: { target: 'button.store-code-btn' } }), row({ detail: { ...NAMED } }));
    await settle();
    expect(names(appHost)).toEqual(['click → addFromCode()', 'click button.store-code-btn', 'click']);
    await stop(true);
  });

  it('says that the handler threw behind the name, also in the accessible name', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row({ detail: { target: 'button.x', error: 'boom' } }), row({ detail: { target: 'button.x', handler: 'fail()', error: 'boom' } }));
    await settle();
    expect(names(appHost)).toEqual(['click → fail(): handler threw', 'click button.x: handler threw']);
    expect(options(appHost)[0].getAttribute('aria-label')).toBe(`${formatTimestamp(T0)}, DOM events, click → fail(): handler threw, counter`);
    await stop(true);
  });

  it('shows the name in the accessible name and the detail header, without a Handler line', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row({ detail: { ...NAMED } }));
    await settle();
    expect(options(appHost)[0].getAttribute('aria-label')).toBe(`${formatTimestamp(T0)}, DOM events, click → addFromCode(), counter`);
    options(appHost)[0].click();
    await settle();
    expect(q(appHost, '.detail-name')!.textContent).toBe('click → addFromCode()');
    expect([...appHost.querySelectorAll('.timeline-detail dl.facts dt')].map((dt) => dt.textContent!.trim())).toEqual(['Target']);
    await stop(true);
  });

  it('shortens a dispatched action to its type, with the whole handler in the tooltip', async () => {
    const { appHost, shell, tab, stop } = await render();
    const handlers = ["{'type':'increment'}", "dispatch({ type: 'increment' })", "{'text':'item','type':'addItem'}", "{'type':kind}", "{'text':{'type':'inner'}}", 'dispatch(action)'];
    shell.push(...handlers.map((handler) => row({ detail: { target: 'button.x', handler } })));
    await settle();
    const hint = '\nDouble-click or Alt+Enter: Select in Components';
    expect(options(appHost).every((o) => q(o, '.timeline-title')!.title.endsWith(hint))).toBe(true);
    const tip = (o: HTMLElement) => q(o, '.timeline-title')!.title.replace(hint, '');
    expect(options(appHost).map((o) => [q(o, '.timeline-title')!.textContent, tip(o)]).reverse()).toEqual([
      ['click → dispatch increment', "click → {'type':'increment'}"],
      ['click → dispatch increment', "click → dispatch({ type: 'increment' })"],
      ['click → dispatch addItem', "click → {'text':'item','type':'addItem'}"],
      ["click → {'type':kind}", "click → {'type':kind}"],
      ["click → {'text':{'type':'inner'}}", "click → {'text':{'type':'inner'}}"],
      ['click → dispatch(action)', 'click → dispatch(action)'],
    ]);
    options(appHost)[5].click();
    await settle();
    const head = q(appHost, '.detail-name')!;
    expect([head.textContent, head.title]).toEqual(['click → dispatch increment', "click → {'type':'increment'}"]);
    tab.filter = "'text':'item'";
    await settle();
    expect(tab.visibleItems.map((item) => item.title)).toEqual(['click → dispatch addItem']);
    await stop(true);
  });

  it('finds a row by its handler, and still by the whole event type as a regular expression', async () => {
    const { shell, tab, stop } = await render();
    shell.push(row({ detail: { ...NAMED } }), row({ detail: { target: 'button.increment', handler: 'increment()' } }));
    await settle();
    const shown = () => tab.visibleItems.map((item) => item.row.detail!.handler);
    tab.filter = 'addfrom';
    await settle();
    expect(shown()).toEqual(['addFromCode()']);
    tab.filter = '^click$';
    tab.regex = true;
    await settle();
    expect(shown()).toEqual(['increment()', 'addFromCode()']);
    await stop(true);
  });

  it('keeps the event type for an exclude rule and a copied row', async () => {
    const shell: any = makeShell({ excludeRules: [] });
    shell.addExcludeRule = mock();
    const { appHost, tab, stop } = await render({ shell });
    const writeText = mock(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    shell.push(row({ detail: { ...NAMED } }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(tab.excludeEventTitle).toBe('Stop recording click (DOM event)');
    tab.excludeEvent();
    expect(shell.addExcludeRule.mock.calls).toEqual([[{ on: 'event', layer: 'events', title: 'click' }]]);
    key(options(appHost)[0], 'c', { ctrlKey: true });
    expect(writeText).toHaveBeenCalledWith(`${formatTimestamp(T0)}\tDOM events\tclick\tcounter`);
    await stop(true);
  });

  it('names the rows of a saved file and leaves plugin and changed value rows alone', async () => {
    const { tab, stop } = await render();
    const rows = [row({ detail: { ...NAMED } }), row({ layer: 'plugins', title: 'saved', detail: { handler: 'x()' } }), row({ title: 'counter.value', detail: { change: 'watched', from: '0', to: '1' } })];
    const file = saveTimelineFile(rows, { url: 'http://localhost/', aureliaVersion: 2 }, 0, new Date(T0));
    expect(JSON.parse(file).rows[0].title).toBe('click');
    await tab.loadFile(new File([file], 'saved.json'));
    expect(tab.shownItems.map((item) => item.title)).toEqual(['click → addFromCode()', 'saved', 'counter.value: 0 → 1']);
    await stop(true);
  });
});

describe('timeline-tab buffer and catch-up', () => {
  it('caps the UI buffer, shows the drop notice and announces drops', async () => {
    const { appHost, shell, tab, announcer, stop } = await render();
    tab.onBufferSizeChanged(50);
    shell.push(...Array.from({ length: 60 }, () => row()));
    await settle();
    expect(options(appHost)).toHaveLength(50);
    expect(options(appHost)[0].id).toBe('timeline-row-0-tl-60');
    expect(options(appHost)[49].id).toBe('timeline-row-0-tl-11');
    expect(appHost.textContent).toContain('Showing the last 50 events. Older ones were dropped.');
    expect(announcer.message).toBe('10 events dropped');
    tab.bufferSize = 5000;
    expect(tab.droppedText).toBe('Showing the last 5,000 events. Older ones were dropped.');
    await stop(true);
  });

  it('sends a changed limit to the hook', async () => {
    const { host, tab, stop } = await render();
    tab.onBufferSizeChanged(1000);
    expect(host.configureTimeline).toHaveBeenLastCalledWith({ bufferSize: 1000 });
    await stop(true);
  });

  it('the banner button opens the settings on the buffer field', async () => {
    const { appHost, shell, tab, stop } = await render();
    tab.onBufferSizeChanged(50);
    shell.push(...Array.from({ length: 51 }, () => row()));
    await settle();
    [...appHost.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Change limit')!.click();
    expect(shell.openSettings).toHaveBeenCalledWith('timeline-buffer-size');
    await stop(true);
  });

  it('shows a note when the selected row is dropped', async () => {
    const { appHost, shell, tab, stop } = await render();
    tab.onBufferSizeChanged(50);
    shell.push(...Array.from({ length: 50 }, () => row()));
    await settle();
    options(appHost)[49].click();
    shell.push(row());
    await settle();
    expect(appHost.textContent).toContain('This event was dropped from the buffer.');
    await stop(true);
  });

  it('adds catch-up drops to the banner', async () => {
    const host = makeHost();
    host.getTimeline.mockResolvedValue({ rows: [row()], dropped: 7, config: config() });
    const { appHost, stop } = await render({ host });
    expect(appHost.textContent).toContain('Showing the last 500 events. Older ones were dropped.');
    await stop(true);
  });

  it('pushes persisted settings without recording before the first getTimeline', async () => {
    localStorage.setItem(PREF_TIMELINE_LAYERS, JSON.stringify(['events', 'lifecycle', 'navigation']));
    localStorage.setItem(PREF_TIMELINE_BUFFER, '1000');
    const host = makeHost();
    const order: string[] = [];
    host.configureTimeline.mockImplementation(async (cfg) => (order.push('configure'), config(cfg)));
    host.getTimeline.mockImplementation(async () => (order.push('get'), { rows: [], dropped: 0, config: config() }));
    const { stop } = await render({ host, shell: makeShell({ timelineBufferSize: 1000 }) });
    expect(host.configureTimeline.mock.calls[0][0]).toEqual({ layers: ['events', 'navigation', 'warnings', 'plugins'], bufferSize: 1000 });
    expect(order.slice(0, 2)).toEqual(['configure', 'get']);
    await stop(true);
  });

  it('dims the list while catching up and reads from the last seq on show', async () => {
    const host = makeHost();
    let resolve!: (v: any) => void;
    const { appHost, shell, tab, stop } = await render({ host });
    shell.push(row(), row());
    await settle();
    host.getTimeline.mockImplementation(() => new Promise((r) => (resolve = r)));
    const pending = tab.catchUp();
    await settle();
    expect(host.getTimeline).toHaveBeenLastCalledWith(2);
    expect(q(appHost, '.timeline-list')!.classList.contains('loading')).toBe(true);
    resolve({ rows: [row()], dropped: 0, config: config() });
    await pending;
    await settle();
    expect(q(appHost, '.timeline-list')!.classList.contains('loading')).toBe(false);
    expect(options(appHost)).toHaveLength(3);
    await stop(true);
  });

  it('adopts recording and layers from the snapshot on reopen', async () => {
    const host = makeHost();
    host.getTimeline.mockResolvedValue({ rows: [], dropped: 0, config: config({ recording: true, layers: ['events', 'navigation'] }) });
    const { appHost, stop } = await render({ host });
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('true');
    expect([recordBtn(appHost).getAttribute('aria-label'), recordBtn(appHost).title]).toEqual([null, 'Stop recording (Ctrl+E)']);
    expect(chips(appHost).map((c) => c.getAttribute('aria-pressed'))).toEqual(['true', 'false', 'true', 'false', 'false']);
    await stop(true);
  });

  it('shows an alert with Retry when configure fails, and Retry recovers', async () => {
    const { appHost, host, stop } = await render();
    host.configureTimeline.mockResolvedValueOnce({ error: 'boom' } as any);
    recordBtn(appHost).click();
    await settle();
    const alert = q(appHost, '[role="alert"]')!;
    expect(alert.textContent).toContain('Could not start recording: boom');
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('false');
    [...alert.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Retry')!.click();
    await settle();
    expect(q(appHost, '[role="alert"]')).toBeNull();
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('true');
    await stop(true);
  });
});

describe('timeline-tab stream gaps', () => {
  const deferred = () => {
    let resolve!: (rows: TimelineRow[]) => void;
    const promise = new Promise<{ rows: TimelineRow[]; dropped: number; config: TimelineConfig }>((r) => (resolve = (rows) => r({ rows, dropped: 0, config: config({ recording: true }) })));
    return { promise, resolve };
  };

  it('pulls after the last row once when a batch reports dropped events and shows every row once', async () => {
    const { appHost, host, shell, stop } = await render();
    shell.push(row(), row());
    await settle();
    const lost = [row(), row(), row()];
    const late = row();
    host.getTimeline.mockClear();
    host.getTimeline.mockResolvedValue({ rows: [...lost, late], dropped: 0, config: config() });
    shell.pushDropped(3, late);
    await settle();
    expect(host.getTimeline.mock.calls).toEqual([[2]]);
    expect(options(appHost).map((o) => o.id)).toEqual([6, 5, 4, 3, 2, 1].map((n) => `timeline-row-0-tl-${n}`));
    await stop(true);
  });

  it('pulls instead of appending past a seq gap', async () => {
    const { host, shell, tab, stop } = await render();
    shell.push(row(), row());
    await settle();
    const lost = [row(), row(), row()];
    const after = [row(), row()];
    const pull = deferred();
    host.getTimeline.mockClear();
    host.getTimeline.mockReturnValue(pull.promise);
    shell.push(...after);
    await settle();
    expect(host.getTimeline.mock.calls).toEqual([[2]]);
    expect(tab.items.map((item) => item.row.seq)).toEqual([1, 2]);
    pull.resolve([...lost, ...after]);
    await settle();
    expect(tab.items.map((item) => item.row.seq)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    await stop(true);
  });

  it('pulls once more when gaps arrive during a pull, and appends rows that follow on', async () => {
    const { host, shell, tab, stop } = await render();
    shell.push(row());
    await settle();
    const rows = Array.from({ length: 8 }, () => row());
    const first = deferred();
    const second = deferred();
    host.getTimeline.mockClear();
    host.getTimeline.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    shell.push(rows[2]);
    shell.pushDropped(1, rows[4]);
    shell.push(rows[6]);
    await settle();
    expect(host.getTimeline.mock.calls).toEqual([[1]]);
    first.resolve(rows.slice(0, 5));
    await settle();
    expect(host.getTimeline.mock.calls).toEqual([[1], [6]]);
    shell.push(rows[5]);
    second.resolve(rows.slice(5));
    await settle();
    expect(host.getTimeline).toHaveBeenCalledTimes(2);
    expect(tab.items.map((item) => item.row.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    await stop(true);
  });
});

describe('timeline-tab detail', () => {
  it('shows Event and Payload sections, Select in Components in the action row and keeps the selection', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(row({ detail: { target: 'button.increment' }, payload: { isTrusted: true, clientX: 3 } }));
    await settle();
    options(appHost)[0].click();
    await settle();
    const detail = q(appHost, '[role="region"][aria-label="Details"]')!;
    const titles = [...detail.querySelectorAll('.section-title')].map((t) => t.textContent!.trim());
    expect(titles).toEqual(['Details', 'Payload']);
    expect(detail.textContent).toContain('button.increment');
    expect(detail.textContent).toContain('clientX');
    const select = q(detail, '.detail-actions .timeline-component-link')!;
    expect([select.textContent!.trim(), select.getAttribute('title'), select.getAttribute('aria-disabled')]).toEqual(['Select in Components', 'Select counter in Components (Alt+C)', 'false']);
    expect(q(detail, '.detail-actions button')!.className).toContain('timeline-component-link');
    shell.push(row(), row());
    tab.filterText = 'nothing';
    await settle();
    expect(options(appHost).at(-1)!.getAttribute('aria-selected')).toBe('true');
    expect(detail.textContent).toContain('button.increment');
    await stop(true);
  });

  it('hides Payload when there is none', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row({ layer: 'navigation', title: 'navigation-start' }));
    await settle();
    options(appHost)[0].click();
    await settle();
    const titles = [...appHost.querySelectorAll('[aria-label="Details"] .section-title')].map((t) => t.textContent!.trim());
    expect(titles).toEqual(['Details']);
    await stop(true);
  });

  it('disables Select in Components for a detached component', async () => {
    const host = makeHost();
    host.getComponentTreeV2.mockResolvedValue({ version: 2, apps: [], generatedAt: 0 } as any);
    const { appHost, shell, stop } = await render({ host });
    shell.push(row());
    await settle();
    options(appHost)[0].click();
    await settle();
    const select = q(appHost, '.timeline-component-link')!;
    expect([select.getAttribute('aria-disabled'), select.getAttribute('title')]).toEqual(['true', 'This component is no longer on the page.']);
    for (const type of ['click', 'click', 'dblclick']) options(appHost)[0].dispatchEvent(new MouseEvent(type, { bubbles: true }));
    expect(shell.selectComponent).not.toHaveBeenCalled();
    await stop(true);
  });

  it('highlights through highlight-source and never calls highlight itself', async () => {
    const { appHost, host, shell, stop } = await render();
    shell.push(row({ componentId: undefined, componentName: undefined }), row());
    await settle();
    const [withId, without] = options(appHost);
    withId.dispatchEvent(new MouseEvent('mouseenter'));
    runFrame();
    withId.dispatchEvent(new MouseEvent('mouseleave'));
    runFrame();
    without.dispatchEvent(new MouseEvent('mouseenter'));
    runFrame();
    expect(host.highlight.mock.calls).toEqual([['aui-3'], [null]]);
    const source = readFileSync(resolvePath(__dirname, '../src/panel/tabs/timeline-tab.ts'), 'utf8');
    const template = readFileSync(resolvePath(__dirname, '../src/panel/tabs/timeline-tab.html'), 'utf8');
    expect(template).toMatch(/role="option"[^>]*highlight-source.bind="highlightId\(item, page\)"/);
    expect(source).not.toMatch(/\.highlight\(/);
    await stop(true);
  });

  it('Message row: shows "Show in Messaging" only on message rows and opens Messaging for the channel', async () => {
    const showMessagingChannel = mock((_name: string) => undefined);
    const { appHost, shell, stop } = await render({ shell: makeShell({ showMessagingChannel }) });
    shell.push(row({ layer: 'event-bus', title: 'counter:changed', componentId: undefined, componentName: undefined, detail: { channel: 'counter:changed', subscribers: 1 } }), row());
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(q(appHost, '.timeline-show-listeners')).toBeNull();
    options(appHost)[1].click();
    await settle();
    const link = q(appHost, '.timeline-show-listeners')!;
    expect(link.title).toBe('Show the subscribers of counter:changed in Messaging');
    const first = q(appHost, '.detail-actions')!.firstElementChild!;
    expect([first.className, first.textContent!.trim()]).toEqual(['text-btn timeline-show-listeners', 'Show in Messaging']);
    link.click();
    expect(showMessagingChannel.mock.calls).toEqual([['counter:changed']]);
    await stop(true);
  });

  it('the component link and Alt+Enter select the component through the shell', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row());
    await settle();
    options(appHost)[0].click();
    await settle();
    q(appHost, '.timeline-component-link')!.click();
    expect(shell.selectComponent.mock.calls).toEqual([['aui-3']]);
    key(options(appHost)[0], 'Enter', { altKey: true });
    expect(shell.selectComponent.mock.calls).toEqual([['aui-3'], ['aui-3']]);
    const { title } = q(appHost, '.timeline-list [role="option"] .timeline-title')!;
    expect(title).toEndWith('\nDouble-click or Alt+Enter: Select in Components');
    expect(title).not.toStartWith('\n');
    await stop(true);
  });

  it('shows every chip, Events included, and the one empty text on Aurelia 1', async () => {
    const { appHost, stop } = await render({ shell: makeShell({ status: { version: 1 } }) });
    expect(chips(appHost).map((c) => c.textContent!.trim())).toEqual(['DOM events', 'Messages', 'Navigation', 'Errors', 'Warnings']);
    expect(appHost.textContent).not.toContain('Aurelia 1:');
    expect(appHost.textContent).toContain('Press Record, use the app, then press Stop. DOM events, messages and navigations show up here.');
    await stop(true);
  });
});

describe('timeline-tab keyboard', () => {
  async function withRows(n: number) {
    const fixture = await render();
    fixture.shell.push(...Array.from({ length: n }, () => row()));
    await settle();
    return fixture;
  }

  it('moves the selection with a roving tabindex', async () => {
    const { appHost, stop } = await withRows(3);
    const zero = () => options(appHost).filter((o) => o.getAttribute('tabindex') === '0');
    expect(zero()).toHaveLength(1);
    key(options(appHost)[0], 'ArrowDown');
    await settle();
    key(options(appHost)[1], 'ArrowDown');
    await settle();
    expect(options(appHost)[2].getAttribute('aria-selected')).toBe('true');
    key(options(appHost)[2], 'Home');
    await settle();
    expect(options(appHost)[0].getAttribute('aria-selected')).toBe('true');
    expect(zero()).toEqual([options(appHost)[0]]);
    key(options(appHost)[0], 'End');
    await settle();
    expect(options(appHost)[2].getAttribute('aria-selected')).toBe('true');
    key(options(appHost)[2], 'PageUp');
    await settle();
    expect(options(appHost)[0].getAttribute('aria-selected')).toBe('true');
    key(options(appHost)[0], 'PageDown');
    await settle();
    expect(options(appHost)[2].getAttribute('aria-selected')).toBe('true');
    await stop(true);
  });

  it('leaves the keys of the Columns button and its menu to them', async () => {
    const { appHost, tab, stop } = await withRows(3);
    key(options(appHost)[0], 'ArrowDown');
    await settle();
    const selected = tab.selectedId;
    const button = q(appHost, '.timeline-header .column-menu-btn')!;
    button.focus();
    key(button, 'ArrowDown');
    await settle();
    const labels = [...appHost.querySelectorAll('.timeline-header [role^="menuitem"]')].map((item) => item.textContent!.trim());
    const focused = () => document.activeElement!.textContent!.trim();
    expect(labels.length).toBeGreaterThan(2);
    expect(focused()).toBe(labels[0]);
    const steps: [string, string][] = [['ArrowDown', labels[1]], ['End', labels.at(-1)!], ['PageUp', labels.at(-1)!], ['PageDown', labels.at(-1)!], ['Home', labels[0]]];
    for (const [press, label] of steps) {
      key(document.activeElement!, press);
      await settle();
      expect(focused()).toBe(label);
      expect(button.getAttribute('aria-expanded')).toBe('true');
      expect(tab.selectedId).toBe(selected);
    }
    await stop(true);
  });

  it('Enter goes to the detail itself, a second Enter does nothing, and Escape comes back', async () => {
    const { appHost, shell, stop } = await withRows(1);
    shell.selectComponent = mock();
    options(appHost)[0].click();
    await settle();
    key(options(appHost)[0], 'Enter');
    await settle();
    const focused = () => document.activeElement!.getAttribute('aria-label');
    expect(focused()).toBe('Details');
    key(document.activeElement!, 'Enter');
    await settle();
    expect([focused(), shell.selectComponent.mock.calls.length]).toEqual(['Details', 0]);
    key(document.activeElement!, 'Escape');
    await settle();
    expect(document.activeElement).toBe(options(appHost)[0]);
    await stop(true);
  });

  it('keys 1-4 toggle layers on the list', async () => {
    const { appHost, stop } = await withRows(1);
    key(options(appHost)[0], '2');
    await settle();
    expect(chips(appHost)[1].getAttribute('aria-pressed')).toBe('false');
    await stop(true);
  });

  it('Ctrl+E records while focus is outside the tab, but not while the tab is hidden', async () => {
    const { appHost, host, stop } = await withRows(1);
    (document.activeElement as HTMLElement | null)?.blur();
    const event = new KeyboardEvent('keydown', { key: 'e', ctrlKey: true, bubbles: true, cancelable: true });
    window.dispatchEvent(event);
    await settle();
    expect(event.defaultPrevented).toBe(true);
    expect(host.configureTimeline).toHaveBeenLastCalledWith({ recording: true, layers: ALL, bufferSize: 500 });

    const calls = host.configureTimeline.mock.calls.length;
    appHost.hidden = true;
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', ctrlKey: true, bubbles: true, cancelable: true }));
    await settle();
    expect(host.configureTimeline.mock.calls.length).toBe(calls);
    await stop(true);
  });

  it('keeps the shortcuts it runs away from the DevTools keyboard forwarder on document', async () => {
    const forwarded: string[] = [];
    const forwarder = (event: KeyboardEvent) => forwarded.push(event.key);
    document.addEventListener('keydown', forwarder);
    const { appHost, host, stop } = await withRows(1);
    try {
      options(appHost)[0].focus();
      key(options(appHost)[0], 'f', { ctrlKey: true });
      expect(document.activeElement?.getAttribute('aria-label')).toBe('Filter events');
      key(document.activeElement!, 'g', { ctrlKey: true });
      (document.activeElement as HTMLElement).blur();
      key(document.body, 'e', { ctrlKey: true });
      key(document.body, 'f', { ctrlKey: true });
      await settle();
      expect(host.configureTimeline).toHaveBeenLastCalledWith({ recording: true, layers: ALL, bufferSize: 500 });
      expect(forwarded).toEqual(['g']);
    } finally {
      document.removeEventListener('keydown', forwarder);
      await stop(true);
    }
  });

  it('Ctrl+E records, Ctrl+L clears, Ctrl+F focuses the filter and Escape clears it', async () => {
    const { appHost, host, tab, stop } = await withRows(1);
    const list = q(appHost, '[role="listbox"]')!;
    key(list, 'e', { ctrlKey: true });
    await settle();
    expect(host.configureTimeline).toHaveBeenLastCalledWith({ recording: true, layers: ALL, bufferSize: 500 });
    key(list, 'l', { ctrlKey: true });
    await settle();
    expect(host.clearTimeline).toHaveBeenCalled();
    key(list, 'f', { metaKey: true });
    const filter = byLabel(appHost, 'Filter events');
    expect(document.activeElement).toBe(filter);
    tab.filterText = 'abc';
    await settle();
    key(filter, 'Escape');
    expect(tab.filterText).toBe('');
    await stop(true);
  });

  it('Slash in the Timeline: / on the list focuses the filter', async () => {
    const { appHost, stop } = await withRows(1);
    const list = q(appHost, '[role="listbox"]')!;
    const event = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true });
    list.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Filter events');
    await stop(true);
  });

  it('Ctrl+C copies the focused row as one tab-separated line and says so', async () => {
    const writeText = mock(async (_text: string): Promise<void> => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { appHost, announcer, stop } = await withRows(1);
    key(options(appHost)[0], 'c', { ctrlKey: true });
    expect(writeText).toHaveBeenCalledWith(`${formatTimestamp(T0)}\tDOM events\tclick\tcounter`);
    await settle();
    expect(announcer.message).toBe('Copied the row');
    writeText.mockRejectedValueOnce(new Error('denied'));
    key(options(appHost)[0], 'c', { ctrlKey: true });
    await settle();
    expect(announcer.message).toBe('Could not copy the row: denied');
    await stop(true);
  });

  it('lists the newest row on top, stays on top and offers "Show N new" after scrolling down', async () => {
    const { appHost, shell, tab, stop } = await withRows(5);
    const list = q(appHost, '.timeline-list')!;
    Object.defineProperty(list, 'scrollHeight', { value: 1000, configurable: true });
    Object.defineProperty(list, 'clientHeight', { value: 100, configurable: true });
    list.scrollTop = 100;
    tab.onListScroll();
    shell.push(row(), row(), row());
    await settle();
    expect(list.scrollTop).toBe(100);
    const pill = [...appHost.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Show 3 new')!;
    expect(pill.getAttribute('aria-label')).toBe('Show 3 new events');
    pill.click();
    await settle();
    expect(list.scrollTop).toBe(0);
    expect([...appHost.querySelectorAll('button')].some((b) => b.textContent!.trim().endsWith(' new'))).toBe(false);
    shell.push(row({ title: 'newest' }));
    await settle();
    expect(list.scrollTop).toBe(0);
    expect(options(appHost)[0].getAttribute('aria-label')).toContain('newest');
    await stop(true);
  });

  const watchScroll = (list: HTMLElement, start: number) => {
    const scroll = { top: start, writes: 0 };
    Object.defineProperty(list, 'scrollTop', { get: () => scroll.top, set: (v: number) => ((scroll.writes += 1), (scroll.top = v)), configurable: true });
    return scroll;
  };

  it('keeps rows that arrive while hidden without scrolling, and shows the newest when shown again', async () => {
    const { appHost, shell, tab, stop } = await withRows(2);
    const scroll = watchScroll(q(appHost, '.timeline-list')!, 0);
    tab.onTabActive(false);
    shell.push(row(), row(), row(), row(), row({ title: 'newest' }));
    await settle();
    expect(tab.items).toHaveLength(7);
    expect([scroll.writes, tab.newCount]).toEqual([0, 0]);
    tab.onTabActive(true);
    await settle();
    expect(scroll.writes).toBe(1);
    expect(options(appHost)[0].getAttribute('aria-label')).toContain('newest');
    await stop(true);
  });

  it('follows a recording started from the page when its rows arrive', async () => {
    const { appHost, host, shell, stop } = await render();
    host.getTimeline.mockImplementation(async () => ({ rows: [], dropped: 0, config: config({ recording: true }) }));
    shell.push(row());
    await settle();
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('true');
    expect(shell.setRecording).toHaveBeenLastCalledWith('timeline', true);
    await stop(true);
  });

  it('ignores a read sent before the user starts recording', async () => {
    const { appHost, host, shell, tab, stop } = await render();
    let answer!: (value: { rows: never[]; dropped: number; config: TimelineConfig }) => void;
    host.getTimeline.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    shell.push(row());
    await settle();
    await tab.setRecording(true);
    answer({ rows: [], dropped: 0, config: config({ recording: false }) });
    await settle();
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('true');
    await stop(true);
  });

  it('agent stop while shown: releases Record when the hook stopped 2 s after the last rows', async () => {
    const { appHost, host, shell, tab, stop } = await render();
    jest.useFakeTimers();
    await tab.setRecording(true);
    shell.push(row());
    host.getTimeline.mockClear();
    jest.advanceTimersByTime(1900);
    expect(host.getTimeline).not.toHaveBeenCalled();
    host.getTimeline.mockImplementation(async () => ({ rows: [], dropped: 0, config: config({ recording: false }) }));
    jest.advanceTimersByTime(QUIET_MS);
    await settle();
    expect(host.getTimeline.mock.calls).toEqual([[Number.MAX_SAFE_INTEGER]]);
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('false');
    expect(shell.setRecording).toHaveBeenLastCalledWith('timeline', false);
    await stop(true);
  });

  it('agent stop event: releases Record on the next event batch, and a read sent before it does not undo it', async () => {
    const { appHost, host, shell, tab, stop } = await render();
    jest.useFakeTimers();
    await tab.setRecording(true);
    let answer!: (value: { rows: never[]; dropped: number; config: TimelineConfig }) => void;
    host.getTimeline.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    jest.advanceTimersByTime(QUIET_MS);
    shell.pushRecording(false);
    await settle();
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('false');
    expect(shell.setRecording).toHaveBeenLastCalledWith('timeline', false);
    answer({ rows: [], dropped: 0, config: config({ recording: true }) });
    await settle();
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('false');
    host.getTimeline.mockClear();
    jest.advanceTimersByTime(10_000);
    expect(host.getTimeline).not.toHaveBeenCalled();
    await stop(true);
  });

  it('agent start event: presses Record at once', async () => {
    const { appHost, shell, stop } = await render();
    shell.pushRecording(true);
    await settle();
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('true');
    await stop(true);
  });

  it('keeps reading every 2 s while shown and recording, so a stop long after the last rows shows', async () => {
    const { appHost, host, tab, stop } = await render();
    jest.useFakeTimers();
    host.getTimeline.mockImplementation(async () => ({ rows: [], dropped: 0, config: config({ recording: true }) }));
    await tab.setRecording(true);
    jest.advanceTimersByTime(QUIET_MS);
    await settle();
    host.getTimeline.mockImplementation(async () => ({ rows: [], dropped: 0, config: config({ recording: false }) }));
    jest.advanceTimersByTime(QUIET_MS);
    await settle();
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('false');
    host.getTimeline.mockClear();
    jest.advanceTimersByTime(10_000);
    expect(host.getTimeline).not.toHaveBeenCalled();
    await stop(true);
  });

  it('makes no recording-state read while hidden', async () => {
    const { host, tab, stop } = await render();
    jest.useFakeTimers();
    await tab.setRecording(true);
    tab.onTabActive(false);
    host.getTimeline.mockClear();
    jest.advanceTimersByTime(10_000);
    expect(host.getTimeline).not.toHaveBeenCalled();
    await stop(true);
  });

  it('reads whether the page records when shown again', async () => {
    const { appHost, host, tab, stop } = await render();
    tab.onTabActive(false);
    host.getTimeline.mockImplementation(async () => ({ rows: [], dropped: 0, config: config({ recording: true }) }));
    tab.onTabActive(true);
    await settle();
    expect(recordBtn(appHost).getAttribute('aria-pressed')).toBe('true');
    await stop(true);
  });

  it('keeps the place of a list scrolled down while hidden and offers the rows that arrived', async () => {
    const { appHost, shell, tab, stop } = await withRows(5);
    const scroll = watchScroll(q(appHost, '.timeline-list')!, 100);
    tab.onTabActive(false);
    shell.push(row(), row(), row());
    await settle();
    expect(tab.newCount).toBe(0);
    tab.onTabActive(true);
    await settle();
    expect([scroll.writes, scroll.top, tab.newCount]).toEqual([0, 100, 3]);
    await stop(true);
  });

  it('keeps the selection and focus on the same row when newer rows arrive above it', async () => {
    const { appHost, shell, stop } = await withRows(3);
    key(options(appHost)[0], 'ArrowDown');
    await settle();
    const selectedId = options(appHost)[1].id;
    expect(document.activeElement?.id).toBe(selectedId);
    shell.push(row({ title: 'newer' }), row({ title: 'newest' }));
    await settle();
    expect(options(appHost)[0].getAttribute('aria-label')).toContain('newest');
    expect(options(appHost)[3].id).toBe(selectedId);
    expect(options(appHost)[3].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe(selectedId);
    key(options(appHost)[3], 'ArrowUp');
    await settle();
    expect(options(appHost)[2].getAttribute('aria-selected')).toBe('true');
    await stop(true);
  });

  it('offers no "Show N new" while the list is at the top, even with a row selected', async () => {
    const { appHost, shell, stop } = await withRows(3);
    options(appHost)[1].click();
    await settle();
    shell.push(row(), row());
    await settle();
    expect([...appHost.querySelectorAll('button')].some((b) => b.textContent!.trim().endsWith(' new'))).toBe(false);
    await stop(true);
  });
});

describe('timeline-tab errors layer', () => {
  const errorRow = (extra: Partial<TimelineRow> = {}) =>
    row({
      layer: 'errors',
      title: 'AUR0000: fixture failure',
      componentName: 'broken-widget',
      componentId: 'aui-7',
      detail: { error: 'AUR0000: fixture failure', source: 'lifecycle', code: 'AUR0000' },
      stack: 'Error: AUR0000: fixture failure\n    at BrokenWidget.binding (http://localhost/src/broken-widget.ts:5:11)',
      site: { url: 'http://localhost/src/broken-widget.ts', line: 5, column: 11 },
      ...extra,
    });

  it('shows the Errors chip with its count and hint, also on Aurelia 1', async () => {
    const { appHost, shell, stop } = await render({ shell: makeShell({ status: { version: 1 } }) });
    shell.push(errorRow(), errorRow());
    await settle();
    const chip = chips(appHost)[3];
    expect(chip.textContent!.trim()).toBe('Errors 2');
    expect(chip.querySelector('.chip-count')!.textContent).toBe('2');
    expect(chips(appHost)[0].querySelector('.chip-count')).toBeNull();
    expect(chip.title).toBe('Show or hide uncaught errors, failed lifecycle hooks and navigations');
    expect(options(appHost)[0].querySelector('.timeline-tag')!.textContent).toBe('Error');
    expect(options(appHost)[0].classList.contains('layer-errors')).toBe(true);
    await stop(true);
  });

  it('names the origin as Raised in, in words, without a Source or a Code the title holds', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(errorRow(), errorRow({ id: 'tl-e2', title: 'boom', detail: { error: 'boom', source: 'promise' } }));
    await settle();
    const read = async (index: number) => {
      options(appHost)[index].click();
      await settle();
      return [...appHost.querySelectorAll('[aria-label="Details"] dl.facts dt')].map((dt) => `${dt.textContent!.trim()}=${dt.nextElementSibling!.textContent!.trim()}`);
    };
    const all = [await read(0), await read(1)].flat();
    expect(all).toContain('Raised in=lifecycle hook');
    expect(all).toContain('Raised in=unhandled promise rejection');
    expect(all.some((fact) => fact.startsWith('Source=') || fact.startsWith('Code='))).toBe(false);
    await stop(true);
  });

  it('names the route of a navigation error in Raised in, without a Route fact', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(errorRow({ id: 'tl-n1', title: 'lost', detail: { error: 'lost', source: 'navigation', route: '/users/1' } }), errorRow({ id: 'tl-n2', title: 'gone', detail: { error: 'gone', source: 'navigation' } }));
    await settle();
    const read = async (index: number) => {
      options(appHost)[index].click();
      await settle();
      return [...appHost.querySelectorAll('[aria-label="Details"] dl.facts dt')].map((dt) => `${dt.textContent!.trim()}=${dt.nextElementSibling!.textContent!.trim()}`);
    };
    const all = [await read(0), await read(1)].flat();
    expect(all.filter((fact) => fact.startsWith('Raised in=')).sort()).toEqual(['Raised in=navigation', 'Raised in=navigation to /users/1']);
    expect(all.some((fact) => fact.startsWith('Route='))).toBe(false);
    await stop(true);
  });

  it('starts the detail with the full title, then its time and type', async () => {
    const title = 'AUR0000: fixture failure with a long message that the Event column cuts';
    const { appHost, shell, stop } = await render();
    shell.push(errorRow({ title, detail: { error: title, source: 'lifecycle' } }));
    await settle();
    options(appHost)[0].click();
    await settle();
    const detail = q(appHost, '[aria-label="Details"]')!;
    const head = detail.firstElementChild!;
    expect(head.querySelector('.detail-name')!.textContent!.trim()).toBe(title);
    expect(head.querySelector('.detail-meta')!.textContent!.trim()).toBe(`${options(appHost)[0].querySelector('.timeline-time-full')!.textContent!.trim()} · Error`);
    await stop(true);
  });

  it('shows the stack and opens the top app frame in Sources', async () => {
    const host = Object.assign(makeHost(), { openSourceSite: mock(async () => ({ ok: true, message: 'Opened src/broken-widget.ts:5 in Sources' })) });
    const { appHost, shell, announcer, stop } = await render({ host });
    shell.push(errorRow());
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(q(appHost, 'ol.stack-trace')!.textContent).toContain('BrokenWidget.binding');
    expect(q(appHost, 'a.timeline-docs')).toBeNull();
    const sourceButtons = [byLabel(appHost, 'Open broken-widget.ts:5 in Sources'), byLabel(appHost, 'Open broken-widget.ts:5 in editor')];
    expect(sourceButtons.map((b) => [b.className, b.textContent!.trim()])).toEqual([['icon-btn nav-action nav-sources', 'Sources'], ['icon-btn nav-action nav-editor', 'Editor']]);
    expect(sourceButtons[0].compareDocumentPosition(sourceButtons[1]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    byLabel(appHost, 'Open broken-widget.ts:5 in Sources').click();
    expect(host.openSourceSite).toHaveBeenCalledWith({ url: 'http://localhost/src/broken-widget.ts', line: 5, column: 11 });
    await settle();
    expect(announcer.message).toBe('Opened src/broken-widget.ts:5 in Sources');
    await stop(true);
  });

  it('shows one Cause line per cause in the Event section', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(errorRow({ causes: ['network down', 'socket closed'] }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect([...appHost.querySelectorAll('.timeline-error-cause')].map((el) => el.textContent)).toEqual(['Cause: network down', 'Cause: socket closed']);
    await stop(true);
  });

  it('opens a stack frame in Sources and Shift+click opens it in the editor', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const host = Object.assign(makeHost(), {
      openSourceSite: mock(async () => ({ ok: true, message: 'Opened src/broken-widget.ts:5 in Sources' })),
      openInEditor: mock(async () => ({ ok: true, message: 'Opened src/broken-widget.ts:5 in JetBrains IDEs' })),
    });
    const { appHost, shell, announcer, stop } = await render({ host });
    shell.push(errorRow());
    await settle();
    options(appHost)[0].click();
    await settle();
    const frame = byLabel(appHost, 'Open broken-widget.ts line 5 in Sources');
    frame.click();
    await settle();
    expect(host.openSourceSite).toHaveBeenCalledWith({ url: 'http://localhost/src/broken-widget.ts', line: 5, column: 11 });
    expect(announcer.message).toBe('Opened src/broken-widget.ts:5 in Sources');
    frame.dispatchEvent(new MouseEvent('click', { bubbles: true, shiftKey: true }));
    await settle();
    expect((host.openInEditor.mock.calls[0] as unknown[])[0]).toEqual({ kind: 'site', site: { url: 'http://localhost/src/broken-widget.ts', line: 5, column: 11 } });
    expect(host.openSourceSite).toHaveBeenCalledTimes(1);
    localStorage.clear();
    await stop(true);
  });

  it('opens the top app frame in the editor', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const host = Object.assign(makeHost(), { openInEditor: mock(async () => ({ ok: true, message: 'Opened src/broken-widget.ts:5 in JetBrains IDEs' })) });
    const { appHost, shell, stop } = await render({ host });
    shell.push(errorRow());
    await settle();
    options(appHost)[0].click();
    await settle();
    byLabel(appHost, 'Open broken-widget.ts:5 in editor').click();
    await settle();
    expect((host.openInEditor.mock.calls[0] as unknown[])[0]).toEqual({ kind: 'site', site: { url: 'http://localhost/src/broken-widget.ts', line: 5, column: 11 } });
    localStorage.clear();
    await stop(true);
  });

  it('links the docs only when the message carries a link', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(errorRow({ detail: { error: 'x', source: 'error', docs: 'https://docs.aurelia.io/aur0000' }, stack: undefined, site: undefined }));
    await settle();
    options(appHost)[0].click();
    await settle();
    const link = q(appHost, 'a.timeline-docs') as HTMLAnchorElement;
    expect(link.href).toBe('https://docs.aurelia.io/aur0000');
    expect(link.target).toBe('_blank');
    expect(q(appHost, 'ol.stack-trace')).toBeNull();
    await stop(true);
  });

  it('puts the docs link after Select in Components and names the code in it', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(errorRow({ detail: { error: 'x', source: 'error', code: 'AUR0507', docs: 'https://docs.aurelia.io/aur0507' }, stack: undefined }));
    await settle();
    options(appHost)[0].click();
    await settle();
    const actions = [...q(appHost, '.detail-actions')!.querySelectorAll('a, button')].map((el) => el.textContent!.trim());
    expect(actions.slice(0, 2)).toEqual(['Select in Components', 'AUR0507 docs']);
    await stop(true);
  });

  it('drops a docs link that is not an Aurelia docs URL, whoever sent it', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(errorRow({ detail: { error: 'x', source: 'error', docs: 'https://evil.example/x' }, stack: undefined, site: undefined }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(q(appHost, 'a.timeline-docs')).toBeNull();
    await stop(true);
  });

  it('toggles Errors with 4', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(errorRow());
    await settle();
    key(options(appHost)[0], '4');
    await settle();
    expect(chips(appHost)[3].getAttribute('aria-pressed')).toBe('false');
    await stop(true);
  });
});

describe('timeline-tab warnings layer', () => {
  const warningRow = (extra: Partial<TimelineRow> = {}) =>
    row({
      id: 'tl-w',
      layer: 'warnings',
      title: 'Fixture warning: check',
      componentId: undefined,
      componentName: undefined,
      count: 1,
      detail: { message: '[DEV:aurelia] Fixture warning: check' },
      stack: 'Error\n    at App.warnTwice (http://localhost/src/app.ts:90:13)',
      site: { url: 'http://localhost/src/app.ts', line: 90, column: 13 },
      ...extra,
    });

  it('shows the Warnings chip after Errors with its hint, also on Aurelia 1', async () => {
    const { appHost, shell, stop } = await render({ shell: makeShell({ status: { version: 1 } }) });
    shell.push(warningRow());
    await settle();
    const chip = chips(appHost)[4];
    expect(chip.textContent!.trim()).toBe('Warnings 1');
    expect(chip.title).toBe('Show or hide Aurelia warnings printed by development builds');
    expect(options(appHost)[0].querySelector('.timeline-tag')!.textContent).toBe('Warning');
    expect(options(appHost)[0].classList.contains('layer-warnings')).toBe(true);
    await stop(true);
  });

  const factTerms = (appHost: HTMLElement) => [...appHost.querySelectorAll('[aria-label="Details"] dl.facts dt')].map((dt) => dt.textContent!.trim());

  it('replaces the row on a repeat and ends its title with the count, without repeating title or count in the Details', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(warningRow());
    await settle();
    options(appHost)[0].click();
    await settle();
    shell.push(warningRow({ count: 2 }));
    await settle();
    expect(options(appHost)).toHaveLength(1);
    expect(options(appHost)[0].querySelector('.timeline-title')!.textContent).toBe('Fixture warning: check (2 times)');
    expect(options(appHost)[0].getAttribute('aria-selected')).toBe('true');
    expect(factTerms(appHost)).not.toContain('Message');
    expect(q(appHost, '.timeline-printed')).toBeNull();
    expect(q(appHost, '[aria-label="Details"]')!.textContent).not.toContain('Printed');
    expect(q(appHost, 'ol.stack-trace')!.textContent).toContain('App.warnTwice');
    expect(byLabel(appHost, 'Open app.ts:90 in Sources').textContent!.trim()).toBe('Sources');
    await stop(true);
  });

  const LOGGER = original('node_modules/aurelia-logging-console/dist/aurelia-logging-console.js', 35);
  for (const [name, own, expected] of [
    ['opens the first line that is yours for a warning of a bundle, once it is known', original('src/app.js', 143), ['Open app.js:143 in Sources', 'Open app.js:143 in editor']],
    ['offers no Sources and no Editor for a warning without a line of yours', LOGGER, []],
  ] as const) it(name, async () => {
    let answer!: () => void;
    const known = new Promise<void>((done) => { answer = done; });
    const host = Object.assign(makeHost(), { sites: stubSites(async ({ line }) => (await known, line === 1 ? LOGGER : own)) });
    const { appHost, shell, stop } = await render({ host });
    const stack = 'at warn (http://localhost/app-bundle.js:1:1)\nat warnTwice (http://localhost/app-bundle.js:2:1)';
    shell.push(warningRow({ stack, site: { url: 'http://localhost/app-bundle.js', line: 1, column: 1 } }));
    await settle();
    options(appHost)[0].click();
    await settle();
    const names = () => [...appHost.querySelectorAll('.open-actions .nav-action')].map((button) => button.getAttribute('aria-label'));
    expect(names()).toEqual([]);
    answer();
    await nextTick();
    await settle();
    expect(names()).toEqual([...expected]);
    await stop(true);
  });

  it('keeps a longer message but drops a code the title already contains', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(warningRow({ title: 'AUR0001: check', detail: { message: '[DEV:aurelia] AUR0001: check\nmore', code: 'AUR0001' } }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(factTerms(appHost)).toEqual(['Message']);
    await stop(true);
  });

  it('shows one row when a batch carries the same repeated row twice', async () => {
    const { appHost, shell, stop } = await render();
    const repeated = warningRow({ count: 2 });
    shell.push(repeated, repeated);
    await settle();
    expect(options(appHost).map((o) => o.querySelector('.timeline-title')!.textContent)).toEqual(['Fixture warning: check (2 times)']);
    await stop(true);
  });

  it('groups a large count, which the filter finds with and without the comma', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(warningRow({ count: 2025 }), row());
    await settle();
    for (const filter of ['2025', '2,025']) {
      tab.filter = filter;
      await settle();
      expect(options(appHost).map((o) => o.querySelector('.timeline-title')!.textContent)).toEqual(['Fixture warning: check (2,025 times)']);
    }
    await stop(true);
  });

  it('shows the component of a warning in its column and offers Select in Components', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(warningRow({ componentId: 'aui-3', componentName: 'counter' }));
    await settle();
    expect(options(appHost)[0].querySelector('.timeline-component')!.textContent!.trim()).toBe('counter');
    options(appHost)[0].click();
    await settle();
    expect(q(appHost, '[aria-label="Details"] .timeline-component-link')!.textContent!.trim()).toBe('Select in Components');
    await stop(true);
  });

  it('toggles Warnings with 5', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(warningRow());
    await settle();
    key(options(appHost)[0], '5');
    await settle();
    expect(chips(appHost)[4].getAttribute('aria-pressed')).toBe('false');
    await stop(true);
  });
});

describe('timeline-tab links', () => {
  const linkByText = (root: Element, text: string) => [...root.querySelectorAll<HTMLButtonElement>('[aria-label="Details"] button')].find((b) => b.textContent!.trim() === text) ?? null;

  it('reveals the target of an events row in Elements, and only there', async () => {
    const host = Object.assign(makeHost(), { revealTimelineTarget: mock(async (_id: string): Promise<unknown> => true) });
    const { appHost, shell, announcer, stop } = await render({ host });
    shell.push(row({ layer: 'event-bus', title: 'saved' }), row({ detail: { target: 'button#save' } }));
    await settle();
    options(appHost)[1].click();
    await settle();
    expect(linkByText(appHost, 'Elements')).toBeNull();
    options(appHost)[0].click();
    await settle();
    const reveal = linkByText(appHost, 'Elements')!;
    expect(reveal.getAttribute('aria-label')).toBe('Reveal button#save in Elements');
    reveal.click();
    await settle();
    expect(host.revealTimelineTarget.mock.calls).toEqual([['tl-2']]);
    host.revealTimelineTarget.mockResolvedValue({ error: 'gone' });
    reveal.click();
    await settle();
    expect(announcer.message).toBe('This element is no longer on the page.');
    const note = () => appHost.querySelector('[aria-label="Details"] .timeline-reveal-note')?.textContent!.trim() ?? null;
    expect(note()).toBe('This element is no longer on the page.');
    host.revealTimelineTarget.mockResolvedValue({ error: 'E_NOTFOUND' });
    reveal.click();
    await settle();
    expect(note()).toBe('Could not reveal the element in Elements: E_NOTFOUND');
    options(appHost)[1].click();
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(note()).toBeNull();
    await stop(true);
  });

  describe('the handler of an event', () => {
    const openTitles = (root: Element) => [...root.querySelectorAll<HTMLButtonElement>('.nav-sources, .nav-editor')].map((b) => b.title);
    const handled = (handler: string, extra: Partial<TimelineRow> = {}) => row({ detail: { target: 'button.increment', handler }, ...extra });
    const TO_INCREMENT = ['Open increment() of counter in Sources (Alt+O)', 'Open increment() of counter in JetBrains IDEs (Alt+Shift+O)'];
    const methodHost = () => Object.assign(makeHost(), {
      hasMethod: mock(async (_id: string, member: string) => member === 'increment'),
      openMemberSource: mock(async (): Promise<boolean | { error: string }> => true),
      openInEditor: mock(async () => ({ ok: true, message: 'Opened' })),
    });
    const pick = async (root: Element, index: number) => {
      options(root)[index].click();
      await settle();
    };

    beforeEach(() => localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' })));

    it('opens the method of a plain call in Sources and in the editor', async () => {
      const host = methodHost();
      const { appHost, shell, announcer, stop } = await render({ host });
      shell.push(handled('increment()'));
      await settle();
      await pick(appHost, 0);
      expect(host.hasMethod.mock.calls as unknown[]).toEqual([['aui-3', 'increment']]);
      expect(openTitles(appHost)).toEqual(TO_INCREMENT);
      expect([...appHost.querySelectorAll('.open-actions .nav-action')].map((b) => b.getAttribute('aria-keyshortcuts'))).toEqual(['Alt+E', 'Alt+O', 'Alt+Shift+O']);
      q(appHost, '.nav-sources')!.click();
      await settle();
      expect(host.openMemberSource.mock.calls as unknown[]).toEqual([['aui-3', 'increment']]);
      q(appHost, '.nav-editor')!.click();
      await settle();
      expect((host.openInEditor.mock.calls[0] as unknown[])[0]).toEqual({ kind: 'member', id: 'aui-3', member: 'increment', componentName: 'counter' });
      host.openMemberSource.mockResolvedValue({ error: 'gone' });
      q(appHost, '.nav-sources')!.click();
      await settle();
      expect(announcer.message).toBe('Could not open increment() of counter in Sources: It is no longer on the page.');
      await stop(true);
    });

    it('has no buttons for an expression, a missing method or a row without a component', async () => {
      const host = methodHost();
      const { appHost, shell, stop } = await render({ host });
      shell.push(handled('increment()', { componentId: undefined, componentName: undefined }), handled('missing()'), handled('count = count + 1'), row({ detail: { target: 'button' } }));
      await settle();
      for (const index of [0, 1, 2, 3]) {
        await pick(appHost, index);
        expect([index, openTitles(appHost)]).toEqual([index, []]);
      }
      expect(host.hasMethod.mock.calls as unknown[]).toEqual([['aui-3', 'missing']]);
      await stop(true);
    });

    it('never shows the buttons of the row selected before', async () => {
      const host = methodHost();
      const answers: Array<(found: boolean) => void> = [];
      host.hasMethod.mockImplementation(() => new Promise<boolean>((resolve) => answers.push(resolve)));
      const { appHost, shell, stop } = await render({ host });
      shell.push(handled('missing()'), handled('increment()'));
      await settle();
      await pick(appHost, 0);
      await pick(appHost, 1);
      answers[1](false);
      answers[0](true);
      await settle();
      expect(openTitles(appHost)).toEqual([]);
      await stop(true);
    });

    it('has no buttons when the component is gone or the row is from before a reload', async () => {
      const host = methodHost();
      const { appHost, shell, stop } = await render({ host });
      shell.push(handled('increment()', { componentId: 'aui-gone' }), handled('increment()'));
      await settle();
      await pick(appHost, 0);
      expect(openTitles(appHost)).toEqual(TO_INCREMENT);
      await pick(appHost, 1);
      expect(openTitles(appHost)).toEqual([]);
      await pick(appHost, 0);
      shell.navigate();
      await settle();
      expect(openTitles(appHost)).toEqual([]);
      host.hasMethod.mockClear();
      await pick(appHost, 1);
      await pick(appHost, 0);
      expect(openTitles(appHost)).toEqual([]);
      expect(host.hasMethod).not.toHaveBeenCalled();
      await stop(true);
    });

    it('has no buttons in a loaded file and does not ask the page', async () => {
      const host = methodHost();
      const { appHost, tab, stop } = await render({ host });
      await tab.loadFile(new File([saveTimelineFile([handled('increment()')], { url: 'http://localhost:4173/', aureliaVersion: 2 }, 0, new Date())], 't.json'));
      await settle();
      await pick(appHost, 0);
      expect(tab.selected?.title).toBe('click → increment()');
      expect(openTitles(appHost)).toEqual([]);
      expect(host.hasMethod).not.toHaveBeenCalled();
      await stop(true);
    });
  });

  it('lists Path, Trigger, Components, Redirected from and Error for a navigation row', async () => {
    const { shell, tab, stop } = await render();
    shell.push(
      row({ layer: 'navigation', title: 'Navigated to /users/1', componentId: 'aui-9', componentName: 'user-detail', detail: { id: 2, instructions: 'x', path: '/users/1', trigger: 'popstate', components: 'app > user-detail', redirectedFrom: '/old-users' } }),
      row({ layer: 'navigation', title: 'Navigation to /x failed: no route', detail: { path: '/x', trigger: 'api', error: 'no route' } }),
    );
    await settle();
    tab.select(tab.items[0]);
    const pairs = () => tab.eventFacts.map((f) => [f.term, f.value]);
    expect(pairs()).toEqual([['Path', '/users/1'], ['Trigger', 'back or forward'], ['Components', 'app > user-detail'], ['Redirected from', '/old-users']]);
    tab.select(tab.items[1]);
    expect(pairs()).toEqual([['Path', '/x'], ['Trigger', 'link or code'], ['Error', 'no route']]);
    await stop(true);
  });

  describe('the page before a navigation', () => {
    const nav = (id: number, title: string, detail: Record<string, unknown> = {}, extra: Partial<TimelineRow> = {}) =>
      row({ layer: 'navigation', title, detail: { id, path: title.split(' ').find((word) => word.startsWith('/')), ...detail } as TimelineRow['detail'], ...extra });
    const load = (instructions = '/') => row({ layer: 'navigation', title: `Page loaded at ${instructions}`, detail: { instructions, trigger: 'page load' } });
    const from = async (rows: TimelineRow[], title: string): Promise<unknown> => {
      const { shell, tab, stop } = await render();
      shell.push(...rows);
      await settle();
      tab.select(tab.items.filter((item) => item.title === title).at(-1)!);
      const facts = tab.eventFacts.map((fact) => [fact.term, fact.value]);
      await stop(true);
      return facts[0][0] === 'From' ? facts[0][1] : null;
    };

    it.each([
      ['a normal one', () => [nav(4, 'Navigated to /'), row(), nav(5, 'Navigated to /about')], '/'],
      ['a redirected one', () => [nav(4, 'Navigated to /users/1 (redirected from /old-users)', { path: '/users/1' }), nav(5, 'Navigated to /about')], '/users/1'],
      ['a failed and a cancelled one', () => [nav(2, 'Navigated to /'), nav(3, 'Navigation to /x failed: no', { error: 'no' }), nav(4, 'Navigation to /y cancelled'), nav(5, 'Navigated to /about')], '/'],
      ['the page load, read after the fact', () => [load('/users/1?tab=a'), nav(2, 'Navigated to /about')], '/users/1?tab=a'],
      ['the recorded page load', () => [nav(1, 'Page loaded at /', { trigger: 'page load' }), nav(2, 'Navigated to /about')], '/'],
      ['itself, while it still runs', () => [nav(4, 'Navigated to /'), nav(5, 'Navigating to /about')], '/'],
    ])('is named after %s', async (_name, make, expected) => {
      const rows = make();
      const { title } = rows.at(-1)!;
      expect(await from(rows, title.startsWith('Navigating') ? `${title}…` : title)).toBe(expected);
    });

    it.each([
      ['the first row', () => [nav(2, 'Navigated to /about')]],
      ['nothing finished before it', () => [nav(3, 'Navigation to /x cancelled'), nav(4, 'Navigated to /about')]],
      ['a navigation in between was not recorded', () => [nav(2, 'Navigated to /'), nav(4, 'Navigated to /about')]],
      ['navigations after the page load were not recorded', () => [load(), nav(3, 'Navigated to /about')]],
      ['Aurelia 1 counts from the injection on', () => [load(), nav(2, 'Navigated to /about', {}, { payload: { channel: 'au:router:navigation-end' } })]],
    ])('is left out: %s', async (_name, make) => {
      expect(await from(make(), 'Navigated to /about')).toBeNull();
    });

    it('does not reach over a reload', async () => {
      const { shell, tab, stop } = await render();
      shell.push(nav(1, 'Navigated to /'));
      shell.navigate();
      shell.push(nav(2, 'Navigated to /about', {}, { id: 'tl-1', seq: 1 }));
      await settle();
      tab.select(tab.items.at(-1)!);
      expect(tab.eventFacts[0]).toMatchObject({ term: 'Path', value: '/about' });
      await stop(true);
    });

    it('keeps its facts in the page while other rows arrive and drops only From with the row it names', async () => {
      const { appHost, shell, tab, stop } = await render();
      tab.bufferSize = 50;
      shell.push(nav(4, 'Navigated to /'), nav(5, 'Navigated to /about'));
      await settle();
      tab.select(tab.items[1]);
      await settle();
      const values = () => [...appHost.querySelectorAll<HTMLElement>('.timeline-detail .facts dd')];
      const texts = () => values().map((dd) => dd.textContent);
      const [from, path] = values();
      expect(texts().slice(0, 2)).toEqual(['/', '/about']);

      shell.push(row());
      await settle();
      expect([values()[0] === from, values()[1] === path]).toEqual([true, true]);

      shell.push(...Array.from({ length: 48 }, () => row()));
      await settle();
      expect(tab.items[0].title).toBe('Navigated to /about');
      expect(texts()[0]).toBe('/about');
      expect(values()[0] === path).toBe(true);
      await stop(true);
    });

    it('shows the facts of the navigation that is selected next', async () => {
      const { appHost, shell, tab, stop } = await render();
      shell.push(nav(4, 'Navigated to /'), nav(5, 'Navigated to /about'), nav(6, 'Navigated to /users'));
      await settle();
      const shown = async (index: number) => {
        tab.select(tab.items[index]);
        await settle();
        return [...appHost.querySelectorAll('.timeline-detail .facts dd')].slice(0, 2).map((dd) => dd.textContent);
      };
      expect(await shown(1)).toEqual(['/', '/about']);
      expect(await shown(2)).toEqual(['/about', '/users']);
      await stop(true);
    });
  });

  it('starts with a closed Payload on a navigation and keeps the state apart from other rows', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(
      row({ payload: { x: 1 } }),
      row({ layer: 'navigation', title: 'Navigated to /', detail: { id: 1, path: '/' }, payload: { id: 1 } }),
      row({ layer: 'navigation', title: 'Navigated to /about', detail: { id: 2, path: '/about' }, payload: { id: 2 } }),
    );
    await settle();
    const header = () => [...appHost.querySelectorAll<HTMLElement>('.timeline-detail .section-header')].find((el) => el.textContent!.includes('Payload'))!;
    const expandedAt = async (index: number) => {
      tab.select(tab.items[index]);
      await settle();
      return header().getAttribute('aria-expanded');
    };
    expect([await expandedAt(0), await expandedAt(1)]).toEqual(['true', 'false']);
    header().click();
    expect([await expandedAt(2), await expandedAt(0)]).toEqual(['true', 'true']);
    header().click();
    expect([await expandedAt(1), await expandedAt(0)]).toEqual(['true', 'false']);
    await stop(true);
  });

  it('shows navigation rows in the Router with the navigation id and path', async () => {
    const showNavigation = mock((_target: unknown) => undefined);
    const { appHost, shell, stop } = await render({ shell: makeShell({ showNavigation }) });
    const nav = (detail: Record<string, unknown>) => row({ layer: 'navigation', title: 'navigation-end', componentId: undefined, componentName: undefined, detail: detail as TimelineRow['detail'] });
    shell.push(
      row(),
      nav({ instructions: '/about', trigger: 'page load' }),
      nav({ from: 'http://localhost:4175/#/', to: 'http://localhost:4175/#/users' }),
      nav({ id: 4, instructions: 'users/2?tab=posts', trigger: 'api' })
    );
    await settle();
    for (const index of [0, 1, 2]) {
      options(appHost)[index].click();
      await settle();
      linkByText(appHost, 'Show in Router')!.click();
    }
    expect(showNavigation.mock.calls).toEqual([[{ id: 4, path: 'users/2' }], [{ path: 'users' }], [{ path: 'about' }]]);
    options(appHost)[3].click();
    await settle();
    expect(linkByText(appHost, 'Show in Router')).toBeNull();
    await stop(true);
  });

  it('showMoment selects the nearest row within a second', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(row({ t: 1000 }), row({ t: 1400 }), row({ t: 2600 }));
    await settle();
    tab.showMoment(1500);
    await settle();
    expect(options(appHost).find((o) => o.getAttribute('aria-selected') === 'true')?.id).toBe('timeline-row-0-tl-2');
    await stop(true);
  });

  it('says whether a row is near a moment, also a hidden one', async () => {
    const { shell, tab, stop } = await render();
    expect(tab.hasRowNear(1000)).toBe(false);
    shell.push(row({ t: 1000 }));
    await settle();
    tab.toggleLayer('events');
    expect([0, 1999, 2000, 2001].map((t) => tab.hasRowNear(t))).toEqual([true, true, true, false]);
    await stop(true);
  });

  it('showMoment clears a filter and turns on a layer that hide the row', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(row({ t: 1000, title: 'click' }), row({ t: 5000, layer: 'navigation', title: 'navigation-start' }));
    await settle();
    tab.filterText = 'click';
    tab.filter = 'click';
    tab.toggleLayer('navigation');
    await settle();
    tab.showMoment(5100);
    await settle();
    expect(tab.filterText).toBe('');
    expect(tab.layerOn.navigation).toBe(true);
    expect(options(appHost).find((o) => o.getAttribute('aria-selected') === 'true')?.id).toBe('timeline-row-0-tl-2');
    tab.toggleLayer('events');
    tab.showMoment(900);
    await settle();
    expect(tab.layerOn.events).toBe(true);
    expect(tab.selectedId).toBe('0-tl-1');
    await stop(true);
  });

  it('showMoment says so and keeps the selection when nothing is near', async () => {
    const { appHost, shell, tab, announcer, stop } = await render();
    shell.push(row({ t: 1000 }));
    await settle();
    options(appHost)[0].click();
    tab.showMoment(9000);
    await settle();
    expect(tab.selectedId).toBe('0-tl-1');
    expect(announcer.message).toBe('The Timeline has no events from this moment. Record in the Timeline, then dispatch again.');
    await stop(true);
  });
});

describe('timeline-tab Show in Profiler', () => {
  const profile = (): ProfileSnapshotV3 => ({
    version: 3, timeOrigin: 0, startedAt: 0, stoppedAt: 2000, truncated: false, otherRequests: [],
    activities: [{ index: 0, start: 1000, end: 1412, trigger: { kind: 'navigation', text: 'Navigation to /users/1' }, spans: [{ id: 1, parent: null, kind: 'navigation', label: '/users/1', start: 1000, end: 1300 }] }],
  });
  const button = (root: Element) => [...root.querySelectorAll<HTMLButtonElement>('[aria-label="Details"] button')].find((b) => b.textContent!.trim() === 'Show in Profiler') ?? null;

  it('offers Show in Profiler on a row inside a shown activity and hands over its time', async () => {
    const showProfilerAt = mock((_t: number, _navigation: boolean) => undefined);
    const { appHost, shell, stop } = await render({ shell: makeShell({ showProfilerAt, profilerTab: { profile: profile() } }) });
    shell.push(row({ t: 1000, layer: 'navigation', title: 'navigation-start' }), row({ t: 5000 }));
    await settle();
    options(appHost)[1].click();
    await settle();
    const show = button(appHost)!;
    expect(show.getAttribute('aria-label')).toBe('Show in Profiler: navigation-start');
    show.click();
    expect(showProfilerAt.mock.calls).toEqual([[1000, true]]);
    options(appHost)[0].click();
    await settle();
    expect(button(appHost)).toBeNull();
    await stop(true);
  });

  it('shows the button once the Profiler gets a profile', async () => {
    const shell = makeShell({ profilerTab: { profile: null } as { profile: ProfileSnapshotV3 | null } });
    const { appHost, stop } = await render({ shell });
    shell.push(row({ t: 1100 }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(button(appHost)).toBeNull();
    (shell as unknown as { profilerTab: { profile: ProfileSnapshotV3 | null } }).profilerTab.profile = profile();
    await settle();
    expect(button(appHost)?.getAttribute('aria-label')).toBe('Show in Profiler: click');
    await stop(true);
  });
});

describe('timeline-tab cached lists', () => {
  const titles = (root: Element) => options(root).map((o) => o.getAttribute('aria-label')!.split(', ')[2]);
  const chipText = (root: Element) => chips(root).map((c) => c.textContent!.replace(/\s+/g, ' ').trim());

  it('filters the rows without watching what only the filter reads', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(row({ title: 'a' }), row({ title: 'b', layer: 'navigation' }));
    await settle();
    expect(titles(appHost)).toEqual(['b', 'a']);
    expect(tab.items.map((item) => 'search' in ((item as { $observers?: object }).$observers ?? {}))).toEqual([false, false]);
    await stop(true);
  });

  it('updates the rows and chips for each input: pushed rows, a new list, filter, regex and every layer', async () => {
    const { appHost, shell, tab, stop } = await render({ shell: makeShell({ hasTimelinePlugins: true }) });
    shell.push(row({ title: 'click' }), row({ title: 'cl.ck', layer: 'event-bus' }));
    await settle();
    expect(titles(appHost)).toEqual(['cl.ck', 'click']);
    expect(chipText(appHost)).toContain('DOM events 1');
    shell.push(row({ title: 'input' }));
    await settle();
    expect(titles(appHost)).toEqual(['input', 'cl.ck', 'click']);
    expect(chipText(appHost)).toContain('DOM events 2');
    tab.items = tab.items.slice(1);
    await settle();
    expect(titles(appHost)).toEqual(['input', 'cl.ck']);
    expect(chipText(appHost)).toContain('DOM events 1');
    tab.items = [...tab.items].reverse();
    await settle();
    expect(titles(appHost)).toEqual(['cl.ck', 'input']);
    tab.filter = 'cl.ck';
    await settle();
    expect(titles(appHost)).toEqual(['cl.ck']);
    tab.filter = 'c.*k';
    await settle();
    expect(titles(appHost)).toEqual([]);
    tab.regex = true;
    await settle();
    expect(titles(appHost)).toEqual(['cl.ck']);
    tab.regex = false;
    tab.filter = '';
    shell.push(...ALL.filter((layer) => layer !== 'events' && layer !== 'event-bus').map((layer) => row({ title: layer, layer })));
    await settle();
    for (const layer of ALL) {
      const shown = titles(appHost).length;
      tab.layerOn[layer] = false;
      await settle();
      expect(titles(appHost).length).toBe(shown - 1);
      expect(chips(appHost)[ALL.indexOf(layer)].getAttribute('aria-pressed')).toBe('false');
    }
    await stop(true);
  });
});

describe('timeline-tab long list', () => {
  const ids = (root: Element) => options(root).map((o) => o.id);
  const spacer = (root: Element) => q(root, '.timeline-spacer');
  const listbox = (root: Element) => q(root, '[role="listbox"]')!;
  const idOf = (n: number, total: number) => `timeline-row-0-tl-${total - n}`;

  async function longList(count: number, height = 400) {
    const fixture = await render({ shell: makeShell({ timelineBufferSize: 5000 }) });
    fixture.shell.push(...Array.from({ length: count }, () => row()));
    await settle();
    const list = q(fixture.appHost, '.timeline-list')!;
    const scroll = { top: 0 };
    Object.defineProperty(list, 'scrollTop', { get: () => scroll.top, set: (v: number) => (scroll.top = Math.max(0, v)), configurable: true });
    Object.defineProperty(list, 'clientHeight', { value: height, configurable: true });
    const scrollTo = async (top: number) => {
      list.scrollTop = top;
      list.dispatchEvent(new Event('scroll'));
      runFrame();
      await settle();
    };
    await scrollTo(0);
    return Object.assign(fixture, { list, scroll, scrollTo });
  }

  it('renders every row and no spacer with 300 rows', async () => {
    const { appHost, stop } = await longList(300);
    expect(options(appHost)).toHaveLength(300);
    expect(spacer(appHost)).toBeNull();
    await stop(true);
  });

  it('renders only the rows in view plus 20 above and below over one spacer', async () => {
    const { appHost, scrollTo, stop } = await longList(5000);
    expect(options(appHost).length).toBeLessThanOrEqual(Math.ceil(400 / 20) + 40);
    expect(ids(appHost)[0]).toBe(idOf(0, 5000));
    expect(spacer(appHost)!.getAttribute('aria-hidden')).toBe('true');
    expect(spacer(appHost)!.style.height).toBe(`${5000 * 20}px`);
    await scrollTo(1000 * 20);
    expect(ids(appHost)[0]).toBe(idOf(980, 5000));
    expect(options(appHost).length).toBe(20 + 20 + 20);
    expect(q(appHost, '.timeline-window')!.style.top).toBe(`${980 * 20}px`);
    await stop(true);
  });

  it('gives each rendered option its position and the visible count', async () => {
    const { appHost, tab, shell, scrollTo, stop } = await longList(5000);
    await scrollTo(1199 * 20);
    const option = q(appHost, `#${idOf(1199, 5000)}`)!;
    expect([option.getAttribute('aria-posinset'), option.getAttribute('aria-setsize')]).toEqual(['1200', '5000']);
    shell.push(...Array.from({ length: 10 }, () => row({ layer: 'navigation' })));
    tab.layerOn.events = false;
    await scrollTo(0);
    expect(options(appHost).map((o) => [o.getAttribute('aria-posinset'), o.getAttribute('aria-setsize')])[3]).toEqual(['4', '10']);
    await stop(true);
  });

  it('scrolls, selects and focuses the next row when Down leaves the window', async () => {
    const { appHost, list, shell, stop } = await longList(5000, 200);
    const last = options(appHost).at(-1)!;
    expect(last.id).toBe(idOf(29, 5000));
    last.click();
    await settle();
    key(q(appHost, `#${idOf(29, 5000)}`)!, 'ArrowDown');
    await settle();
    runFrame();
    await settle();
    expect(list.scrollTop).toBeGreaterThan(0);
    const next = q(appHost, `#${idOf(30, 5000)}`)!;
    expect(next.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe(next.id);
    shell.push(row(), row());
    await settle();
    expect(q(appHost, `#${idOf(30, 5000)}`)?.getAttribute('aria-selected')).toBe('true');
    await stop(true);
  });

  it('reaches the newest row with Home and with "Show N new"', async () => {
    const { appHost, list, shell, tab, scrollTo, stop } = await longList(5000, 200);
    await scrollTo(3000 * 20);
    q(appHost, `#${idOf(3000, 5000)}`)!.click();
    await settle();
    key(q(appHost, `#${idOf(3000, 5000)}`)!, 'Home');
    await settle();
    expect(list.scrollTop).toBe(0);
    expect(document.activeElement?.id).toBe(idOf(0, 5000));
    await scrollTo(2000 * 20);
    shell.push(row({ title: 'newest' }));
    await settle();
    expect(tab.newCount).toBe(1);
    tab.jumpToNewest();
    await settle();
    expect(list.scrollTop).toBe(0);
    expect(options(appHost)[0].getAttribute('aria-label')).toContain('newest');
    await stop(true);
  });

  it('keeps the rows in view in place when newer rows arrive above them', async () => {
    const { appHost, list, shell, tab, stop } = await longList(5000, 200);
    list.scrollTop = 2000 * 20;
    list.dispatchEvent(new Event('scroll'));
    runFrame();
    await settle();
    const before = ids(appHost)[25];
    tab.layerOn.navigation = false;
    shell.push(row(), row({ layer: 'navigation' }), row());
    await settle();
    expect(list.scrollTop).toBe(2002 * 20);
    runFrame();
    await settle();
    expect(ids(appHost)[25]).toBe(before);
    expect(tab.newCount).toBe(3);
    await stop(true);
  });

  it('keeps the place when a repeated warning moves up from above the view, and a new row still shifts by one', async () => {
    const { appHost, list, shell, scrollTo, stop } = await longList(5000, 200);
    const warning = row({ layer: 'warnings', title: 'Fixture warning', count: 1 });
    shell.push(warning, ...Array.from({ length: 10 }, () => row()));
    await settle();
    runFrame();
    await settle();
    await scrollTo(2000 * 20);
    const before = ids(appHost)[25];
    shell.push({ ...warning, seq: ++nextSeq, count: 2 });
    await settle();
    runFrame();
    await settle();
    expect(list.scrollTop).toBe(2000 * 20);
    expect(ids(appHost)[25]).toBe(before);
    shell.push(row());
    await settle();
    runFrame();
    await settle();
    expect(list.scrollTop).toBe(2001 * 20);
    expect(ids(appHost)[25]).toBe(before);
    await stop(true);
  });

  it('leaves a plain list to the browser when it stays at 300 rows after new rows arrive', async () => {
    const { list, shell, tab, scrollTo, stop } = await longList(299, 200);
    await scrollTo(100 * 20);
    shell.push(row());
    await settle();
    runFrame();
    await settle();
    expect(tab.virtual).toBe(false);
    expect(list.scrollTop).toBe(100 * 20);
    await stop(true);
  });

  it('keeps the rows in view in place when two batches in one turn make the list long', async () => {
    const { list, shell, tab, scrollTo, stop } = await longList(299, 200);
    await scrollTo(100 * 20);
    shell.push(row());
    shell.push(row());
    await settle();
    expect(tab.virtual).toBe(true);
    expect(list.scrollTop).toBe(102 * 20);
    await stop(true);
  });

  it('scrolls to a far row selected from another tab', async () => {
    jest.useFakeTimers();
    const { appHost, tab, stop } = await longList(5000, 200);
    tab.items[1000].row.t = 50_000;
    tab.showMoment(50_000);
    jest.advanceTimersByTime(1);
    await settle();
    const id = tab.items[1000].domId;
    expect(q(appHost, `#${id}`)?.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe(id);
    await stop(true);
  });

  it('lets the list take the tab stop while the stop row is out of view and hands focus to it', async () => {
    const { appHost, scrollTo, stop } = await longList(5000, 200);
    expect(listbox(appHost).hasAttribute('tabindex')).toBe(false);
    q(appHost, `#${idOf(5, 5000)}`)!.click();
    await settle();
    await scrollTo(2000 * 20);
    expect(listbox(appHost).getAttribute('tabindex')).toBe('0');
    expect(options(appHost).filter((o) => o.getAttribute('tabindex') === '0')).toHaveLength(0);
    listbox(appHost).focus();
    await settle();
    runFrame();
    await settle();
    expect(document.activeElement?.id).toBe(idOf(5, 5000));
    await stop(true);
  });

  it('re-measures the rows when their size changes', async () => {
    const observers: Array<{ cb: () => void; watched: Element[] }> = [];
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      watched: Element[] = [];
      constructor(readonly cb: () => void) {
        observers.push(this);
      }
      observe(el: Element) {
        this.watched.push(el);
      }
      disconnect() {}
      unobserve() {}
    } as unknown as typeof ResizeObserver;
    try {
      const { appHost, stop } = await longList(5000);
      for (const option of options(appHost)) Object.defineProperty(option, 'offsetHeight', { value: 24, configurable: true });
      const rowsWindow = q(appHost, '.timeline-window')!;
      observers.find((o) => o.watched.includes(rowsWindow))!.cb();
      runFrame();
      await settle();
      expect(spacer(appHost)!.style.height).toBe(`${5000 * 24}px`);
      await stop(true);
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  it('keeps every row one line of the --row height', () => {
    const css = readFileSync(resolvePath('src/sidebar/styles/lists.css'), 'utf8');
    const rule = css.match(/\.list-row,\s*\.list-head,\s*\.list-table tr\s*\{([^}]*)\}/)![1];
    expect(rule).toContain('height: var(--row);');
  });
});

describe('timeline-tab causes', () => {
  const clickRow = () => row({ detail: { target: 'button.save' } });
  const caused = (cause: TimelineRow['cause']) => row({ layer: 'event-bus', title: 'users:added', detail: { channel: 'users:added', subscribers: 1 }, cause });
  const causeLine = (root: Element) => q(root, '[aria-label="Details"] .cause-line');

  it('links Caused by to the causing row, which it selects', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(clickRow(), caused({ rowId: 'tl-1', label: 'click button.save' }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(causeLine(appHost)!.textContent!.trim()).toBe('Caused by click button.save');
    q(causeLine(appHost)!, 'button')!.click();
    await settle();
    expect(tab.selectedId).toBe('0-tl-1');
    expect(options(appHost).at(-1)!.getAttribute('aria-selected')).toBe('true');
    expect(causeLine(appHost)).toBeNull();
    await stop(true);
  });

  it('names the handler of the causing row in the words of Messaging, with the element in the title', async () => {
    const { appHost, shell, tab, stop } = await render();
    const handled = (handler: string) => row({ detail: { target: 'button.save', handler }, componentId: 'aui-3', componentName: 'counter' });
    shell.push(handled('save()'), handled("{'type':'removeLine'}"), caused({ rowId: 'tl-1', label: 'click button.save' }), row({ layer: 'errors', title: 'boom', detail: { error: 'boom' }, cause: { rowId: 'tl-2', label: 'click button.save' } }));
    await settle();
    tab.select(tab.items.find((item) => item.row.id === 'tl-3')!);
    await settle();
    expect(causeLine(appHost)!.textContent!.trim()).toBe('Caused by click → counter.save()');
    const link = q(causeLine(appHost)!, 'button')!;
    expect(link.title).toBe('click button.save\nSelect the event that caused this one');
    tab.select(tab.items.find((item) => item.row.id === 'tl-4')!);
    await settle();
    expect(causeLine(appHost)!.textContent!.trim()).toBe('Caused by click → dispatch removeLine in counter');
    q(causeLine(appHost)!, 'button')!.click();
    await settle();
    expect(tab.selectedId).toBe('0-tl-2');
    expect(tab.selected!.title).toBe('click → dispatch removeLine');
    await stop(true);
  });

  it('names the handler in a loaded file too', async () => {
    const { appHost, tab, stop } = await render();
    const click = row({ detail: { target: 'button.save', handler: 'save()' }, componentId: 'aui-3', componentName: 'counter' });
    const bus = caused({ rowId: click.id, label: 'click button.save' });
    await tab.loadFile(new File([JSON.stringify({ format: 'aurelia-devtools-timeline', version: 1, savedAt: '2026-01-01T00:00:00.000Z', page: { url: 'http://localhost/', aureliaVersion: 2 }, dropped: 0, rows: [click, bus] })], 'saved.json'));
    tab.select(tab.shownItems.find((item) => item.row.id === bus.id)!);
    await settle();
    expect(causeLine(appHost)!.textContent!.trim()).toBe('Caused by click → counter.save()');
    await stop(true);
  });

  it('names the parent of a nested cause', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row({ layer: 'event-bus', title: 'a' }), caused({ rowId: 'tl-1', label: 'publish a', parent: 'click button.save' }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(causeLine(appHost)!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Caused by publish a ← click button.save');
    await stop(true);
  });

  it('says when the causing row is no longer in the Timeline, without a link', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(caused({ rowId: 'tl-99', label: 'click button.save' }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(causeLine(appHost)!.textContent!.trim()).toBe('Caused by click button.save (no longer in the Timeline)');
    expect(q(causeLine(appHost)!, 'button')).toBeNull();
    await stop(true);
  });

  it('keeps the cause out of the Event properties', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(clickRow(), caused({ rowId: 'tl-1', label: 'click button.save' }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(tab.eventFacts.map((f) => f.term)).toEqual(['Subscribers']);
    expect(q(appHost, '[aria-label="Details"] dl.facts')!.textContent).not.toMatch(/cause|"/i);
    await stop(true);
  });
});

describe('timeline-tab watched changes', () => {
  const change = (from: string, to: string, payload: unknown = { oldValue: Number(from), newValue: Number(to) }) =>
    row({ title: 'counter.value', detail: { change: 'watched', from, to }, payload });

  it('reads Change with the old and new value in the row', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(change('1', '2'));
    await settle();
    expect(q(options(appHost)[0], '.timeline-tag')!.textContent!.trim()).toBe('Change');
    expect(q(options(appHost)[0], '.timeline-title')!.textContent!.trim()).toBe('counter.value: 1 → 2');
    await stop(true);
  });

  it('shows the typed old and new value in the detail once, without from and to strings', async () => {
    const { shell, tab, stop } = await render();
    shell.push(change('1', '2'));
    await settle();
    tab.select(tab.items[0]);
    expect(tab.eventFacts).toEqual([]);
    expect(tab.payloadProperties.map((p) => [p.name, p.value])).toEqual([['oldValue', 1], ['newValue', 2]]);
    await stop(true);
  });

  it('Payload row: logs the shown copy of its value', async () => {
    const { appHost, shell, host, stop } = await render();
    const logCopy = ((host as any).logCopy = mock(async (..._args: unknown[]) => ({ ok: true, found: true })));
    shell.push(change('1', '2', { oldValue: 1, newValue: { a: 2 } }));
    await settle();
    options(appHost)[0].click();
    await settle();
    q(appHost, 'button[aria-label="More actions for newValue"]')!.click();
    await settle();
    const items = [...appHost.querySelectorAll<HTMLButtonElement>('.row-menu [role="menuitem"]')];
    expect(items.map((item) => item.textContent!.trim())).toEqual(['Log to console']);
    items[0].click();
    await settle();
    expect(logCopy.mock.calls).toEqual([[{ a: 2 }, 'counter.value payload.newValue']]);
    await stop(true);
  });

  it('keeps from and to in the detail when the payload has no typed values', async () => {
    const { shell, tab, stop } = await render();
    shell.push(change('1', '2', 'raw'));
    await settle();
    tab.select(tab.items[0]);
    expect(tab.eventFacts.map((f) => f.term)).toEqual(['From', 'To']);
    await stop(true);
  });

  describe('the line that wrote the value', () => {
    const site = { url: 'http://localhost/assets/index.js', line: 1, column: 100 };
    const show = async (located: Located, added: Partial<TimelineRow> = { site }) => {
      const locate = mock((_site: SourceSite) => located);
      const host = Object.assign(makeHost(), { sites: stubSites(locate), openSourceSite: mock(async () => ({ ok: true, message: 'Opened' })) });
      const f = { ...(await render({ host })), host, locate };
      f.shell.push({ ...change('1', '2'), ...added });
      await settle();
      options(f.appHost)[0].click();
      await settle();
      return f;
    };
    const setFrom = (root: Element) => q(root, '.timeline-set-from')?.textContent ?? null;
    const actions = (root: Element) => [...root.querySelectorAll('.open-actions .nav-sources, .open-actions .nav-editor')].map((b) => b.getAttribute('aria-label'));

    it('names the original file and line, with Sources and Editor', async () => {
      const { appHost, host, locate, stop } = await show({ file: { relative: 'src/app.ts' }, url: 'http://localhost/src/app.ts', line: 101, column: 7 });
      expect(locate).toHaveBeenCalledWith(site);
      expect(setFrom(appHost)).toBe('Set from app.ts:101');
      expect(actions(appHost)).toEqual(['Open app.ts:101 in Sources', 'Open app.ts:101 in editor']);
      byLabel(appHost, 'Open app.ts:101 in Sources').click();
      expect(host.openSourceSite).toHaveBeenCalledWith(site);
      await stop(true);
    });

    it('names the built file without a source map', async () => {
      const { appHost, stop } = await show({ error: 'No source map for index.js' });
      expect(setFrom(appHost)).toBe('Set from index.js:1');
      await stop(true);
    });

    it('names the file alone when its source map cannot be read', async () => {
      const { appHost, stop } = await show({ error: 'Could not load the source map for index.js.' });
      expect(setFrom(appHost)).toBe('Set from index.js');
      await stop(true);
    });

    it('says nothing when the original is Aurelia itself', async () => {
      const bundled = await show({ file: { relative: 'node_modules/@aurelia/runtime/dist/esm/index.mjs' }, line: 5, column: 1 });
      expect([setFrom(bundled.appHost), actions(bundled.appHost)]).toEqual([null, []]);
      await bundled.stop(true);
    });

    it('says nothing when the writer is not known', async () => {
      const unknown = await show({ error: 'x' }, {});
      expect([setFrom(unknown.appHost), actions(unknown.appHost)]).toEqual([null, []]);
      expect(unknown.locate).not.toHaveBeenCalled();
      await unknown.stop(true);
    });

    it('goes when another row is selected', async () => {
      const { appHost, shell, stop } = await show({ file: { relative: 'src/app.ts' }, line: 101, column: 7 });
      shell.push(change('2', '3'));
      await settle();
      options(appHost)[0].click();
      await settle();
      expect(setFrom(appHost)).toBeNull();
      await stop(true);
    });
  });

  const restoreItem = (root: Element) => q(root, '.timeline-restore');
  const openMore = async (root: Element) => {
    (root.querySelector('.detail-actions more-menu button[aria-haspopup="menu"]') as HTMLElement | null)?.click();
    await settle();
  };
  const selectFirst = async (f: Awaited<ReturnType<typeof render>>, added: TimelineRow) => {
    f.shell.push(added);
    await settle();
    f.tab.select(f.tab.items.find((item) => item.row.id === added.id)!);
    await settle();
    await openMore(f.appHost);
  };

  it('Restore a number: writes the old value through the property write and announces', async () => {
    const host = Object.assign(makeHost(), { setPropertyById: mock(async () => ({ ok: true })) });
    const f = await render({ host });
    await selectFirst(f, change('7', '8'));
    const item = restoreItem(f.appHost)!;
    expect(item.textContent!.trim()).toBe('Restore old value');
    expect(item.title).toBe('Set value back to 7');
    item.click();
    await settle();
    expect(host.setPropertyById).toHaveBeenCalledWith('aui-3', 'value', 7);
    expect(f.announcer.message).toBe('Restored value');
    await f.stop(true);
  });

  it('restores null, booleans and recorded strings', async () => {
    const f = await render();
    for (const [from, value] of [['null', null], ['true', true], ['"a"', 'a']] as const) {
      await selectFirst(f, change(from, '1', { oldValue: value, newValue: 1 }));
      expect(f.tab.restoreTarget?.value).toBe(value);
    }
    await f.stop(true);
  });

  it('shows the write error in the detail', async () => {
    const host = Object.assign(makeHost(), { setPropertyById: mock(async () => ({ error: 'Cannot set property value' })) });
    const f = await render({ host });
    await selectFirst(f, change('7', '8'));
    restoreItem(f.appHost)!.click();
    await settle();
    expect(q(f.appHost, '.timeline-reveal-note')!.textContent!.trim()).toBe('Could not restore value: Cannot set property value');
    await f.stop(true);
  });

  it('Not for objects: no item for objects, Dates turned into strings, NaN, nested paths or detached components', async () => {
    const f = await render();
    const cases = [
      change('{…}', '1', { oldValue: { a: 1 }, newValue: 1 }),
      change('Mon Jan 01 2026', '1', { oldValue: '2026-01-01T00:00:00.000Z', newValue: 1 }),
      change('NaN', '1', { oldValue: null, newValue: 1 }),
      change('undefined', '1', { newValue: 1 }),
      change('[Circular]', '1', { oldValue: '[Circular]', newValue: 1 }),
      row({ title: 'counter.user.name', detail: { change: 'watched', from: '"a"', to: '"b"' }, payload: { oldValue: 'a', newValue: 'b' } }),
      row({ title: 'click', detail: { from: '7' }, payload: { oldValue: 7 } }),
    ];
    for (const item of cases) {
      await selectFirst(f, item);
      expect(restoreItem(f.appHost)).toBeNull();
    }
    f.tab.componentDetached = true;
    await selectFirst(f, change('7', '8'));
    f.tab.componentDetached = true;
    await settle();
    expect(restoreItem(f.appHost)).toBeNull();
    await f.stop(true);
  });

  it('Not for loaded files', async () => {
    const f = await render({ host: Object.assign(makeHost(), { getPageUrl: mock(async () => 'http://localhost:4173/') }) });
    const file = new File([JSON.stringify({ format: 'aurelia-devtools-timeline', version: 1, savedAt: new Date(2026, 11, 6).toISOString(), page: { url: 'http://localhost:4173/', aureliaVersion: 2 }, dropped: 0, rows: [change('7', '8')] })], 'old.json');
    await f.tab.loadFile(file);
    await settle();
    f.tab.select(f.tab.shownItems[0]);
    await settle();
    expect(f.tab.selected).not.toBeNull();
    expect(restoreItem(f.appHost)).toBeNull();
    await f.stop(true);
  });

  it('names watched changes in the Events chip title', async () => {
    const { appHost, stop } = await render();
    expect(chips(appHost)[0].title).toBe('Show or hide DOM events handled by event bindings, and watched property changes');
    await stop(true);
  });
});

describe('timeline-tab durations', () => {
  const titles = (root: Element) => options(root).map((o) => o.querySelector('.timeline-title')!.textContent);

  it('Muted duration: shows "12 ms" after the title and ends the label with it', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row({ duration: 12.43 }), row({ title: 'input' }));
    await settle();
    const [input, click] = options(appHost);
    expect(click.querySelector('.timeline-duration')!.textContent).toBe('12 ms');
    expect(click.getAttribute('aria-label')!.endsWith(', 12 ms')).toBe(true);
    expect(input.querySelector('.timeline-duration')!.textContent).toBe('');
    expect(input.getAttribute('aria-label')!.endsWith('ms')).toBe(false);
    await stop(true);
  });

  it('writes durations as the Profiler does', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row({ duration: 300.4 }), row({ duration: 0.04 }), row({ duration: 2.8 }));
    await settle();
    expect(options(appHost).map((o) => o.querySelector('.timeline-duration')!.textContent)).toEqual(['2.8 ms', '<0.1 ms', '300 ms']);
    await stop(true);
  });

  it('Threshold hides short rows and rows without a duration, also for rows that arrive while it is set', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(row({ title: 'two', duration: 2 }), row({ title: 'eight', duration: 8 }), row({ title: 'none' }));
    await settle();
    tab.filter = '>5';
    await settle();
    expect(titles(appHost)).toEqual(['eight']);
    shell.push(row({ title: 'nine', duration: 9 }), row({ title: 'one', duration: 1 }));
    await settle();
    expect(titles(appHost)).toEqual(['nine', 'eight']);
    tab.filter = 'nin >=5ms';
    await settle();
    expect(titles(appHost)).toEqual(['nine']);
    tab.filter = '>x';
    await settle();
    expect(titles(appHost)).toEqual([]);
    await stop(true);
  });
});

describe('timeline-tab duration hint', () => {
  it('titles the filter with the duration token', async () => {
    const { appHost, stop } = await render();
    expect(byLabel(appHost, 'Filter events').getAttribute('title')).toBe('Filter by text; >20 keeps events that took 20 ms or more');
    await stop(true);
  });
});

describe('timeline-tab plugins layer', () => {
  const pluginRow = (extra: Partial<TimelineRow> = {}) =>
    row({ layer: 'plugins', title: 'Item added', componentId: undefined, componentName: undefined, detail: { Plugin: 'Cart', items: 3 }, ...extra });

  it('shows five chips when no plugin adds timeline rows', async () => {
    const { appHost, stop } = await render();
    expect(chips(appHost).map((c) => c.textContent!.replace('✓', '').trim())).toEqual(['DOM events', 'Messages', 'Navigation', 'Errors', 'Warnings']);
    await stop(true);
  });

  it('shows the Plugins chip with its hint when a plugin adds timeline rows and tags rows with the plugin label', async () => {
    const { appHost, shell, stop } = await render({ shell: makeShell({ hasTimelinePlugins: true }) });
    shell.push(pluginRow());
    await settle();
    const chip = chips(appHost)[5];
    expect(chip.textContent!.trim()).toBe('Plugins 1');
    expect(chip.title).toBe('Show or hide rows added by Aurelia plugins');
    expect(options(appHost)[0].querySelector('.timeline-tag')!.textContent).toBe('Cart');
    expect(options(appHost)[0].classList.contains('layer-plugins')).toBe(true);
    await stop(true);
  });

  it('toggles Plugins with 6 only while the chip is shown', async () => {
    const hidden = await render();
    hidden.shell.push(row());
    await settle();
    key(options(hidden.appHost)[0], '6');
    await settle();
    expect(hidden.tab.layerOn.plugins).toBe(true);
    await hidden.stop(true);
    nextSeq = 0;
    const { appHost, shell, stop } = await render({ shell: makeShell({ hasTimelinePlugins: true }) });
    shell.push(pluginRow());
    await settle();
    key(options(appHost)[0], '6');
    await settle();
    expect(chips(appHost)[5].getAttribute('aria-pressed')).toBe('false');
    await stop(true);
  });

  it('needs all six chips off for the all-off note and Show all turns all six on', async () => {
    const { appHost, stop } = await render({ shell: makeShell({ hasTimelinePlugins: true }) });
    for (const chip of chips(appHost).slice(0, 5)) chip.click();
    await settle();
    expect(appHost.textContent).not.toContain('All types are off.');
    chips(appHost)[5].click();
    await settle();
    expect(appHost.textContent).toContain('All types are off.');
    [...appHost.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Show all')!.click();
    await settle();
    expect(chips(appHost).map((c) => c.getAttribute('aria-pressed'))).toEqual(['true', 'true', 'true', 'true', 'true', 'true']);
    await stop(true);
  });

  it('counts the five shown chips for the all-off note while the Plugins chip is hidden', async () => {
    const { appHost, stop } = await render();
    for (const chip of chips(appHost)) chip.click();
    await settle();
    expect(appHost.textContent).toContain('All types are off.');
    await stop(true);
  });
});

describe('timeline-tab columns', () => {
  const list = (root: Element) => q(root, '.timeline-list')!;
  const handle = (root: Element, label: string) => q(root, `.timeline-header [role="separator"][aria-label="${label} column width"]`)!;
  const menuItems = (root: Element) => [...root.querySelectorAll<HTMLElement>('.timeline-header [role="menu"] [role^="menuitem"]')];

  it('offers a handle on Time, Type, Duration and Component and keeps the labels out of the reading order', async () => {
    const { appHost, stop } = await render();
    const header = q(appHost, '.timeline-header')!;
    expect(header.hasAttribute('aria-hidden')).toBe(false);
    expect([...header.querySelectorAll('[role="separator"]')].map((s) => s.getAttribute('aria-label'))).toEqual([
      'Time column width', 'Type column width', 'Duration column width', 'Component column width',
    ]);
    expect([...header.querySelectorAll(':scope > span > [aria-hidden="true"]')].map((s) => s.textContent!.trim())).toEqual(['Time', 'Type', 'Name', 'Duration', 'Component']);
    expect(q(header, '.column-menu-btn')!.getAttribute('aria-label')).toBe('Columns');
    await stop(true);
  });

  it('a key step sets --col-type on the list without re-rendering rows', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(row(), row(), row());
    tab.filter = '';
    await settle();
    const ids = options(appHost).map((o) => o.id);
    const first = options(appHost)[0];
    tab.columns.resize('type', 72, false);
    key(handle(appHost, 'Type'), 'ArrowRight');
    await settle();
    expect(list(appHost).style.getPropertyValue('--col-type')).toBe('80px');
    expect(options(appHost).map((o) => o.id)).toEqual(ids);
    expect(options(appHost)[0] === first).toBe(true);
    await stop(true);
  });

  it('hides Duration from the Columns menu and keeps Event', async () => {
    const { appHost, stop } = await render();
    q(appHost, '.timeline-header .column-menu-btn')!.click();
    await settle();
    const items = menuItems(appHost);
    expect(items.map((i) => i.textContent!.trim())).toEqual(['Time', 'Type', 'Name', 'Duration', 'Component', 'Reset columns']);
    expect(items[2].getAttribute('aria-disabled')).toBe('true');
    items[3].click();
    await settle();
    expect(list(appHost).classList.contains('col-hidden-duration')).toBe(true);
    await stop(true);
  });

  it('opens the Columns menu on right-click of the header', async () => {
    const { appHost, stop } = await render();
    q(appHost, '.timeline-header')!.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 30, clientY: 10 }));
    await settle();
    expect(menuItems(appHost).length).toBe(6);
    await stop(true);
  });

  it('restores saved widths and hidden columns, and falls back on a bad value', async () => {
    localStorage.setItem('au-devtools.columns.timeline', '{"w":{"component":300},"h":["type","title"]}');
    const first = await render();
    expect(list(first.appHost).style.getPropertyValue('--col-component')).toBe('300px');
    expect(list(first.appHost).className).toContain('col-hidden-type');
    expect(list(first.appHost).className).not.toContain('col-hidden-title');
    await first.stop(true);
    localStorage.setItem('au-devtools.columns.timeline', 'not json');
    const second = await render();
    expect(list(second.appHost).getAttribute('style') ?? '').toBe('');
    await second.stop(true);
  });

  it('uses the custom properties with today\'s widths as defaults and keeps the row height', () => {
    const css = readFileSync(resolvePath('src/panel/tabs/timeline-tab.css'), 'utf8');
    expect(css).toContain('var(--col-time, 12ch)');
    expect(css).toContain('var(--col-type, 72px)');
    expect(css).toContain('var(--col-duration, 64px)');
    expect(css).toContain('var(--col-component, 30%)');
    expect(css).toMatch(/\.col-hidden-duration \.timeline-duration/);
  });
});

describe('timeline-tab save and load', () => {
  const PAGE_URL = 'http://localhost:4173/users/1';
  const saved = (rows: TimelineRow[], extra: object = {}) =>
    new File([JSON.stringify({ format: 'aurelia-devtools-timeline', version: 1, savedAt: new Date(2026, 11, 6, 14, 12).toISOString(), page: { url: PAGE_URL, aureliaVersion: 2 }, dropped: 0, rows, ...extra })], 'old.json');
  const toolbarButton = (root: Element, text: string) => [...root.querySelectorAll('.timeline-toolbar button')].find((b) => b.textContent!.trim() === text) as HTMLButtonElement | undefined;
  const loadedHost = () => Object.assign(makeHost(), { getPageUrl: mock(async () => PAGE_URL) });

  it('says before saving what a file holds', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(row());
    await settle();
    q(appHost, '.timeline-toolbar more-menu button')!.click();
    await settle();
    expect(toolbarButton(appHost, 'Save')!.title).toBe("Save the Timeline as a JSON file. It contains this page's component names, event targets and values, with hidden keys masked.");
    await stop(true);
  });

  it('Timeline without rows: More actions has Load and no Save, then both, and a loaded file has Load as a button', async () => {
    const { appHost, shell, tab, stop } = await render();
    const more = () => q(appHost, '.timeline-toolbar more-menu button[aria-haspopup="menu"]');
    const items = () => [...appHost.querySelectorAll<HTMLElement>('.timeline-toolbar [role="menuitem"]')];
    more()!.click();
    await settle();
    expect(items().map((item) => item.textContent!.trim())).toEqual(['Load…']);
    more()!.click();
    shell.push(row());
    await settle();
    more()!.click();
    await settle();
    expect(items().map((item) => item.textContent!.trim())).toEqual(['Save', 'Load…']);
    const opened = spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {});
    items()[1].click();
    await settle();
    expect([opened.mock.calls.length, items().length]).toEqual([1, 0]);
    await tab.loadFile(saved([row({ title: 'old-a' })]));
    await settle();
    expect([more() === null, !!toolbarButton(appHost, 'Load…')]).toEqual([true, true]);
    await stop(true);
  });

  it('shows Duration only where Name keeps 12 characters', () => {
    const css = readFileSync(resolvePath('src/panel/tabs/timeline-tab.css'), 'utf8');
    const hidden = [...css.matchAll(/@container timeline-list ([^{]+) \{\s*\.timeline-duration \{ display: none; \}/g)].map(([, query]) => query);
    expect(hidden).toEqual(['(max-width: 339.98px)']);
    expect(css).toMatch(/@container timeline-list \(min-width: 425px\) and \(max-width: 539\.98px\) \{\s*\.timeline-list:not\(\.col-hidden-component\) \.timeline-duration \{ display: none; \}/);
  });

  it('saves the rows with hidden keys masked and announces the file name', async () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 11, 6, 14, 12));
    const create = spyOn(URL, 'createObjectURL').mockReturnValue('blob:timeline');
    spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clicks: string[] = [];
    spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push(this.download);
    });
    const f = await render({ host: loadedHost() });
    f.shell.push(row({ layer: 'event-bus', title: 'login', payload: { user: 'ada', password: 'x' }, cause: { rowId: 'tl-0', label: 'click button' } }));
    await f.tab.save();
    jest.runAllTimers();
    const file = JSON.parse(await (create.mock.calls[0][0] as Blob).text());
    expect([file.format, file.page.url, file.page.aureliaVersion, file.rows.length]).toEqual(['aurelia-devtools-timeline', PAGE_URL, 2, 1]);
    expect(file.rows[0].payload).toEqual({ user: 'ada', password: '[hidden]' });
    expect(file.rows[0].cause).toEqual({ rowId: 'tl-0', label: 'click button' });
    expect(clicks).toEqual(['aurelia-timeline-localhost-2026-12-06-1412.json']);
    expect(f.announcer.message).toBe('Saved aurelia-timeline-localhost-2026-12-06-1412.json');
    jest.useRealTimers();
    await f.stop(true);
  });

  it('says how many older events were dropped before a loaded file was saved', async () => {
    const { appHost, tab, stop } = await render();
    await tab.loadFile(saved([row({ title: 'old-d' })], { dropped: 3 }));
    await settle();
    expect(q(appHost, '.timeline-loaded [role="status"]')!.textContent!.trim()).toBe(`Loaded from old.json, saved 2026-12-06 14:12 from ${PAGE_URL}. 3 older events were dropped before saving.`);
    await tab.loadFile(saved([row({ title: 'old-d' })], { dropped: 1 }));
    expect(tab.loaded!.line).toEndWith(' 1 older event was dropped before saving.');
    await tab.loadFile(saved([row({ title: 'old-d' })], { dropped: 2025 }));
    expect(tab.loaded!.line).toEndWith(' 2,025 older events were dropped before saving.');
    await stop();
  });

  it('shows a loaded file read-only and goes back to the live rows that arrived meanwhile', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(row({ title: 'live-1' }));
    await settle();
    await tab.loadFile(saved([row({ title: 'old-a' }), row({ title: 'old-b' }), row({ title: 'old-c' })]));
    await settle();
    expect(options(appHost).map((o) => q(o, '.timeline-title')!.textContent)).toEqual(['old-c', 'old-b', 'old-a']);
    expect(q(appHost, '.timeline-loaded [role="status"]')!.textContent!.trim()).toBe(`Loaded from old.json, saved 2026-12-06 14:12 from ${PAGE_URL}.`);
    expect(toolbarButton(appHost, 'Close')).toBeUndefined();
    expect(q(appHost, '.timeline-loaded button')!.textContent!.trim()).toBe('Close');
    expect(q(appHost, '.timeline-loaded button')!.title).toBe('Close the file and show the live Timeline');
    for (const text of ['Record', 'Reload and record', 'Clear', 'Save']) expect(toolbarButton(appHost, text)).toBeUndefined();
    shell.push(row({ title: 'live-2', seq: 2 }));
    await settle();
    expect(options(appHost)).toHaveLength(3);
    q(appHost, '.timeline-loaded button')!.click();
    await settle();
    expect(options(appHost).map((o) => q(o, '.timeline-title')!.textContent)).toEqual(['live-2', 'live-1']);
    expect(q(appHost, '.timeline-loaded')).toBeNull();
    expect(toolbarButton(appHost, 'Record')).toBeDefined();
    await stop(true);
  });

  it('selects the causing row within the loaded rows and hides live-only links', async () => {
    const { appHost, tab, host, stop } = await render();
    const click = row({ title: 'click', detail: { target: 'button.save' }, site: { url: 'http://localhost:4173/app.ts', line: 3, column: 1 } });
    const bus = row({ layer: 'event-bus', title: 'users:added', detail: { channel: 'users:added' }, cause: { rowId: click.id, label: 'click button.save' } });
    await tab.loadFile(saved([click, bus]));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(q(appHost, '.timeline-show-listeners')).toBeNull();
    q(appHost, '.cause-line button')!.click();
    await settle();
    expect(tab.selectedId).toBe(`0-${click.id}`);
    expect(q(appHost, '.open-actions')).toBeNull();
    expect(q(appHost, '.timeline-loaded-site')!.textContent).toBe('Recorded at app.ts');
    expect(host.getComponentTreeV2).not.toHaveBeenCalled();
    await stop(true);
  });

  it('ignores Ctrl+E and Ctrl+L while a file is loaded', async () => {
    const { appHost, tab, host, stop } = await render();
    await tab.loadFile(saved([row()]));
    await settle();
    host.configureTimeline.mockClear();
    key(q(appHost, '.timeline-tab')!, 'e', { ctrlKey: true });
    key(q(appHost, '.timeline-tab')!, 'l', { ctrlKey: true });
    await settle();
    expect(host.configureTimeline).not.toHaveBeenCalled();
    expect(host.clearTimeline).not.toHaveBeenCalled();
    await stop(true);
  });

  it('goes back to live when another tab asks for a row', async () => {
    const { shell, tab, stop } = await render();
    shell.push(row({ title: 'live-1' }));
    await tab.loadFile(saved([row({ title: 'old' })]));
    expect(tab.showRow('tl-1')).toBe(true);
    expect(tab.loaded).toBeNull();
    await stop(true);
  });

  it('shows a message for a file that is not a Timeline and keeps the live rows', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(row({ title: 'live-1' }));
    await tab.loadFile(new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1 })], 'p.json'));
    await settle();
    expect(q(appHost, '.notice-error')!.textContent!.trim()).toBe('This file is not an Aurelia DevTools Timeline.');
    expect(options(appHost)).toHaveLength(1);
    expect(tab.loaded).toBeNull();
    await stop(true);
  });
});

describe('timeline-tab exclude rules', () => {
  const ruleShell = (excludeRules: unknown[] = []) => {
    const shell: any = makeShell({ excludeRules });
    shell.addExcludeRule = mock((rule: any) => (shell.excludeRules = [...shell.excludeRules, rule]));
    shell.removeExcludeRule = mock((rule: any) => (shell.excludeRules = shell.excludeRules.filter((r: any) => JSON.stringify(r) !== JSON.stringify(rule))));
    return shell as ReturnType<typeof makeShell>;
  };
  const openMore = async (root: Element) => {
    (root.querySelector('.detail-actions more-menu button[aria-haspopup="menu"]') as HTMLElement).click();
    await settle();
  };
  const exclusions = async (root: Element) => {
    await openMore(root);
    const names = [...root.querySelectorAll('.detail-actions [role="menuitem"]')].map((b) => b.textContent!.trim());
    await openMore(root);
    return names;
  };
  const ruleChips = (root: Element) => [...root.querySelectorAll('[role="list"][aria-label="Not recorded"] [role="listitem"]')].map((c) => c.textContent!.replace('×', '').trim());

  it('Exclude an event: adds an event rule for the row and a component rule for its component', async () => {
    const shell: any = ruleShell();
    const { appHost, stop } = await render({ shell });
    shell.push(row({ title: 'input' }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(await exclusions(appHost)).toEqual(['Exclude this event', 'Exclude counter']);
    await openMore(appHost);
    expect(byLabel(appHost, 'Exclude this event').title).toBe('Stop recording input (DOM event)');
    byLabel(appHost, 'Exclude this event').click();
    await settle();
    await openMore(appHost);
    byLabel(appHost, 'Exclude counter').click();
    expect(shell.addExcludeRule.mock.calls).toEqual([[{ on: 'event', layer: 'events', title: 'input' }], [{ on: 'component', name: 'counter' }]]);
    await settle();
    expect(ruleChips(appHost)).toEqual(['input', 'counter']);
    await stop(true);
  });

  it('offers the component button only when the row names a component', async () => {
    const shell: any = ruleShell();
    const { appHost, stop } = await render({ shell });
    shell.push(row({ layer: 'event-bus', title: 'tick', componentId: undefined, componentName: undefined }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(await exclusions(appHost)).toEqual(['Exclude this event']);
    await stop(true);
  });

  it('Remove a rule: shows Timeline rules only and hides the list without them', async () => {
    const shell: any = ruleShell([{ on: 'event', layer: 'events', title: 'input' }, { on: 'message', name: 'tick' }]);
    const { appHost, stop } = await render({ shell });
    expect(ruleChips(appHost)).toEqual(['input']);
    expect(q(appHost, '[role="listitem"]')!.title).toBe('DOM events');
    byLabel(appHost, 'Record input again').click();
    await settle();
    expect(shell.removeExcludeRule.mock.calls).toEqual([[{ on: 'event', layer: 'events', title: 'input' }]]);
    expect(q(appHost, '[aria-label="Not recorded"]')).toBeNull();
    await stop(true);
  });
});

describe('timeline-tab one row per navigation', () => {
  const start = (id: number, path: string, extra: Partial<TimelineRow> = {}) =>
    row({ layer: 'navigation', title: `Navigating to ${path}`, componentId: undefined, componentName: undefined, detail: { id, path, instructions: path }, ...extra });
  const end = (id: number, path: string, extra: Partial<TimelineRow> = {}) =>
    row({ layer: 'navigation', title: `Navigated to ${path}`, componentId: 'aui-9', componentName: 'user-detail', duration: 8, detail: { id, path, instructions: path, trigger: 'api' }, ...extra });
  const navChip = (root: Element) => chips(root).find((c) => c.textContent!.includes('Navigation'))!.textContent!.trim();

  it('folds the end row into its start row, which keeps its id and time', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(start(3, '/users/1', { t: T0 }));
    await settle();
    shell.push(end(3, '/users/1', { t: T0 + 8 }));
    await settle();
    expect(tab.items.map((item) => [item.row.id, item.row.t, item.title, item.durationText, item.component])).toEqual([['tl-1', T0, 'Navigated to /users/1', '8.0 ms', 'user-detail']]);
    expect(navChip(appHost)).toBe('Navigation 1');
    await stop(true);
  });

  it('folds a start and end row that arrive in one batch', async () => {
    const { shell, tab, stop } = await render();
    shell.push(start(3, '/a'), end(3, '/a'), start(4, '/b'));
    await settle();
    expect(tab.items.map((item) => item.title)).toEqual(['Navigated to /a', 'Navigating to /b…']);
    await stop(true);
  });

  it('reads Navigating to with an ellipsis while the navigation runs', async () => {
    const { appHost, shell, stop } = await render();
    shell.push(start(3, '/users/1'));
    await settle();
    expect(q(options(appHost)[0], '.timeline-title')!.textContent!.trim()).toBe('Navigating to /users/1…');
    await stop(true);
  });

  it('does not fold the end row of a new page into a start row from before the reload', async () => {
    const { shell, tab, stop } = await render();
    shell.push(start(3, '/a'));
    await settle();
    shell.navigate();
    await settle();
    shell.push(end(3, '/b', { seq: 1, id: 'tl-1' }));
    await settle();
    expect(tab.items.map((item) => item.title)).toEqual(['Navigating to /a…', 'Navigated to /b']);
    await stop(true);
  });

  it('adds an end row without its start as its own row', async () => {
    const { shell, tab, stop } = await render();
    shell.push(start(1, '/a'), end(2, '/about'));
    await settle();
    expect(tab.items.map((item) => item.title)).toEqual(['Navigating to /a…', 'Navigated to /about']);
    await stop(true);
  });

  it('keeps the selection on the folded row', async () => {
    const { shell, tab, stop } = await render();
    shell.push(start(3, '/a'));
    await settle();
    tab.select(tab.items[0]);
    shell.push(end(3, '/a'));
    await settle();
    expect(tab.selected!.title).toBe('Navigated to /a');
    await stop(true);
  });

  it('resolves a cause naming the end row to the folded row', async () => {
    const { appHost, shell, tab, stop } = await render();
    shell.push(start(3, '/a'), end(3, '/a'), row({ layer: 'event-bus', title: 'loaded', cause: { rowId: 'tl-2', label: 'Navigated to /a' } }));
    await settle();
    options(appHost)[0].click();
    await settle();
    q(appHost, '[aria-label="Details"] .cause-line button')!.click();
    await settle();
    expect(tab.selectedId).toBe('0-tl-1');
    await stop(true);
  });

  it('folds the rows of a loaded file', async () => {
    const { tab, stop } = await render();
    const file = new File([JSON.stringify({ format: 'aurelia-devtools-timeline', version: 1, savedAt: new Date(2026, 11, 6).toISOString(), page: { url: 'http://localhost/', aureliaVersion: 2 }, dropped: 0, rows: [start(5, '/x'), end(5, '/x')] })], 'old.json');
    await tab.loadFile(file);
    expect(tab.shownItems.map((item) => [item.row.id, item.title])).toEqual([['tl-1', 'Navigated to /x']]);
    await stop(true);
  });
});

describe('timeline-tab event facts without repeats', () => {
  it('shows Target in sentence case without Type, name, time or handler for a click row', async () => {
    const { shell, tab, stop } = await render();
    shell.push(row({ detail: { target: 'button.increment', handler: 'increment()' } }));
    await settle();
    tab.select(tab.items[0]);
    expect(tab.eventFacts.map((f) => [f.term, f.value])).toEqual([['Target', 'button.increment']]);
    await stop(true);
  });

  it('leaves out a message channel equal to the title and keeps Subscribers 0', async () => {
    const { shell, tab, stop } = await render();
    shell.push(row({ layer: 'event-bus', title: 'counter:changed', componentId: undefined, componentName: undefined, detail: { channel: 'counter:changed', subscribers: 0 } }));
    await settle();
    tab.select(tab.items[0]);
    expect(tab.eventFacts.map((f) => [f.term, f.value])).toEqual([['Subscribers', '0']]);
    await stop(true);
  });

  it('keeps the keys of a plugin row as the plugin wrote them', async () => {
    const { shell, tab, stop } = await render();
    shell.push(row({ layer: 'plugins', title: 'saved', detail: { Plugin: 'i18n', localeName: 'de' } }));
    await settle();
    tab.select(tab.items[0]);
    expect(tab.eventFacts.map((f) => f.term)).toEqual(['Plugin', 'localeName']);
    await stop(true);
  });
});

describe('timeline-tab warnings for the Problems tab', () => {
  const held = (shell: any) => shell.onTimelineWarnings.mock.calls.at(-1)?.[0].map((r: TimelineRow) => r.title);
  const warn = (title: string, extra: Partial<TimelineRow> = {}) => row({ layer: 'warnings', title, count: 1, ...extra });

  it('hands over the warnings it holds when one arrives, repeats or is cleared, and nothing for other rows', async () => {
    const shell = makeShell({ onTimelineWarnings: mock() }) as any;
    const { stop, tab } = await render({ shell });
    shell.push(row());
    expect(shell.onTimelineWarnings).not.toHaveBeenCalled();
    const first = warn('a');
    shell.push(first, warn('b'));
    expect(held(shell)).toEqual(['a', 'b']);
    shell.push({ ...first, seq: ++nextSeq, count: 2 });
    expect(held(shell)).toEqual(['b', 'a']);
    await tab.clear();
    expect(held(shell)).toEqual([]);
    await stop(true);
  });

  it('forgets a warning that left the buffer and those of an earlier page, whose rows stay listed', async () => {
    const shell = makeShell({ onTimelineWarnings: mock() }) as any;
    const { stop, tab } = await render({ shell });
    shell.push(warn('a'), warn('b'));
    tab.onBufferSizeChanged(1);
    expect(held(shell)).toEqual(['b']);
    shell.navigate();
    expect(held(shell)).toEqual([]);
    expect(tab.items).toHaveLength(1);
    await stop(true);
  });

  it('shows the row of this page, not one of an earlier page with the same number', async () => {
    const { stop, tab, shell } = await render();
    shell.push(row({ seq: 1, layer: 'errors', title: 'old', id: 'tl-1' }));
    shell.navigate();
    shell.push(row({ seq: 1, layer: 'errors', title: 'new', id: 'tl-1' }));
    expect(tab.showRow('tl-1')).toBe(true);
    expect(tab.selected!.row.title).toBe('new');
    await stop(true);
  });

  it('finds the row an error was recorded as', async () => {
    const { stop, tab, shell } = await render();
    shell.push(row({ layer: 'errors', title: 'boom', id: 'tl-boom' }));
    expect(tab.errorRowId(T0, 'boom')).toBe('tl-boom');
    expect(tab.errorRowId(T0, 'bang')).toBeNull();
    await stop(true);
  });
});

describe('timeline-tab rows of two pages', () => {
  const nav = (id: number, path: string, done: boolean, extra: Partial<TimelineRow> = {}) =>
    row({ layer: 'navigation', title: `${done ? 'Navigated' : 'Navigating'} to ${path}`, componentId: undefined, componentName: undefined, detail: { id, path, to: path }, ...extra });
  const caused = (rowId: string, title: string) => row({ layer: 'event-bus', title, cause: { rowId, label: 'click' } });
  const marked = (root: Element) => options(root).filter((o) => o.getAttribute('aria-selected') === 'true');
  const pageOf = (origin: number, rows: TimelineRow[]) => ({ rows, dropped: 0, config: config({ recording: true }), timeOrigin: origin }) as any;

  async function twoPages() {
    const f = await render();
    f.shell.push(row({ title: 'old 1' }), row({ title: 'old 2' }), caused('tl-2', 'old 3'));
    f.shell.navigate();
    nextSeq = 0;
    f.shell.push(row({ title: 'new 1' }), row({ title: 'new 2' }), caused('tl-2', 'new 3'));
    await settle();
    return f;
  }

  it('selects one row when both pages have its number, and keeps it when the new page sends more', async () => {
    const { appHost, tab, shell, stop } = await render();
    shell.push(row({ title: 'old 1' }));
    await settle();
    options(appHost)[0].click();
    await settle();
    shell.navigate();
    nextSeq = 0;
    shell.push(row({ title: 'new 1' }));
    await settle();
    expect(options(appHost)).toHaveLength(2);
    expect(marked(appHost).map((o) => o.getAttribute('aria-posinset'))).toEqual(['2']);
    expect(tab.selected!.row.title).toBe('old 1');
    expect(new Set(options(appHost).map((o) => o.id)).size).toBe(2);
    expect(options(appHost).filter((o) => o.tabIndex === 0)).toHaveLength(1);
    await stop(true);
  });

  it('follows Caused by on each page to the row of that page', async () => {
    const { tab, stop } = await twoPages();
    for (const page of ['old', 'new']) {
      tab.select(tab.items.find((item) => item.row.title === `${page} 3`)!);
      expect(tab.causeRowPresent).toBe(true);
      tab.showCause();
      expect(tab.selected!.row.title).toBe(`${page} 2`);
    }
    await stop(true);
  });

  it('finds the row of the page another tab names, and none when that page is not listed', async () => {
    const { tab, stop } = await twoPages();
    expect(tab.showRow('tl-2')).toBe(true);
    expect(tab.selected!.row.title).toBe('new 2');
    expect(tab.showRow('tl-2', 1)).toBe(true);
    expect(tab.selected!.row.title).toBe('old 2');
    expect(tab.showRow('tl-2', 2)).toBe(false);
    await stop(true);
  });

  it('still finds a joined navigation of the page before', async () => {
    const { tab, shell, stop } = await render();
    shell.push(nav(3, '/a', false), nav(3, '/a', true), caused('tl-2', 'loaded'));
    shell.navigate();
    nextSeq = 0;
    shell.push(nav(3, '/b', false), nav(3, '/b', true));
    await settle();
    expect(tab.showRow('tl-2', 1)).toBe(true);
    expect(tab.selected!.title).toBe('Navigated to /a');
    expect(tab.showRow('tl-2')).toBe(true);
    expect(tab.selected!.title).toBe('Navigated to /b');
    await stop(true);
  });

  it('keeps a repeated warning of the page before when the new page repeats its number', async () => {
    const { tab, shell, stop } = await render();
    const warn = (title: string, extra: Partial<TimelineRow> = {}) => row({ layer: 'warnings', title, count: 1, ...extra });
    shell.push(warn('old'));
    shell.navigate();
    nextSeq = 0;
    shell.push(warn('new'));
    shell.push(warn('new', { id: 'tl-1', count: 2 }));
    await settle();
    expect(tab.items.map((item) => item.title)).toEqual(['old', 'new (2 times)']);
    await stop(true);
  });

  it('gives rows read before the navigation is reported the number of the new page, once', async () => {
    const { host, tab, shell, stop } = await render();
    host.getTimeline.mockResolvedValue(pageOf(1, []));
    await tab.catchUp();
    await tab.setRecording(true);
    shell.push(row({ title: 'old 1' }), row({ title: 'old 2' }));
    nextSeq = 0;
    const fresh = [row({ title: 'new 1' }), row({ title: 'new 2' }), caused('tl-1', 'new 3')];
    host.getTimeline.mockImplementation(async (since = 0) => pageOf(2, fresh.filter((r) => r.seq > since)));
    await tab.catchUp();
    tab.select(tab.items.at(-1)!);
    shell.navigate();
    await settle();
    await settle();
    expect(tab.items.map((item) => item.row.title)).toEqual(['old 1', 'old 2', 'new 1', 'new 2', 'new 3']);
    tab.showCause();
    expect(tab.selected!.row.title).toBe('new 1');
    expect(tab.showRow('tl-1', 1)).toBe(true);
    expect(tab.selected!.row.title).toBe('old 1');
    await stop(true);
  });

  it('gives rows read before the navigation is reported the number of the new page when nothing was recorded before', async () => {
    const { host, tab, shell, stop } = await render();
    host.getTimeline.mockResolvedValue(pageOf(1, []));
    await tab.catchUp();
    await tab.setRecording(true);
    const fresh = [row({ title: 'new 1' }), row({ title: 'new 2' })];
    host.getTimeline.mockImplementation(async (since = 0) => pageOf(2, fresh.filter((r) => r.seq > since)));
    await tab.catchUp();
    shell.navigate();
    await settle();
    await settle();
    expect(tab.items.map((item) => item.row.title)).toEqual(['new 1', 'new 2']);
    expect(tab.showRow('tl-1')).toBe(true);
    expect(tab.showRow('tl-1', 1)).toBe(false);
    await stop(true);
  });

  it('neither restores nor selects the component of a row from before the reload', async () => {
    const host = Object.assign(makeHost(), { setPropertyById: mock(async () => true) });
    const { appHost, tab, shell, stop } = await render({ host });
    const change = () => row({ title: 'counter.value', componentId: 'aui-3', detail: { change: 'watched', from: '1', to: '2' }, payload: { oldValue: 1, newValue: 2 } });
    shell.push(change());
    await settle();
    tab.select(tab.items[0]);
    await settle();
    const button = () => q(appHost, '.timeline-component-link')!;
    expect([tab.restoreTarget?.prop, button().getAttribute('aria-disabled')]).toEqual(['value', 'false']);
    shell.navigate();
    await settle();
    expect([tab.restoreTarget, button().getAttribute('aria-disabled')]).toEqual([null, 'true']);
    await tab.restoreOldValue();
    tab.goToComponent();
    nextSeq = 0;
    shell.push(change());
    tab.select(tab.items[1]);
    tab.goToComponent(tab.items[0]);
    expect(host.setPropertyById).not.toHaveBeenCalled();
    expect(shell.selectComponent).not.toHaveBeenCalled();
    tab.goToComponent();
    expect(shell.selectComponent.mock.calls).toEqual([['aui-3']]);
    expect(tab.restoreTarget?.prop).toBe('value');
    await stop(true);
  });

  it('highlights nothing for a row from before the reload, by pointer or focus', async () => {
    const { appHost, host, shell, stop } = await render();
    shell.push(row({ title: 'old' }));
    await settle();
    shell.navigate();
    nextSeq = 0;
    shell.push(row({ title: 'new' }));
    await settle();
    const at = (title: string) => options(appHost).find((option) => option.textContent!.includes(title))!;
    for (const type of ['mouseenter', 'mouseleave']) at('old').dispatchEvent(new MouseEvent(type));
    for (const type of ['focus', 'blur']) at('old').dispatchEvent(new FocusEvent(type));
    runFrame();
    expect(host.highlight).not.toHaveBeenCalled();
    at('new').dispatchEvent(new MouseEvent('mouseenter'));
    runFrame();
    expect(host.highlight.mock.calls).toEqual([['aui-3']]);
    await stop(true);
  });

  describe('of a frame that reloads alone', () => {
    async function inFrame(told: boolean) {
      const shell = makeShell();
      const host = Object.assign(makeHost(), { frameURL: 'http://localhost:4174/', documentsChecked: mock(async () => void (told && shell.navigate())) });
      const f = await render({ host, shell });
      host.getTimeline.mockResolvedValue(pageOf(1, []));
      await f.tab.catchUp();
      await f.tab.setRecording(true);
      shell.push(row({ title: 'old 1' }), row({ title: 'old 2' }));
      nextSeq = 0;
      const fresh = [row({ title: 'new 1' }), row({ title: 'new 2' }), caused('tl-1', 'new 3')];
      host.getTimeline.mockImplementation(async (since = 0) => pageOf(2, fresh.filter((r) => r.seq > since)));
      return { ...f, host, shell };
    }

    const onePage = (tab: TimelineTab) => {
      expect(tab.items.map((item) => item.row.title)).toEqual(['old 1', 'old 2', 'new 1', 'new 2', 'new 3']);
      expect(tab.showRow('tl-1', 1)).toBe(true);
      expect(tab.selected!.row.title).toBe('old 1');
      expect(tab.showRow('tl-1')).toBe(true);
      expect(tab.selected!.row.title).toBe('new 1');
    };

    it('counts one page when the panel tells it first, and goes on recording', async () => {
      const { host, tab, shell, stop } = await inFrame(true);
      host.configureTimeline.mockClear();
      shell.navigate();
      await settle();
      await settle();
      expect(host.configureTimeline.mock.calls[0][0].recording).toBe(true);
      expect(host.documentsChecked).not.toHaveBeenCalled();
      onePage(tab);
      await stop(true);
    });

    it('counts one page when a read finds it first, and has every tab told', async () => {
      const { host, tab, stop } = await inFrame(true);
      host.configureTimeline.mockClear();
      await tab.catchUp();
      await settle();
      expect(host.documentsChecked).toHaveBeenCalledTimes(1);
      expect(host.configureTimeline.mock.calls[0][0].recording).toBe(true);
      onePage(tab);
      await stop(true);
    });

    it('counts the page itself when the host cannot tell it', async () => {
      const { tab, stop } = await inFrame(false);
      await tab.catchUp();
      onePage(tab);
      await stop(true);
    });
  });

  it('does not ask the new page for the element of a row from before the reload', async () => {
    const host = Object.assign(makeHost(), { revealTimelineTarget: mock(async () => true) });
    const { tab, shell, stop } = await render({ host });
    shell.push(row({ detail: { target: 'button.save' } }));
    tab.select(tab.items[0]);
    shell.navigate();
    await tab.revealTarget();
    expect(host.revealTimelineTarget).not.toHaveBeenCalled();
    expect(tab.revealNoteText).toBe('This element is no longer on the page.');
    await stop(true);
  });

  it('saves the ids of the page script, and a loaded file of two pages selects one row', async () => {
    const saved = (rows: PanelTimelineRow[]) => new File([JSON.stringify({ format: 'aurelia-devtools-timeline', version: 1, savedAt: new Date(T0).toISOString(), page: { url: 'http://localhost/', aureliaVersion: 2 }, dropped: 0, rows })], 'two.json');
    const { appHost, tab, stop } = await twoPages();
    const rows = tab.items.map((item) => item.row);
    expect(rows.map((r) => r.id)).toEqual(['tl-1', 'tl-2', 'tl-3', 'tl-1', 'tl-2', 'tl-3']);
    await tab.loadFile(saved(rows));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(marked(appHost)).toHaveLength(1);
    tab.showCause();
    expect(tab.selected!.row.title).toBe('new 2');
    tab.select(tab.shownItems[2]);
    tab.showCause();
    expect(tab.selected!.row.title).toBe('old 2');
    await stop(true);
  });

  it('tells the pages of a loaded file apart when their rows do not overlap, and joined and repeated rows do not start a page', async () => {
    const at = (id: number, title: string, extra: Partial<TimelineRow> = {}) => row({ id: `tl-${id}`, seq: id, title, ...extra });
    const file = (rows: TimelineRow[]) => new File([JSON.stringify({ format: 'aurelia-devtools-timeline', version: 1, savedAt: '', page: { url: '', aureliaVersion: 2 }, dropped: 0, rows })], 'x.json');
    const { tab, stop } = await render();
    await tab.loadFile(file([at(8, 'old 8'), at(9, 'old 9'), at(1, 'new 1'), at(2, 'new 2', { cause: { rowId: 'tl-8', label: 'click' } })]));
    tab.select(tab.shownItems[3]);
    expect(tab.causeRowPresent).toBe(false);
    await tab.loadFile(file([at(3, 'Navigated to /a', { layer: 'navigation', seq: 6 }), at(4, 'four'), at(2, 'warn', { layer: 'warnings', seq: 7, count: 2 }), at(8, 'eight', { cause: { rowId: 'tl-3', label: 'Navigated to /a' } })]));
    tab.select(tab.shownItems[3]);
    expect(tab.causeRowPresent).toBe(true);
    await stop(true);
  });

  it('names the page of a navigation from before a reload for the Router', async () => {
    const showNavigation = mock((_target: unknown) => undefined);
    const { tab, shell, stop } = await render({ shell: makeShell({ showNavigation }) });
    shell.push(nav(4, '/a', true));
    shell.navigate();
    tab.select(tab.items[0]);
    tab.showInRouter();
    expect(showNavigation.mock.calls).toEqual([[{ id: 4, path: 'a', pagesAgo: 1 }]]);
    await stop(true);
  });
});

describe('timeline-tab rows of a store', () => {
  const action = (index: number, type: string, t: number, extra: Partial<StoreActionRecord> = {}): StoreActionRecord => ({ store: 'default', index, t, action: { type }, ...extra });
  const titles = (tab: TimelineTab) => tab.items.map((item) => item.title);
  const button = (root: Element, text: string) => [...root.querySelectorAll<HTMLElement>('.timeline-detail button')].find((b) => b.textContent!.trim() === text);
  const chip = (root: Element) => chips(root).find((c) => c.textContent!.trim().startsWith('Store'));

  async function recording(options: Parameters<typeof render>[0] = {}) {
    const f = await render({ shell: makeShell({ hasStore: true }), ...options });
    await f.tab.setRecording(true);
    await settle();
    return f;
  }

  it('Action of a click: the row stands after the click and names it as cause', async () => {
    const { appHost, tab, shell, stop } = await recording();
    const click = row({ t: T0, detail: { handler: 'add()', target: 'button.add' } });
    shell.push(click, row({ layer: 'event-bus', title: 'added', t: T0 + 2 }));
    shell.dispatched(action(1, 'addItem', T0 + 1, { action: { type: 'addItem', text: 'x' }, cause: { rowId: click.id, label: 'click button.add', event: 'click → add()', componentName: 'counter' } }));
    await settle();
    expect(titles(tab)).toEqual(['click → add()', 'addItem', 'added']);
    options(appHost)[1].click();
    await settle();
    expect([options(appHost)[1].querySelector('.timeline-tag')!.textContent, tab.payloadProperties.map((p) => [p.name, p.value])]).toEqual(['Store', [['text', 'x']]]);
    expect(q(appHost, '.cause-line')!.textContent!.trim()).toBe('Caused by click → counter.add()');
    tab.showCause();
    expect(tab.selected!.row.id).toBe(click.id);
    await stop(true);
  });

  it('Action of a timer, or of a click without a row: no cause', async () => {
    const { tab, shell, stop } = await recording();
    shell.dispatched(action(1, 'tick', T0), action(2, 'add', T0 + 1, { cause: { label: 'click button.add', event: 'click → add()' } }));
    expect(tab.items.map((item) => [item.title, item.row.cause])).toEqual([['tick', undefined], ['add', undefined]]);
    await stop(true);
  });

  it('Not recording: adds no row', async () => {
    const { tab, shell, stop } = await render({ shell: makeShell({ hasStore: true }) });
    shell.dispatched(action(1, 'tick', T0));
    expect(tab.items).toHaveLength(0);
    await stop(true);
  });

  it('counts an action to the recording it ran in, when it arrives after Stop or after Record', async () => {
    const { tab, shell, stop } = await render({ shell: makeShell({ hasStore: true }) });
    shell.pushRecording(true, undefined, 1000);
    shell.dispatchedAt(999, action(1, 'before', T0));
    shell.dispatchedAt(1000, action(2, 'in', T0 + 1));
    shell.pushRecording(false, undefined, 2000);
    shell.dispatchedAt(1999, action(3, 'late', T0 + 2));
    shell.dispatchedAt(2000, action(4, 'after', T0 + 3));
    expect(titles(tab)).toEqual(['in', 'late']);
    await stop(true);
  });

  it('takes the time a recording turned from the page, whose clock can lag behind the one of the panel', async () => {
    const lag = () => Date.now() - 60_000;
    const { tab, shell, stop } = await recording();
    shell.pushRecording(true, false, lag());
    shell.dispatchedAt(lag(), action(1, 'in', T0));
    await tab.setRecording(false);
    shell.pushRecording(false, false, lag());
    shell.dispatchedAt(lag(), action(2, 'after', T0 + 1));
    expect(titles(tab)).toEqual(['in']);
    await stop(true);
  });

  it('counts every action of a reloaded page, also one from before the recording went on there', async () => {
    const { tab, shell, stop } = await recording();
    const at = Date.now();
    shell.navigate();
    shell.pushRecording(true, false, at + 1000);
    shell.dispatchedAt(at + 999, action(1, 'start', T0));
    expect(titles(tab)).toEqual(['start']);
    await stop(true);
  });

  it('An app that starts again without a reload: its actions count from 1 again and are rows of the same page', async () => {
    const { tab, shell, stop } = await recording();
    shell.dispatched(action(1, 'add', T0));
    const click = row({ t: T0 + 10 });
    shell.push(click);
    shell.dispatched(action(1, 'add', T0 + 11, { cause: { rowId: click.id, label: 'click' } }));
    expect(titles(tab)).toEqual(['add', 'click', 'add']);
    expect(new Set(tab.items.map((item) => item.key)).size).toBe(3);
    expect([tab.showRow(storeRowId(action(1, 'add', T0 + 11))), tab.selected!.row.t]).toEqual([true, T0 + 11]);
    const text = saveTimelineFile(tab.items.map((item) => item.row), { url: 'http://localhost/', aureliaVersion: 2 }, 0, new Date(T0));
    await tab.loadFile(new File([text], 'store.json'));
    expect(tab.shownItems.map((item) => item.page)).toEqual([0, 0, 0]);
    tab.select(tab.shownItems[2]);
    expect(tab.causeRowPresent).toBe(true);
    await stop(true);
  });

  it('Focus: Show in Timeline and the arrow keys put it on a store row', async () => {
    const { appHost, tab, shell, stop } = await recording();
    document.body.appendChild(appHost);
    shell.dispatched(action(1, 'add', T0), action(2, 'tick', T0 + 1));
    await settle();
    const focused = async (at: number) => {
      const id = options(appHost)[at].id;
      for (let i = 0; i < 100 && document.activeElement?.id !== id; i++) await new Promise((resolve) => setTimeout(resolve));
      expect(document.activeElement?.id).toBe(id);
    };
    tab.showRow(storeRowId(action(2, 'tick', T0 + 1)));
    await focused(0);
    key(options(appHost)[0], 'ArrowDown');
    await focused(1);
    await stop(true);
  });

  it('Hidden value: shows [hidden] and does not find it', async () => {
    const { tab, shell, stop } = await recording();
    shell.dispatched(action(1, 'login', T0, { action: { type: 'login', token: 'abc' } }), action(2, '', T0 + 1, { action: { token: 'abc' } }));
    expect(tab.items[0].row.payload).toEqual({ token: '[hidden]' });
    tab.filter = 'abc';
    expect(tab.visibleItems).toHaveLength(0);
    localStorage.setItem(PREF_HIDE_KEYS, '');
    shell.dispatched(action(3, 'login', T0 + 2, { action: { type: 'login', token: 'abc' } }));
    expect(tab.items[2].row.payload).toEqual({ token: 'abc' });
    await stop(true);
  });

  it('Buffer: keeps the newest rows of every type and searches for no lost row', async () => {
    const { host, tab, shell, stop } = await recording();
    shell.push(row({ t: T0 }));
    host.getTimeline.mockClear();
    shell.dispatched(...Array.from({ length: 600 }, (_, i) => action(i * 2 + 1, 'tick', T0 + 1 + i)));
    shell.push(row({ t: T0 + 700 }));
    await settle();
    expect([tab.items.length, tab.items.at(-1)!.title, tab.dropped]).toEqual([500, 'click', 102]);
    expect(host.getTimeline).not.toHaveBeenCalled();
    await stop(true);
  });

  it('puts a row of the page that comes late before the later actions, and keeps the order of its own rows', async () => {
    const { tab, shell, stop } = await recording();
    shell.dispatched(action(1, 'a', T0 + 10), action(2, 'b', T0 + 30));
    shell.push(row({ layer: 'event-bus', title: 'm20', t: T0 + 20 }), row({ layer: 'event-bus', title: 'm15', t: T0 + 15 }));
    expect(titles(tab)).toEqual(['a', 'm20', 'm15', 'b']);
    await stop(true);
  });

  it('keeps the rows in view when an action arrives above them, and does not move for one below', async () => {
    const { appHost, tab, shell, stop } = await recording({ shell: makeShell({ hasStore: true, timelineBufferSize: 5000 }) });
    shell.push(...Array.from({ length: 1000 }, (_, i) => row({ t: T0 + i * 10 })));
    await settle();
    const list = q(appHost, '.timeline-list')!;
    let top = 0;
    Object.defineProperty(list, 'scrollTop', { get: () => top, set: (v: number) => (top = v), configurable: true });
    Object.defineProperty(list, 'clientHeight', { value: 400, configurable: true });
    list.scrollTop = 2000;
    list.dispatchEvent(new Event('scroll'));
    runFrame();
    await settle();
    shell.dispatched(action(1, 'above', T0 + 10_000));
    await settle();
    expect([top, tab.newCount]).toEqual([2020, 1]);
    shell.dispatched(action(2, 'below', T0 + 5));
    await settle();
    expect(top).toBe(2020);
    await stop(true);
  });

  it('Chip: stands last, only with a store or such rows, and has no number key', async () => {
    const without = await render();
    expect(chip(without.appHost)).toBeUndefined();
    await without.stop(true);
    nextSeq = 0;
    const { appHost, tab, shell, stop } = await recording();
    shell.push(row());
    shell.dispatched(action(1, 'tick', T0));
    await settle();
    expect(chips(appHost).at(-1)!.textContent!.trim()).toBe('Store 1');
    expect(chip(appHost)!.title).toBe('Show or hide store actions');
    key(options(appHost)[0], '6');
    await settle();
    expect([tab.layerOn.store, tab.layerOn.plugins]).toEqual([true, true]);
    await stop(true);
  });

  it('Chip: says that none are recorded while the Store is paused', async () => {
    const { appHost, stop } = await render({ shell: makeShell({ hasStore: true, storeTab: { paused: true } }) });
    expect(chip(appHost)!.title).toBe('Show or hide store actions. None are recorded while the Store is paused');
    await stop(true);
  });

  it('Chip off: hides the rows, records none, stays off after the answer of the hook and is never sent', async () => {
    const { appHost, host, tab, shell, stop } = await recording();
    shell.dispatched(action(1, 'tick', T0));
    await settle();
    chip(appHost)!.click();
    await settle();
    await tab.catchUp();
    shell.dispatched(action(2, 'tick', T0 + 1));
    await settle();
    expect([tab.layerOn.store, options(appHost).length, tab.items.length]).toEqual([false, 0, 1]);
    expect(host.configureTimeline.mock.calls.flatMap(([cfg]) => cfg.layers ?? [])).not.toContain('store' as TimelineLayer);
    expect(JSON.parse(localStorage.getItem(PREF_TIMELINE_LAYERS_OFF)!)).toEqual(['store']);
    chip(appHost)!.click();
    await settle();
    expect(options(appHost)).toHaveLength(1);
    await stop(true);
  });

  it('Exclude: offers a rule for the action and records it no more', async () => {
    const addExcludeRule = mock((rule: unknown) => (shell as any).excludeRules.push(rule));
    const shell = makeShell({ hasStore: true, excludeRules: [], addExcludeRule });
    const { tab, stop } = await recording({ shell });
    shell.dispatched(action(1, 'tick', T0));
    tab.select(tab.items[0]);
    expect(tab.excludeEventTitle).toBe('Stop recording tick (Store)');
    tab.excludeEvent();
    shell.dispatched(action(2, 'tick', T0 + 1), action(3, 'tock', T0 + 2));
    expect(addExcludeRule.mock.calls).toEqual([[{ on: 'event', layer: 'store', title: 'tick' }]]);
    expect(titles(tab)).toEqual(['tick', 'tock']);
    expect(tab.excludeChips.map(({ name, kind }) => [name, kind])).toEqual([['tick', 'Store']]);
    await stop(true);
  });

  it('Show in Store names the store and the action, not for a page before or a loaded file', async () => {
    const showStoreAction = mock((_store: string, _index: number, _t: number) => undefined);
    const { appHost, tab, shell, stop } = await recording({ shell: makeShell({ showStoreAction }) });
    shell.dispatched(action(4, 'addLine', T0, { store: 'cart' }));
    await settle();
    options(appHost)[0].click();
    await settle();
    expect(tab.eventFacts.map((fact) => [fact.term, fact.value])).toEqual([['Store', 'cart']]);
    button(appHost, 'Show in Store')!.click();
    expect(showStoreAction.mock.calls).toEqual([['cart', 4, T0]]);
    shell.navigate();
    await settle();
    expect(button(appHost, 'Show in Store')).toBeUndefined();
    await stop(true);
  });

  it('Saved file: a loaded row keeps its cause, and the pages stay apart', async () => {
    const { appHost, tab, shell, stop } = await recording();
    const page = () => {
      nextSeq = 0;
      const click = row({ t: T0, title: 'click' });
      shell.push(click);
      shell.dispatched(action(1, 'add', T0 + 1, { cause: { rowId: click.id, label: 'click' } }), action(2, 'tick', T0 + 2));
    };
    page();
    shell.navigate();
    page();
    await settle();
    const text = saveTimelineFile(tab.items.map((item) => item.row), { url: 'http://localhost/', aureliaVersion: 2 }, 0, new Date(T0));
    await tab.loadFile(new File([text], 'store.json'));
    await settle();
    expect(tab.shownItems.map((item) => [item.page, item.title])).toEqual([[0, 'click'], [0, 'add'], [0, 'tick'], [1, 'click'], [1, 'add'], [1, 'tick']]);
    options(appHost)[1].click();
    await settle();
    expect(button(appHost, 'Show in Store')).toBeUndefined();
    tab.showCause();
    expect(tab.selectedId).toBe('1-tl-1');
    await stop(true);
  });

  describe('after a reload', () => {
    const snapshot = (store: string, actions: StoreActionRecord[], extra: Partial<StoreSnapshot> = {}) =>
      ({ status: 'ok', stores: [{ name: 'default', source: 'state' }, { name: 'cart', source: 'state' }], store, state: {}, actions, currentIndex: 0, timeTravel: true, ...extra }) as StoreSnapshot;
    const withStores = (read: (name?: string) => unknown) => Object.assign(makeHost(), {
        configureTimeline: mock(async (cfg: Partial<TimelineConfig>) => config({ recording: true, ...cfg })),
        getTimeline: mock(async () => ({ rows: [], dropped: 0, config: config({ recording: true }) })),
        getStoreSnapshot: mock(async (name?: string) => read(name)),
      });

    it('reads the first actions of every store once, without the entries of the extension', async () => {
      const host = withStores((name) =>
        name === 'cart' ? snapshot('cart', [action(1, 'addLine', T0 + 3, { store: 'cart' })]) : snapshot('default', [action(0, '@init', T0), action(1, '@attached', T0 + 1), action(2, 'start', T0 + 2)]));
      const { tab, shell, stop } = await recording({ host });
      shell.navigate();
      shell.dispatched(action(2, 'start', T0 + 2));
      await settle();
      await settle();
      expect(titles(tab)).toEqual(['start', 'addLine']);
      await stop(true);
    });

    it('waits for the store, and Clear or Stop ends the wait', async () => {
      jest.useFakeTimers();
      let ready = false;
      const host = withStores((name) => (ready && name !== 'cart' ? snapshot('default', [action(1, 'start', T0)]) : ready ? { error: 'x' } : { status: 'none', stores: [], state: null, actions: [], currentIndex: 0, timeTravel: false }));
      const { tab, shell, stop } = await recording({ host });
      shell.navigate();
      await settle();
      ready = true;
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await settle();
      await settle();
      expect(titles(tab)).toEqual(['start']);
      ready = false;
      shell.navigate();
      await settle();
      await tab.clear();
      ready = true;
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await settle();
      expect(titles(tab)).toEqual([]);
      await stop(true);
    });

    it('reads no store while the Timeline does not record or the page has none', async () => {
      const host = Object.assign(withStores(() => snapshot('default', [])), { getTimeline: mock(async () => ({ rows: [], dropped: 0, config: config() })) });
      const idle = await render({ host, shell: makeShell({ hasStore: true }) });
      idle.shell.navigate();
      await settle();
      await idle.stop(true);
      const none = await recording({ host, shell: makeShell({ hasStore: false }) });
      none.shell.navigate();
      await settle();
      expect(host.getStoreSnapshot).not.toHaveBeenCalled();
      await none.stop(true);
    });
  });
});
