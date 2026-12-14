import { describe, it, expect, mock, jest, afterEach } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { MemoryTab, summaryText, EMPTY_TEXT, GC_TITLE, MEASURING, NOT_ISOLATED, MEASURE_POLL_MS } from '@/panel/tabs/memory-tab';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import type { MemoryCounts } from '@/shared/types';
import { controlNames, defineElement } from './helpers';

const TabElement = await defineElement('memory-tab', MemoryTab, 'src/panel/tabs/memory-tab.html');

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
  };
}

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host: ReturnType<typeof makeHost>) {
  const announcer = new Announcer();
  const fixture = createFixture('<memory-tab component.ref="tab"></memory-tab>', class { tab!: MemoryTab; }, [
    TabElement,
    Registration.instance(IPlatform, PLATFORM),
    Registration.instance(SidebarDebugHost, host),
    Registration.instance(IAnnouncer, announcer),
  ]);
  await fixture.startPromise;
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
    expect(controlNames(t.el, '.memory-toolbar')).toEqual(['Take snapshot', 'Collect garbage', 'Clear snapshots', 'Check for leaks']);
    expect(t.el.querySelector<HTMLButtonElement>('.memory-toolbar button[aria-label="Clear snapshots"]')!.disabled).toBe(true);
    expect(t.el.querySelector('.memory-toolbar button[title]')!.getAttribute('title')).toBe(GC_TITLE);
    expect(t.text('.memory-empty')).toBe(EMPTY_TEXT);
    expect(t.el.querySelector('table')).toBeNull();
  });

  it('leaves Collect garbage out without the Command Line API', async () => {
    const t = await render(makeHost([], false));
    expect(controlNames(t.el, '.memory-toolbar')).toEqual(['Take snapshot', 'Clear snapshots', 'Check for leaks']);
  });

  it('shows +1 on Components on the page after one more user-card', async () => {
    const t = await render(makeHost([counts(), counts({ components: 33, bindings: 209, domNodes: 1618 })]));
    await t.take();
    expect(t.announcer.message).toBe('Snapshot 1 taken');
    await t.take();
    expect(t.headers()).toEqual(['Measure', 'Snapshot 1', 'Snapshot 2', 'Change']);
    expect(t.text('caption')).toBe('Memory counts');
    expect(t.row('Components on the page')).toEqual(['32', '33', '+1']);
    expect(t.row('Bindings')).toEqual(['212', '209', '−3']);
    expect(t.row('Views')).toEqual(['41', '41', 'same']);
    expect(t.row('DOM nodes in the app')).toEqual(['1,604', '1,618', '+14']);
    expect(t.announcer.message).toBe('Snapshot 2 taken');
    expect(t.host.getMemoryCounts.mock.calls[0]).toEqual([true]);
    expect(t.text('.memory-summary')).toBe('Since snapshot 1: +1 component, −3 bindings, +14 DOM nodes.');
  });

  it('says what is on the page after the first snapshot and what changed by name after the next', async () => {
    const first = counts({ components: 6, bindings: 40, componentNames: { counter: 2, app: 1, 'user-card': 3 } });
    const t = await render(makeHost([first, counts({ components: 7, bindings: 52, componentNames: { counter: 2, app: 1, 'user-card': 4 } })]));
    await t.take();
    expect(t.text('.memory-summary')).toBe('On the page: 6 components, 40 bindings. Most used: user-card ×3, counter ×2, app ×1.');
    await t.take();
    expect(t.text('.memory-summary')).toBe('Since snapshot 1: +1 component (user-card +1), +12 bindings.');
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

  it('shows the not-isolated note and no Page memory row', async () => {
    const t = await render(makeHost([counts()]));
    await t.take();
    expect(t.row('Page memory')).toBeNull();
    expect(t.text('.memory-not-isolated')).toBe(NOT_ISOLATED);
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
    expect(t.row('Components on the page')).toEqual(['32', '–']);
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
    expect(t.row('Page memory')).toEqual(['41.2 MB (measured by Chrome)', '41.2 MB (measured by Chrome)', 'same']);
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
    const clearButton = t.el.querySelector<HTMLButtonElement>('button[aria-label="Clear snapshots"]')!;
    expect(clearButton.disabled).toBe(true);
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
    expect(t.row('Components on the page')).toEqual(['–', '–', '–']);
    expect(t.row('DOM nodes in the app')).toEqual(['1,604', '1,604', 'same']);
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
