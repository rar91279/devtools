import type { ShownSite } from '@/shared/stack';
import { describe, it, expect, mock, jest, afterEach, beforeEach } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { LEAK_PROFILING_TITLE } from '@/shared/leak-text';
import { MemoryTab, summaryText, EMPTY_TEXT, GC_TITLE, MEASURING, NOT_ISOLATED, MEASURE_POLL_MS, CAPPED_NOTE, RECORDING_RELOADED, CREATIONS_POLL_MS, creationTotalsText } from '@/panel/tabs/memory-tab';
import { CreationFlame } from '@/panel/tabs/creation-flame';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import type { CreationRecording, MemoryCounts } from '@/shared/types';
import { controlNames, defineElement, useButtonKeys } from './helpers';

useButtonKeys();

const TabElement = await defineElement('memory-tab', MemoryTab, 'src/panel/tabs/memory-tab.html');
const FlameElement = await defineElement('creation-flame', CreationFlame, 'src/panel/tabs/creation-flame.html');

const counts = (extra: Partial<MemoryCounts> = {}): MemoryCounts => ({
  takenAt: 0,
  components: 32,
  views: 41,
  bindings: 212,
  messageSubscribers: 9,
  signalSubscribers: 2,
  domNodes: 1604,
  listeners: 11,
  pageMemory: { state: 'not-isolated' },
  ...extra,
});

function makeHost(results: Array<MemoryCounts | { error: string }>, commandLine = true) {
  const queue = [...results];
  return {
    getMemoryCounts: mock(async (_measure: boolean) => queue.shift() ?? counts()),
    collectGarbage: mock(async () => true),
    hasCommandLineApi: mock(async () => commandLine),
    startCreations: mock(async () => ({ error: 'unused' }) as CreationRecording | { error: string }),
    stopCreations: mock(async () => ({ error: 'unused' }) as CreationRecording | { error: string }),
    getCreations: mock(async () => ({ error: 'not recording' }) as CreationRecording | { error: string }),
  };
}

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

const live: { appHost: HTMLElement; stop: (dispose?: boolean) => Promise<void> | void }[] = [];
afterEach(async () => {
  for (const fixture of live.splice(0)) if (fixture.appHost.isConnected) await fixture.stop(true);
});

async function render(host: ReturnType<typeof makeHost>, setRecording = mock()) {
  const announcer = new Announcer();
  const fixture = createFixture('<memory-tab component.ref="tab"></memory-tab>', class { tab!: MemoryTab; }, [
    TabElement,
    FlameElement,
    Registration.instance(IPlatform, PLATFORM),
    Registration.instance(SidebarDebugHost, host),
    Registration.instance(IAnnouncer, announcer),
  ]);
  live.push(fixture);
  await fixture.startPromise;
  fixture.component.tab.activate({ searchComponents: mock(), setRecording });
  await settle();
  const el = fixture.appHost;
  const text = (selector: string) => el.querySelector(selector)?.textContent?.trim() ?? null;
  const headers = () => [...el.querySelectorAll('thead th')].map((th) => th.textContent!.trim());
  const row = (label: string) => {
    const tr = [...el.querySelectorAll('tbody tr')].find((r) => r.querySelector('th')!.textContent!.trim() === label);
    return tr ? [...tr.querySelectorAll('td')].map((td) => td.textContent!.trim()) : null;
  };
  const olderHeaders = () => [...el.querySelectorAll('thead th.memory-older')].map((th) => th.textContent!.trim());
  const take = async () => {
    await fixture.component.tab.takeSnapshot();
    await settle();
  };
  return Object.assign(fixture, { host, announcer, tab: fixture.component.tab, el, text, headers, row, olderHeaders, take });
}

describe('MemoryTab', () => {
  afterEach(() => jest.useRealTimers());

  it('starts with the toolbar and the empty text', async () => {
    const t = await render(makeHost([]));
    expect(controlNames(t.el, '.memory-toolbar')).toEqual(['Check for leaks', 'Record creations', 'Clear', 'Take snapshot', 'More actions']);
    const clearButton = t.el.querySelector<HTMLButtonElement>('.memory-toolbar .memory-clear')!;
    expect([clearButton.disabled, clearButton.title]).toEqual([true, 'Nothing to clear (Ctrl+L)']);
    expect(['.memory-record-btn', '.memory-clear'].map((sel) => t.el.querySelector(sel)!.getAttribute('aria-keyshortcuts'))).toEqual(['Control+E', 'Control+L']);
    t.el.querySelector<HTMLButtonElement>('.memory-toolbar [aria-label="More actions"]')!.click();
    await settle();
    const items = [...t.el.querySelectorAll<HTMLButtonElement>('.memory-toolbar [role="menuitem"]')];
    expect(items.map((item) => [item.textContent!.trim(), item.title])).toEqual([['Collect garbage', GC_TITLE]]);
    items[0].click();
    await settle();
    expect(t.host.collectGarbage).toHaveBeenCalledTimes(1);
    expect(t.text('.memory-empty')).toBe(EMPTY_TEXT);
    expect(EMPTY_TEXT).toBe('Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed. To find what leaks, use Check for leaks.');
    expect(t.el.querySelector('table')).toBeNull();
  });

  it('leaves Collect garbage out without the Command Line API', async () => {
    const t = await render(makeHost([], false));
    expect(controlNames(t.el, '.memory-toolbar')).toEqual(['Check for leaks', 'Record creations', 'Clear', 'Take snapshot']);
  });

  it('shows +1 on Components on the page after one more user-card', async () => {
    const t = await render(makeHost([counts(), counts({ components: 33, bindings: 209, domNodes: 1618 })]));
    await t.take();
    expect(t.announcer.message).toBe('Snapshot 1 taken');
    await t.take();
    expect(t.headers()).toEqual(['Measure', 'Snapshot 1', 'Snapshot 2', 'Change']);
    expect(t.text('caption')).toBe('Memory counts');
    expect(t.el.querySelector('th column-menu')).toBeNull();
    expect(t.el.querySelector('caption column-menu')).not.toBeNull();
    expect(t.row('Components')).toEqual(['32', '33', '+1']);
    expect(t.row('Bindings')).toEqual(['212', '209', '−3']);
    expect(t.row('Views')).toEqual(['41', '41', '–']);
    expect(t.row('DOM nodes')).toEqual(['1,604', '1,618', '+14']);
    expect(t.announcer.message).toBe('Snapshot 2 taken');
    expect(t.host.getMemoryCounts.mock.calls[0]).toEqual([true]);
    expect(t.text('.memory-summary')).toBe('Since snapshot 1: +1 component, −3 bindings, +14 DOM nodes.');
    const muted = [...t.el.querySelectorAll('tbody tr')].filter((tr) => tr.classList.contains('memory-unchanged')).map((tr) => tr.querySelector('th')!.textContent!.trim());
    expect(muted).toEqual(['Views', 'Message subscribers', 'Signal subscribers', 'Window and document listeners']);
  });

  it('says what is on the page after the first snapshot and what changed by name after the next', async () => {
    const first = counts({ components: 6, bindings: 40, componentNames: { counter: 2, app: 1, 'user-card': 3 } });
    const t = await render(makeHost([first, counts({ components: 7, bindings: 52, componentNames: { counter: 2, app: 1, 'user-card': 4 } })]));
    await t.take();
    expect(t.text('.memory-summary')).toBe('On the page: 6 components, 40 bindings. Most used: user-card (3 instances), counter (2 instances), app.');
    await t.take();
    expect(t.text('.memory-summary')).toBe('Since snapshot 1: +1 component (user-card +1), +12 bindings.');
    expect([...t.el.querySelectorAll('.memory-summary button')].map((b) => b.textContent)).toEqual(['user-card']);
  });

  it('links the summary names to the Components search', async () => {
    const t = await render(makeHost([counts({ components: 6, componentNames: { counter: 2, 'user-card': 3 } })]));
    const shell = { searchComponents: mock((_text: string) => {}) };
    t.tab.activate(shell);
    await t.take();
    const links = [...t.el.querySelectorAll<HTMLButtonElement>('.memory-summary button')];
    expect(links.map((b) => [b.textContent, b.getAttribute('title')])).toEqual([
      ['user-card', 'Search user-card in Components'],
      ['counter', 'Search counter in Components'],
    ]);
    links[0].click();
    expect(shell.searchComponents.mock.calls).toEqual([['user-card']]);
  });

  it('says nothing changed and lists at most five changed names, largest change first', () => {
    const snap = (n: number, extra: Partial<MemoryCounts>) => ({ n, counts: counts(extra) });
    expect(summaryText([snap(1, {}), snap(2, {})])).toBe('Nothing changed since snapshot 1.');
    const names = (add: number) => Object.fromEntries(['a', 'b', 'c', 'd', 'e', 'f'].map((name, i) => [name, 1 + (add ? i + 1 : 0)]));
    expect(summaryText([snap(3, { componentNames: names(0) }), snap(4, { components: 53, componentNames: names(1), listeners: 10 })])).toBe(
      'Since snapshot 3: +21 components (f +6, e +5, d +4, c +3, b +2), −1 window and document listener.',
    );
    expect(summaryText([])).toBe('');
    expect(summaryText([{ n: 1, counts: null }])).toBe('');
  });

  it('keeps at most 10 snapshot columns and marks all but the last two as older for the narrow layout', async () => {
    const t = await render(makeHost([]));
    for (let i = 0; i < 12; i++) await t.take();
    expect(t.headers()).toEqual(['Measure', ...Array.from({ length: 10 }, (_, i) => `Snapshot ${i + 3}`), 'Change']);
    expect(t.olderHeaders()).toEqual(Array.from({ length: 8 }, (_, i) => `Snapshot ${i + 3}`));
  });

  it('shows only the last two snapshots as not older with three snapshots', async () => {
    const t = await render(makeHost([]));
    for (let i = 0; i < 3; i++) await t.take();
    expect(t.olderHeaders()).toEqual(['Snapshot 1']);
  });

  it('leaves out the Page memory row and any text about it on a page that is not cross-origin isolated', async () => {
    const t = await render(makeHost([counts()]));
    await t.take();
    expect([...t.el.querySelectorAll('tbody th')].map((th) => th.textContent!.trim())).toEqual(['Components', 'Views', 'Bindings', 'Message subscribers', 'Signal subscribers', 'DOM nodes', 'Window and document listeners']);
    expect(t.el.querySelector('.memory-not-isolated')).toBeNull();
    expect(t.el.textContent).not.toContain('cross-origin isolated');
  });

  it('titles the not-isolated cell of the Page memory row in a mixed session', async () => {
    const t = await render(makeHost([counts(), counts({ pageMemory: { state: 'measured', bytes: 41_200_000 } })]));
    await t.take();
    await t.take();
    const cells = [...t.el.querySelectorAll('tbody tr')].find((tr) => tr.querySelector('th')!.textContent!.trim() === 'Page memory')!.querySelectorAll('td');
    expect(cells[0].getAttribute('title')).toBe(NOT_ISOLATED);
    expect(cells[1].hasAttribute('title')).toBe(false);
  });

  it('shows measured page memory on an isolated page, polling while Chrome measures', async () => {
    jest.useFakeTimers();
    const host = makeHost([counts({ pageMemory: { state: 'measuring' } }), counts({ pageMemory: { state: 'measured', bytes: 41_200_000 } })]);
    const t = await render(host);
    await t.take();
    expect(t.row('Page memory')).toEqual([MEASURING, '–']);
    expect(t.el.querySelector('.memory-not-isolated')).toBeNull();
    jest.advanceTimersByTime(MEASURE_POLL_MS);
    await settle();
    expect(host.collectGarbage).toHaveBeenCalledTimes(1);
    expect(host.getMemoryCounts.mock.calls[1]).toEqual([false]);
    expect(t.row('Page memory')).toEqual(['41.2 MB (measured by Chrome)', '–']);
    expect(t.row('Components')).toEqual(['32', '–']);
    jest.advanceTimersByTime(MEASURE_POLL_MS * 3);
    await settle();
    expect(host.getMemoryCounts).toHaveBeenCalledTimes(2);
  });

  it('gives the measured page memory to every snapshot still measuring and then stops polling', async () => {
    jest.useFakeTimers();
    const measuring = counts({ pageMemory: { state: 'measuring' } });
    const host = makeHost([measuring, measuring, counts({ pageMemory: { state: 'measured', bytes: 41_200_000 } })]);
    const t = await render(host);
    await t.take();
    await t.take();
    expect(t.row('Page memory')).toEqual([MEASURING, MEASURING, '–']);
    jest.advanceTimersByTime(MEASURE_POLL_MS);
    await settle();
    expect(t.row('Page memory')).toEqual(['41.2 MB (measured by Chrome)', '41.2 MB (measured by Chrome)', '–']);
    jest.advanceTimersByTime(MEASURE_POLL_MS * 3);
    await settle();
    expect(host.getMemoryCounts).toHaveBeenCalledTimes(3);
  });

  it('disables Clear while a snapshot is being taken', async () => {
    let answer!: (value: MemoryCounts) => void;
    const host = makeHost([counts()]);
    const t = await render(host);
    await t.take();
    host.getMemoryCounts.mockImplementationOnce(() => new Promise<MemoryCounts>((r) => (answer = r)));
    const taking = t.tab.takeSnapshot();
    await settle();
    const clearButton = t.el.querySelector<HTMLButtonElement>('.memory-clear')!;
    expect([clearButton.disabled, clearButton.title]).toEqual([true, 'Clear snapshots and creations (Ctrl+L)']);
    answer(counts());
    await taking;
    await settle();
    expect(clearButton.disabled).toBe(false);
  });

  it('shows – in component rows the hook could not count, with no version line', async () => {
    const v1 = counts({ components: null, views: null, bindings: null, messageSubscribers: null, signalSubscribers: null });
    const t = await render(makeHost([v1, v1]));
    await t.take();
    await t.take();
    expect(t.row('Components')).toEqual(['–', '–', '–']);
    expect(t.row('DOM nodes')).toEqual(['1,604', '1,604', '–']);
    expect(t.el.textContent).not.toContain('Aurelia 2');
  });

  it('shows a hook error with Retry', async () => {
    const t = await render(makeHost([{ error: 'boom' }, counts()]));
    await t.take();
    expect(t.text('.notice-title')).toBe('Could not count: boom');
    expect(t.el.querySelector('table')).toBeNull();
    t.el.querySelector<HTMLButtonElement>('.notice button')!.click();
    await settle();
    expect(t.headers()).toEqual(['Measure', 'Snapshot 1', 'Change']);
    expect(t.el.querySelector('.notice')).toBeNull();
  });

  it('collects garbage and clears snapshots with announcements', async () => {
    const t = await render(makeHost([]));
    await t.tab.collectGarbage();
    expect(t.announcer.message).toBe('Garbage collected');
    await t.take();
    t.tab.clear();
    await settle();
    expect(t.announcer.message).toBe('Snapshots cleared');
    expect(t.text('.memory-empty')).toBe(EMPTY_TEXT);
    await t.take();
    expect(t.headers()).toEqual(['Measure', 'Snapshot 1', 'Change']);
  });
});

describe('MemoryTab creations', () => {
  afterEach(() => jest.useRealTimers());

  const recording = (extra: Partial<CreationRecording> = {}): CreationRecording => ({
    on: true,
    rate: 1,
    totals: { component: 3, view: 5, binding: 312, subscription: 40 },
    sampled: 36,
    stacks: [],
    capped: false,
    unavailable: [],
    ...extra,
  });
  const STACK = { kind: 'binding' as const, count: 31, stack: '    at render (http://localhost/src/app.ts:20:5)' };

  function creationsHost(first = recording(), last = recording({ on: false, stacks: [STACK] }), origins = new Map<string, ShownSite>()) {
    return Object.assign(makeHost([]), {
      originsOf: mock(async (_sites: unknown[]) => origins),
      startCreations: mock(async () => first as CreationRecording | { error: string }),
      stopCreations: mock(async () => last as CreationRecording | { error: string }),
      getCreations: mock(async () => recording({ on: false, totals: { component: 0, view: 0, binding: 0, subscription: 0 } }) as CreationRecording | { error: string }),
    });
  }
  const recordButton = (el: Element) => el.querySelector<HTMLButtonElement>('.memory-record-btn')!;

  it('clears snapshots and creations with Ctrl+L and records with Ctrl+E while the tab is shown', async () => {
    document.body.replaceChildren();
    const host = creationsHost();
    const t = await render(host);
    document.body.appendChild(t.el);
    const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true }));
    await t.take();
    await t.take();
    press('e');
    await settle();
    expect(host.startCreations).toHaveBeenCalledTimes(1);
    press('e');
    await settle();
    expect(t.el.querySelector('creation-flame')).not.toBeNull();
    press('l');
    await settle();
    expect([t.el.querySelector('table'), t.el.querySelector('creation-flame')]).toEqual([null, null]);
    expect(t.announcer.message).toBe('Snapshots and creations cleared');
    t.el.hidden = true;
    press('e');
    await settle();
    expect(host.startCreations).toHaveBeenCalledTimes(1);
    await t.stop(true);
  });

  it('keeps the shortcuts it runs away from the DevTools keyboard forwarder on document', async () => {
    document.body.replaceChildren();
    const host = creationsHost();
    const t = await render(host);
    document.body.appendChild(t.el);
    const forwarded: string[] = [];
    const forwarder = (event: KeyboardEvent) => forwarded.push(event.key);
    document.addEventListener('keydown', forwarder);
    try {
      for (const key of ['e', 'g']) document.body.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true }));
      await settle();
      expect(host.startCreations).toHaveBeenCalledTimes(1);
      expect(forwarded).toEqual(['g']);
    } finally {
      document.removeEventListener('keydown', forwarder);
      await t.stop(true);
    }
  });

  it('names no stack count when every creation kept its stack', () => {
    expect(creationTotalsText(recording({ sampled: 360 }))).toBe('3 components, 5 views, 312 bindings and 40 subscriptions created.');
  });

  const section = (el: Element) => el.querySelector('section.section.memory-creations[role="region"][aria-label="Where objects are created"]');

  it('says in the title of Record creations what it does and shows the section only from the recording on', async () => {
    const t = await render(creationsHost());
    expect(section(t.el)).toBeNull();
    expect(recordButton(t.el).title).toBe('Record where components, views, bindings and subscriptions are created. Slows the page until Stop. (Ctrl+E)');
    expect(recordButton(t.el).getAttribute('aria-pressed')).toBe('false');
    await t.tab.toggleCreations();
    await settle();
    expect(recordButton(t.el).title).toBe('Stop recording creations (Ctrl+E)');
    expect(section(t.el)!.querySelector('.section-header')!.getAttribute('aria-expanded')).toBe('true');
    expect(section(t.el)!.querySelector('.section-header .section-title')!.textContent!.trim()).toBe('Where objects are created');
    expect(section(t.el)!.querySelector('p')).toBeNull();
    expect(t.el.querySelector('h2')).toBeNull();
    await t.tab.toggleCreations();
    await settle();
    expect(section(t.el)!.querySelector('creation-flame')).not.toBeNull();
    t.tab.clear();
    await settle();
    expect(section(t.el)).toBeNull();
    expect(t.announcer.message).toBe('Creations cleared');
  });

  it('keeps the section while Stop reads the recording, and Clear leaves it alone', async () => {
    let answer!: (value: CreationRecording) => void;
    const host = creationsHost();
    host.stopCreations.mockImplementationOnce(() => new Promise<CreationRecording>((r) => (answer = r)));
    const t = await render(host);
    await t.tab.toggleCreations();
    const stopping = t.tab.toggleCreations();
    await settle();
    expect(section(t.el)).not.toBeNull();
    expect(t.tab.canClear).toBe(false);
    answer(recording({ on: false, stacks: [STACK] }));
    await stopping;
    await settle();
    expect(t.tab.canClear).toBe(true);
  });

  it('opens the collapsed creations section on Record creations', async () => {
    const t = await render(creationsHost());
    await t.tab.toggleCreations();
    await t.tab.toggleCreations();
    await settle();
    const header = t.el.querySelector<HTMLButtonElement>('.memory-creations .section-header')!;
    header.click();
    await settle();
    expect(header.getAttribute('aria-expanded')).toBe('false');
    const body = t.el.querySelector<HTMLElement>('.memory-creations .section-body')!;
    expect(body.style.display).toBe('none');
    recordButton(t.el).click();
    await settle();
    expect(header.getAttribute('aria-expanded')).toBe('true');
    expect(body.style.display).toBe('');
    await t.tab.toggleCreations();
  });

  it('records, shows live totals and draws the graph after Stop', async () => {
    const host = creationsHost();
    const t = await render(host);
    expect(t.tab.statusItems).toEqual([]);
    recordButton(t.el).click();
    await settle();
    expect(recordButton(t.el).getAttribute('aria-pressed')).toBe('true');
    expect(recordButton(t.el).textContent!.trim()).toBe('Stop');
    expect(t.el.querySelector('.memory-creations-totals')).toBeNull();
    expect(t.tab.statusItems).toEqual(['Recording… 3 components, 5 views, 312 bindings and 40 subscriptions created, 36 with stacks.']);
    expect(t.el.querySelector('creation-flame')).toBeNull();
    recordButton(t.el).click();
    await settle();
    expect(host.stopCreations).toHaveBeenCalledTimes(1);
    expect(recordButton(t.el).getAttribute('aria-pressed')).toBe('false');
    expect(recordButton(t.el).textContent!.trim()).toBe('Record creations');
    expect(t.tab.statusItems).toEqual(['3 components, 5 views, 312 bindings and 40 subscriptions created, 36 with stacks.']);
    expect(t.el.querySelectorAll('creation-flame [role="treeitem"]').length).toBe(1);
    expect(t.announcer.message).toBe('Recording stopped');
  });

  it('maps the sampled sites after Stop, so a bundle frame from Aurelia counts as framework', async () => {
    const bundled = { kind: 'binding' as const, count: 4, stack: '    at bind (http://localhost/assets/index.js:1:100)' };
    const host = creationsHost(recording(), recording({ on: false, stacks: [bundled] }), new Map([['http://localhost/assets/index.js:1:100', { url: 'http://localhost/node_modules/@aurelia/runtime/dist/esm/index.mjs', file: 'index.mjs', line: 5 }]]));
    const t = await render(host);
    await t.tab.toggleCreations();
    await t.tab.toggleCreations();
    await settle();
    expect(host.originsOf.mock.calls[0][0]).toEqual([{ url: 'http://localhost/assets/index.js', line: 1, column: 100 }]);
    expect([...t.el.querySelectorAll<HTMLElement>('creation-flame [role="treeitem"]')].map((c) => c.dataset.name)).toEqual(['Framework (binding)']);
  });

  it('says when sampling hit the limit', async () => {
    const t = await render(creationsHost(recording(), recording({ on: false, capped: true, stacks: [STACK] })));
    await t.tab.toggleCreations();
    await t.tab.toggleCreations();
    await settle();
    expect(t.text('.memory-creations-capped')).toBe(CAPPED_NOTE);
  });

  it('drops the first-run text once creations are recorded, and shows it again after Clear', async () => {
    const t = await render(creationsHost());
    expect(t.text('.memory-empty')).toBe(EMPTY_TEXT);
    await t.tab.toggleCreations();
    await t.tab.toggleCreations();
    await settle();
    expect(t.text('.memory-empty')).toBeNull();
    t.tab.clear();
    await settle();
    expect(t.text('.memory-empty')).toBe(EMPTY_TEXT);
  });

  it('hides the toolbar while Check for leaks is open and brings it back on close', async () => {
    const t = await render(creationsHost());
    t.tab.openLeakCheck();
    await settle();
    expect(t.el.querySelector('.memory-toolbar')).toBeNull();
    t.tab.closeLeakCheck();
    await settle();
    expect(controlNames(t.el, '.memory-toolbar')).toEqual(['Check for leaks', 'Record creations', 'Clear', 'Take snapshot', 'More actions']);
  });

  it('disables Check for leaks while the Profiler records, and only then', async () => {
    const t = await render(makeHost([]));
    const leakButton = t.el.querySelector<HTMLButtonElement>('.memory-leak-btn')!;
    const shell = (recording: boolean) => ({ searchComponents: mock(), tabs: [{ id: 'timeline', recording: true }, { id: 'profiler', recording }] });
    t.tab.activate(shell(true));
    await settle();
    expect([leakButton.getAttribute('aria-disabled'), leakButton.title]).toEqual(['true', LEAK_PROFILING_TITLE]);
    leakButton.click();
    expect(t.tab.leakOpen).toBe(false);
    t.tab.activate(shell(false));
    await settle();
    expect([leakButton.getAttribute('aria-disabled'), leakButton.title]).toEqual([null, '']);
    leakButton.click();
    expect(t.tab.leakOpen).toBe(true);
  });

  it('disables Check for leaks while a recording runs, says why, and keeps it in the tab order', async () => {
    const t = await render(creationsHost());
    const leakButton = t.el.querySelector<HTMLButtonElement>('.memory-leak-btn')!;
    await t.tab.toggleCreations();
    await settle();
    expect([leakButton.disabled, leakButton.getAttribute('aria-disabled'), leakButton.title]).toEqual([false, 'true', 'Stop recording creations first']);
    leakButton.click();
    await settle();
    expect([t.tab.leakOpen, t.tab.recordingCreations]).toEqual([false, true]);
    await t.tab.toggleCreations();
    await settle();
    expect([leakButton.hasAttribute('aria-disabled'), leakButton.hasAttribute('title')]).toEqual([false, false]);
    leakButton.click();
    await settle();
    expect(t.tab.leakOpen).toBe(true);
  });

  it('marks its tab while creations are recorded: from Record to Stop, over a reload and when it goes', async () => {
    jest.useFakeTimers();
    const setRecording = mock();
    const host = Object.assign(makeHost([]), { originsOf: mock(async () => new Map()) });
    const on = { on: true, rate: 1, totals: { component: 0, view: 0, binding: 0, subscription: 0 }, sampled: 0, stacks: [], capped: false, unavailable: [] } as CreationRecording;
    host.startCreations.mockImplementation(async () => on);
    host.getCreations.mockImplementation(async () => ({ on: false }) as CreationRecording);
    host.stopCreations.mockImplementation(async () => ({ ...on, on: false }));
    const t = await render(host, setRecording);
    const toggle = async () => {
      t.tab.toggleCreations();
      await settle();
    };
    await toggle();
    await toggle();
    await toggle();
    jest.advanceTimersByTime(CREATIONS_POLL_MS);
    await settle();
    expect(setRecording.mock.calls).toEqual([['memory', true], ['memory', false], ['memory', true], ['memory', false]]);
    await toggle();
    await t.stop(true);
    expect(setRecording).toHaveBeenLastCalledWith('memory', false);
    setRecording.mockClear();
    await toggle();
    expect(setRecording).not.toHaveBeenCalled();
    jest.useRealTimers();
  });

  it('stops and says so when the page reloaded during the recording', async () => {
    jest.useFakeTimers();
    const host = creationsHost();
    const t = await render(host);
    await t.tab.toggleCreations();
    jest.advanceTimersByTime(CREATIONS_POLL_MS);
    await settle();
    expect(host.getCreations).toHaveBeenCalled();
    expect(t.text('.memory-creations-message')).toBe(RECORDING_RELOADED);
    expect(recordButton(t.el).getAttribute('aria-pressed')).toBe('false');
    expect(section(t.el)!.querySelector('.section-body')!.textContent!.trim()).toBe(RECORDING_RELOADED);
    t.el.querySelector<HTMLButtonElement>('.memory-clear')!.click();
    await settle();
    expect(section(t.el)).toBeNull();
  });

  it('shows a hook error from start', async () => {
    const t = await render(creationsHost({ error: 'boom' } as never));
    await t.tab.toggleCreations();
    await settle();
    expect(t.text('.memory-creations-message')).toBe('Could not record: boom');
    expect(recordButton(t.el).getAttribute('aria-pressed')).toBe('false');
  });
});

describe("MemoryTab columns", () => {
  beforeEach(() => localStorage.clear());

  it("resizes Measure and hides Change, never a snapshot column", async () => {
    const t = await render(makeHost([counts(), counts({ components: 33 })]));
    await t.take();
    await t.take();
    const head = t.el.querySelector("thead")!;
    expect([...head.querySelectorAll("[role=\"separator\"]")].map((s) => s.getAttribute("aria-label"))).toEqual(["Measure column width"]);
    head.querySelector("[role=\"separator\"]")!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await settle();
    const results = t.el.querySelector<HTMLElement>(".memory-results")!;
    expect(results.style.getPropertyValue("--col-measure")).toBe("32px");
    head.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    await settle();
    const items = [...t.el.querySelectorAll<HTMLElement>("[role=\"menu\"] [role^=\"menuitem\"]")];
    expect(items.map((i) => [i.textContent!.trim(), i.getAttribute("aria-disabled")])).toEqual([["Measure", "true"], ["Change", "false"], ["Reset columns", null]]);
    items[1].click();
    await settle();
    expect(results.classList.contains("col-hidden-change")).toBe(true);
    expect(t.headers()).toEqual(["Measure", "Snapshot 1", "Snapshot 2", "Change"]);
  });
});
