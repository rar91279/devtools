import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { MemoryTab } from '@/panel/tabs/memory-tab';
import { LeakCheck, NO_GC_TEXT, CHECKING_TEXT, FOOTER, LOG_TITLE } from '@/panel/tabs/leak-check';
import { LEAK_PROFILING_TITLE, STEP_TEXT, NO_LEAKS, KEPT_TEXT, noLeaksText, noReasonText, reasonText, growthLines } from '@/shared/leak-text';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { IEditorOpener } from '@/sidebar/editor-opener';
import type { LeakReason, LeakReport, MemoryCounts } from '@/shared/types';
import { controlNames, defineElement } from './helpers';

const TabElement = await defineElement('memory-tab', MemoryTab, 'src/panel/tabs/memory-tab.html');
const LeakElement = await defineElement('leak-check', LeakCheck, 'src/panel/tabs/leak-check.html');

const counts = (extra: Partial<MemoryCounts> = {}): MemoryCounts => ({
  takenAt: 0, components: 32, views: 41, bindings: 212, messageSubscribers: 9, signalSubscribers: 2, domNodes: 1604, listeners: 11, pageMemory: { state: 'not-isolated' }, ...extra,
});

const leakyReport = (extra: Partial<LeakReport> = {}): LeakReport => ({
  gc: 'full',
  leaked: [
    {
      name: 'leaky-panel',
      count: 1,
      removedSecondsAgo: 12,
      reasons: [
        { kind: 'listener', target: 'window', type: 'resize', hook: 'attached' },
        { kind: 'message', channel: 'leaky:ping', hook: 'binding' },
      ],
    },
  ],
  kept: [{ name: 'cached-panel', count: 1 }, { name: 'user-detail', count: 1 }],
  before: counts(),
  after: counts({ messageSubscribers: 10, components: 31, views: 43 }),
  ...extra,
});

function makeHost(report: LeakReport | { error: string } = leakyReport(), commandLine = true) {
  return {
    getMemoryCounts: mock(async () => counts()),
    collectGarbage: mock(async () => true),
    hasCommandLineApi: mock(async () => commandLine),
    getProfilingStatus: mock(async () => ({ recording: false })),
    startLeakCheck: mock(async () => ({ step: 'first-trip' })),
    nextLeakCheck: mock(async () => ({ step: 'second-trip' })),
    finishLeakCheck: mock(async () => report),
    cancelLeakCheck: mock(async () => ({ step: 'off' })),
    openLeakSource: mock(async (_name: string) => true),
    openInEditor: mock(async (_target: unknown, _prefs: unknown): Promise<unknown> => ({ ok: true, message: 'Opened' })),
    logLeak: mock(async (_name: string) => ({ ok: true, found: true })),
    getCreations: mock(async () => ({ error: 'not recording' })),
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
    LeakElement,
    Registration.instance(IPlatform, PLATFORM),
    Registration.instance(SidebarDebugHost, host),
    Registration.instance(IAnnouncer, announcer),
  ]);
  await fixture.startPromise;
  await settle();
  const el = fixture.appHost;
  const text = (selector: string) => el.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
  const texts = (selector: string) => [...el.querySelectorAll(selector)].map((node) => node.textContent!.replace(/\s+/g, ' ').trim());
  const press = async (name: string) => {
    const button = [...el.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.replace(/\s+/g, ' ').trim() === name);
    if (!button) throw new Error(`no button ${name}: ${texts('button').join(' | ')}`);
    button.click();
    await settle();
  };
  const focusedClass = () => (document.activeElement as HTMLElement | null)?.className ?? '';
  return Object.assign(fixture, { host, announcer, el, text, texts, press, focusedClass });
}

describe('leak check', () => {
  it('does not give the all-clear while a count grew', () => {
    expect(noLeaksText([])).toBe(NO_LEAKS);
    expect(noLeaksText(['Views: 1 → 2 on the second round trip.'])).not.toContain('No leaks found');
  });

  it('leaves out the growth lines a shown reason explains', () => {
    const before = counts();
    const after = counts({ components: 33, views: 42, bindings: 213, messageSubscribers: 10, signalSubscribers: 3, domNodes: 1605, listeners: 12 });
    const leak = (...reasons: LeakReason[]) => [{ name: 'p', count: 1, removedSecondsAgo: 1, reasons }];
    const shown = (rows: ReturnType<typeof leak> | []) => growthLines(before, after, rows).map((line) => line.split(':')[0]);
    expect(shown([])).toEqual(['Components', 'Views', 'Bindings', 'Message subscribers', 'Signal subscribers', 'DOM nodes', 'Window and document listeners']);
    expect(shown(leak())).toEqual(['Views', 'Bindings', 'Message subscribers', 'Signal subscribers', 'DOM nodes', 'Window and document listeners']);
    expect(shown(leak({ kind: 'listener', target: 'window', type: 'resize' }))).not.toContain('Window and document listeners');
    expect(shown(leak({ kind: 'message', channel: 'x' }))).not.toContain('Message subscribers');
    expect(shown(leak({ kind: 'signal', name: 'x' }))).not.toContain('Signal subscribers');
    expect(shown(leak({ kind: 'bindings', count: 1 }))).not.toContain('Bindings');
    expect(shown(leak({ kind: 'interval' }, { kind: 'path', path: 'a' }, { kind: 'selected' }))).toEqual(['Views', 'Bindings', 'Message subscribers', 'Signal subscribers', 'DOM nodes', 'Window and document listeners']);
  });

  it('words every reason, leaving out the hook when none is named', () => {
    expect(reasonText({ kind: 'listener', target: 'window', type: 'resize', hook: 'attached' })).toBe('Still listening on window for "resize" (added in attached())');
    expect(reasonText({ kind: 'listener', target: 'window', type: 'resize' })).toBe('Still listening on window for "resize"');
    expect(reasonText({ kind: 'message', channel: 'user:changed', hook: 'binding' })).toBe('Message subscription to "user:changed" was not disposed (added in binding())');
    expect(reasonText({ kind: 'interval', hook: 'attached' })).toBe('Interval still running (started in attached())');
    expect(reasonText({ kind: 'signal', name: 'refresh', hook: 'bound' })).toBe('Still listening to signal "refresh" (added in bound())');
    expect(reasonText({ kind: 'bindings', count: 3 })).toBe('3 bindings are still bound');
    expect(reasonText({ kind: 'selected' })).toBe('Selected in the Elements panel ($0). Select another element to free it.');
    expect(reasonText({ kind: 'path', path: 'window.pageCache.pages[0]' })).toBe('Still referenced from window.pageCache.pages[0]');
    expect(LOG_TITLE).toBe('Logs a weak reference, so the component can still be freed.');
  });

  it('walks the three steps with focus on each heading and announces them', async () => {
    const t = await render(makeHost());
    expect(controlNames(t.el, '.memory-toolbar')).toEqual(['Check for leaks', 'Record creations', 'Clear', 'Take snapshot', 'More actions']);
    await t.press('Check for leaks');
    expect(t.el.querySelector('.memory-empty')).toBeNull();
    expect(t.text('.leak-step-heading')).toBe('Step 1 of 3');
    expect(t.text('.leak-step-text')).toBe(STEP_TEXT[1]);
    expect(t.focusedClass()).toContain('leak-step-heading');
    expect(t.announcer.message).toBe('Step 1 of 3');
    expect(controlNames(t.el, '.leak-actions')).toEqual(['Start', 'Cancel']);
    await t.press('Start');
    expect(t.text('.leak-step-text')).toBe(STEP_TEXT[2]);
    expect(t.announcer.message).toBe('Step 2 of 3');
    expect(controlNames(t.el, '.leak-actions')).toEqual(['Next', 'Cancel']);
    await t.press('Next');
    expect(t.text('.leak-step-heading')).toBe('Step 3 of 3');
    expect(t.text('.leak-step-text')).toBe(STEP_TEXT[3]);
    expect(t.el.querySelector('.leak-no-gc')).toBeNull();
    expect(t.focusedClass()).toContain('leak-step-heading');
    expect(t.announcer.message).toBe('Step 3 of 3');
    expect(controlNames(t.el, '.leak-actions')).toEqual(['Check', 'Cancel']);
    expect(t.host.startLeakCheck).toHaveBeenCalledTimes(1);
    expect(t.host.nextLeakCheck).toHaveBeenCalledTimes(1);
  });

  it('waits at step 3 while the Profiler records, and checks after its Stop', async () => {
    const t = await render(makeHost());
    for (const name of ['Check for leaks', 'Start', 'Next']) await t.press(name);
    t.host.getProfilingStatus.mockImplementation(async () => ({ recording: true }));
    await t.press('Check');
    expect([t.text('.leak-step-heading'), t.text('.leak-actions ~ *'), t.text('[role="alert"]')]).toEqual(['Step 3 of 3', null, LEAK_PROFILING_TITLE]);
    expect(t.host.finishLeakCheck).not.toHaveBeenCalled();
    t.host.getProfilingStatus.mockImplementation(async () => ({ recording: false }));
    await t.press('Check');
    expect(t.host.finishLeakCheck).toHaveBeenCalledTimes(1);
    expect(t.text('.leak-result-heading')).not.toBeNull();
  });

  it('Cancel at step 3 ends the check and brings the counts back', async () => {
    const t = await render(makeHost());
    await t.press('Check for leaks');
    await t.press('Start');
    await t.press('Next');
    await t.press('Cancel');
    expect(t.host.cancelLeakCheck).toHaveBeenCalledTimes(1);
    expect(t.el.querySelector('leak-check')).toBeNull();
    expect(t.el.querySelector('.memory-empty')).not.toBeNull();
  });

  it('shows the leaked rows, growth, the collapsed kept list, the footer and Start again', async () => {
    const t = await render(makeHost());
    await t.press('Check for leaks');
    await t.press('Start');
    await t.press('Next');
    let settleFinish!: (r: LeakReport) => void;
    t.host.finishLeakCheck.mockImplementationOnce(() => new Promise<LeakReport>((r) => (settleFinish = r)));
    await t.press('Check');
    expect(t.text('.leak-checking')).toBe(CHECKING_TEXT);
    settleFinish(leakyReport());
    await settle();
    expect(t.text('.leak-result-heading')).toBe('1 removed component is still in memory');
    expect(t.focusedClass()).toContain('leak-result-heading');
    expect(t.announcer.message).toBe('1 removed component is still in memory');
    expect(t.text('.leak-row-line')).toBe('leaky-panel');
    expect(t.texts('.leak-reasons li')).toEqual([
      'Still listening on window for "resize" (added in attached())',
      'Message subscription to "leaky:ping" was not disposed (added in binding())',
    ]);
    expect(controlNames(t.el, '.leak-row-actions')).toEqual(['Open leaky-panel in Sources', 'Open leaky-panel in editor', 'More actions for leaky-panel']);
    expect(t.texts('.leak-growth')).toEqual(['Views: 41 → 43 on the second round trip.']);
    const kept = t.el.querySelector('.leak-kept-toggle')!;
    expect(kept.textContent!.replace(/\s+/g, ' ').trim()).toBe('Kept for reuse by Aurelia (2)');
    expect(kept.getAttribute('aria-expanded')).toBe('false');
    expect(t.el.querySelector('.leak-kept-body')).toBeNull();
    await t.press('Kept for reuse by Aurelia (2)');
    expect(kept.getAttribute('aria-expanded')).toBe('true');
    expect(t.text('.leak-kept-body p')).toBe(KEPT_TEXT);
    expect(t.texts('.leak-kept-body li')).toEqual(['cached-panel', 'user-detail']);
    expect(t.text('.leak-footer')).toBe(FOOTER);

    expect(t.el.querySelectorAll('.leak-row .nav-action:not(.compact)')).toHaveLength(0);
    const open = async (label: string) => {
      t.el.querySelector<HTMLButtonElement>(`.leak-row [aria-label="${label}"]`)!.click();
      await settle();
    };
    await open('Open leaky-panel in Sources');
    expect(t.host.openLeakSource.mock.calls[0]).toEqual(['leaky-panel']);
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'vscode', template: '' }));
    t.container.get(IEditorOpener).setOrigin('http://localhost:4173');
    t.container.get(IEditorOpener).claimOldRoot();
    await open('Open leaky-panel in editor');
    expect(t.host.openInEditor.mock.calls[0][0]).toEqual({ kind: 'leak', name: 'leaky-panel' });
    await open('More actions for leaky-panel');
    const items = [...t.el.querySelectorAll('.leak-row [role="menuitem"]')];
    expect(items.map((item) => [item.textContent!.trim(), item.getAttribute('title')])).toEqual([['Log to console', LOG_TITLE]]);
    await t.press('Log to console');
    expect(t.host.logLeak.mock.calls[0]).toEqual(['leaky-panel']);
    expect(t.announcer.message).toBe('Logged leaky-panel to console');

    await t.press('Start again');
    expect(t.text('.leak-step-heading')).toBe('Step 1 of 3');
    expect(t.el.querySelector('.leak-results')).toBeNull();
  });

  it('says plural and no-leak results, and Close brings the counts back', async () => {
    const two = leakyReport();
    two.leaked[0].count = 2;
    const t = await render(makeHost(two));
    await t.press('Check for leaks');
    await t.press('Start');
    await t.press('Next');
    await t.press('Check');
    expect(t.text('.leak-result-heading')).toBe('2 removed components are still in memory');
    t.host.finishLeakCheck.mockImplementationOnce(async () => leakyReport({ leaked: [], kept: [], after: counts() }));
    await t.press('Start again');
    await t.press('Start');
    await t.press('Next');
    await t.press('Check');
    expect(t.text('.leak-result-heading')).toBe(NO_LEAKS);
    expect(t.el.querySelector('.leak-kept-toggle')).toBeNull();
    expect(t.el.querySelector('.leak-growth')).toBeNull();
    expect(t.text('.leak-row-line')).toBeNull();
    await t.press('Close');
    expect(t.el.querySelector('leak-check')).toBeNull();
  });

  it('gives the fallback without garbage collection', async () => {
    const t = await render(makeHost(leakyReport({ gc: 'none' }), false));
    await t.press('Check for leaks');
    await t.press('Start');
    await t.press('Next');
    expect(t.text('.leak-no-gc')).toBe(NO_GC_TEXT);
    await t.press('Check');
    expect(t.text('.leak-row-line')).toBe('leaky-panel · still in memory 12 s after removal');
  });

  it("names the class to look for in Chrome's Memory panel for a leak without reasons", async () => {
    const report = leakyReport();
    report.leaked[0].reasons = [];
    report.leaked[0].className = 'LeakyPanel';
    const t = await render(makeHost(report));
    await t.press('Check for leaks');
    await t.press('Start');
    await t.press('Next');
    await t.press('Check');
    expect(t.texts('.leak-reasons li')).toEqual([noReasonText('LeakyPanel')]);
    expect(noReasonText('LeakyPanel')).toBe("No reason the extension can see. In Chrome's Memory panel, take a heap snapshot, type LeakyPanel into the Class filter, select a row and read Retainers: the first entry that is not Aurelia's keeps it.");
  });

  it('shows a hook error with Start again', async () => {
    const t = await render(makeHost({ error: 'No leak check is running.' }));
    await t.press('Check for leaks');
    await t.press('Start');
    await t.press('Next');
    await t.press('Check');
    expect(t.text('.leak-check .notice-title')).toBe('Could not check: No leak check is running.');
    await t.press('Start again');
    expect(t.text('.leak-step-heading')).toBe('Step 1 of 3');
  });
});
