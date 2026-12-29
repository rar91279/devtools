import { describe, it, expect, mock, jest, beforeEach } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { I18nTab, POLL_MS, PREF_I18N_FRAMEWORK } from '@/panel/tabs/i18n-tab';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { TabBar } from '@/sidebar/components/tab-bar';
import { SplitPane } from '@/sidebar/components/split-pane';
import { NavAction } from '@/sidebar/components/nav-action';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { I18nKeyRow, I18nMissingAnswer, I18nMissingRow, I18nSnapshot } from '@/shared/types';
import { defineElement, typeAndPress, enterAndLeave, useButtonKeys } from './helpers';

useButtonKeys();

const TabElement = await defineElement('i18n-tab', I18nTab, 'src/panel/tabs/i18n-tab.html');
const deps = [
  await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  await defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
  await defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
  await defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  await defineElement('nav-action', NavAction, 'src/sidebar/components/nav-action.html'),
];

const row = (key: string, kind = 'missing'): I18nMissingRow => ({ key, ns: 'translation', locale: 'en', kind, count: 1 });
const answer = (recording: boolean, rows: I18nMissingRow[] = [], more = 0, moreCapped = false): I18nMissingAnswer => ({ recording, rows, more, moreCapped });

const KEYS: I18nKeyRow[] = [
  { key: 'forms.title', ns: 'translation', values: { en: 'Forms', de: 'Formulare' } },
  { key: 'forms.name', ns: 'translation', values: { en: 'Name', de: 'Name' } },
  { key: 'forms.subtitle', ns: 'translation', values: { en: 'Fill it in' } },
  { key: 'forms.hint', ns: 'translation', values: { en: 'Hint', de: 'Hinweis' } },
];
const snapshotOf = (locale = 'en', keys = KEYS, extra: Partial<I18nSnapshot> = {}): I18nSnapshot => ({
  locale,
  locales: ['en', 'de'],
  loaded: ['en', 'de'],
  chain: locale === 'de' ? ['de', 'en'] : ['en'],
  namespaces: ['translation'],
  keys,
  total: KEYS.length,
  matched: keys.length,
  untranslated: locale === 'de' ? 1 : 0,
  missing: 0,
  library: 0,
  config: [{ label: 'Language', value: locale }, { label: 'Namespaces', value: 'not set' }],
  ...extra,
});

function makeHost(missing = answer(false), snapshot = snapshotOf()) {
  const state = { missing, snapshot };
  return {
    state,
    i18nSnapshot: mock(async (_query?: object) => state.snapshot),
    i18nUses: mock(async (_key: string, _ns: string) => [{ n: 0, label: 'input.forms-name [title]' }]),
    revealI18nElement: mock(async (_n: number) => true as const),
    i18nMissing: mock(async () => state.missing),
    i18nRecord: mock(async (on: boolean) => (state.missing = { ...state.missing, recording: on })),
    i18nClear: mock(async () => (state.missing = { ...state.missing, rows: [], more: 0 })),
    i18nRetranslate: mock(async () => true),
    i18nSetLocale: mock(async (locale: string) => {
      state.snapshot = snapshotOf(locale);
      return true;
    }),
  };
}

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host = makeHost(), activeTab = 'i18n', view = 'missing') {
  const shell = { activeTab, settingsOpen: false, i18nTab: null as I18nTab | null, setRecording: mock(), navigated: () => {}, onPageNavigated: (listener: () => void) => ((shell.navigated = listener), () => {}) };
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class { tab = TabElement; shell = shell; },
    [TabElement, ...deps, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
  );
  await fixture.startPromise;
  await settle();
  if (shell.i18nTab) shell.i18nTab.view = view as never;
  await settle();
  return Object.assign(fixture, { host, shell, tab: () => shell.i18nTab! });
}

const type = (tab: I18nTab, text: string) => {
  tab.filterText = text;
  void tab.pending.flush();
};

const button = (root: Element, text: string) => [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === text) as HTMLButtonElement | undefined;
const cells = (root: Element) => [...root.querySelectorAll('.i18n-missing-table tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent!.trim()));

describe('i18n tab Missing view', () => {
  it('reads nothing from the page until the tab is shown', async () => {
    const { host, tab, appHost, stop } = await render(makeHost(), 'components');
    expect(host.i18nSnapshot).not.toHaveBeenCalled();
    expect(host.i18nMissing).not.toHaveBeenCalled();
    tab().onTabActive(true);
    await settle();
    expect(host.i18nMissing).toHaveBeenCalledTimes(1);
    expect(appHost.querySelector('.i18n-missing-empty')!.textContent!.trim()).toBe('Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys.');
    await stop(true);
  });

  it('records, re-translates only while recording, and says when nothing is recorded yet', async () => {
    const { host, appHost, tab, stop } = await render();
    expect(button(appHost, 'Re-translate page')!.disabled).toBe(true);
    expect(appHost.querySelector<HTMLButtonElement>('.i18n-clear')!.title).toBe('Nothing to clear (Ctrl+L)');
    button(appHost, 'Record')!.click();
    await settle();
    expect(host.i18nRecord).toHaveBeenCalledWith(true);
    expect(button(appHost, 'Stop')!.getAttribute('aria-pressed')).toBe('true');
    expect(appHost.querySelector('.i18n-missing-empty')!.textContent!.trim()).toBe('Recording. No missing or fallen-back keys yet.');
    button(appHost, 'Re-translate page')!.click();
    await settle();
    expect(host.i18nRetranslate).toHaveBeenCalledTimes(1);
    tab().onTabActive(false);
    await stop(true);
  });

  it('keeps Re-translate page disabled until the page answered Record, so a click before that does nothing', async () => {
    const { host, appHost, stop } = await render();
    let recorded: () => void = () => undefined;
    host.i18nRecord = mock(() => new Promise((resolve) => (recorded = () => resolve(answer(true))))) as any;
    button(appHost, 'Record')!.click();
    await settle();
    expect(host.i18nRecord).toHaveBeenCalledTimes(1);
    button(appHost, 'Re-translate page')!.click();
    await settle();
    expect([button(appHost, 'Re-translate page')!.disabled, host.i18nRetranslate.mock.calls.length]).toEqual([true, 0]);
    recorded();
    await settle();
    button(appHost, 'Re-translate page')!.click();
    await settle();
    expect(host.i18nRetranslate).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('marks its tab while keys are recorded, also hidden, until Stop, a reload or its end', async () => {
    const { host, shell, tab, stop } = await render();
    await tab().toggleRecord();
    tab().onTabActive(false);
    expect(shell.setRecording.mock.calls).toEqual([['i18n', true]]);
    host.state.missing = answer(false);
    shell.navigated();
    expect(shell.setRecording).toHaveBeenLastCalledWith('i18n', false);
    expect(host.i18nMissing).toHaveBeenCalledTimes(1);
    tab().onTabActive(true);
    await settle();
    const late = tab().loadKeys();
    host.i18nSnapshot.mockClear();
    shell.navigated();
    expect([await late, tab().error, host.i18nSnapshot.mock.calls.length]).toEqual([false, null, 0]);
    host.i18nMissing.mockImplementationOnce(async () => (shell.navigated(), { error: 'uniqueContextId not found' }) as any);
    await tab().load();
    expect(tab().error).toBeNull();
    host.i18nMissing.mockClear();
    tab().onTabActive(false);
    await tab().toggleRecord();
    await tab().toggleRecord();
    expect(shell.setRecording.mock.calls.slice(2)).toEqual([['i18n', true], ['i18n', false]]);
    const gone = tab();
    await gone.toggleRecord();
    await stop(true);
    expect(shell.setRecording).toHaveBeenLastCalledWith('i18n', false);
    host.state.missing = answer(true);
    await gone.load();
    expect(shell.setRecording).toHaveBeenLastCalledWith('i18n', false);
  });

  it('lists the rows with their kind, the overflow and the footer totals', async () => {
    const { appHost, tab, stop } = await render(makeHost(answer(false, [row('forms.nameHint'), row('forms.subtitle', 'fell back to en')], 5)));
    expect(cells(appHost)).toEqual([
      ['forms.nameHint', 'translation', 'en', 'missing', '1'],
      ['forms.subtitle', 'translation', 'en', 'fell back to en', '1'],
    ]);
    expect(appHost.querySelector('.i18n-missing-table .i18n-kind-missing')!.textContent).toBe('missing');
    expect(appHost.querySelector('.i18n-more')!.textContent).toBe('and 5 more');
    expect(tab().statusItems).toEqual(['7 keys recorded', 'not recording']);
    await stop(true);
  });

  it('says "at least" once the overflow count is capped', async () => {
    const { appHost, stop } = await render(makeHost(answer(true, [row('a')], 1000, true)));
    expect(appHost.querySelector('.i18n-more')!.textContent).toBe('and at least 1,000 more');
    await stop(true);
  });

  it('records with Ctrl+E and clears with Ctrl+L while Missing is shown', async () => {
    const { host, appHost, stop } = await render(makeHost(answer(false, [row('a')])));
    document.body.appendChild(appHost);
    const press = async (key: string) => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, cancelable: true }));
      await settle();
    };
    const missing = appHost.querySelector<HTMLElement>('#panel-missing')!;
    const shown = missing.hidden;
    missing.hidden = true;
    await press('e');
    await press('l');
    expect([host.i18nRecord.mock.calls.length, host.i18nClear.mock.calls.length]).toEqual([0, 0]);
    missing.hidden = shown;
    expect([button(appHost, 'Record')!.title, button(appHost, 'Clear')!.title].map((title) => title.slice(-9))).toEqual([' (Ctrl+E)', ' (Ctrl+L)']);
    await press('l');
    await press('e');
    expect([host.i18nRecord.mock.calls.length, host.i18nClear.mock.calls.length]).toEqual([1, 1]);
    await stop(true);
  });

  it('clears the rows', async () => {
    const { host, appHost, stop } = await render(makeHost(answer(false, [row('a')])));
    button(appHost, 'Clear')!.click();
    await settle();
    expect(host.i18nClear).toHaveBeenCalledTimes(1);
    expect(cells(appHost)).toEqual([]);
    await stop(true);
  });

  it('changes the locale from the Locale picker', async () => {
    const { host, appHost, tab, stop } = await render();
    const select = appHost.querySelector('.i18n-locale select') as HTMLSelectElement;
    expect([...select.options].map((option) => option.value)).toEqual(['en', 'de']);
    select.value = 'de';
    select.dispatchEvent(new Event('change'));
    await settle();
    expect(host.i18nSetLocale).toHaveBeenCalledWith('de');
    expect(tab().locale).toBe('de');
    await stop(true);
  });

  it('keeps the chosen locale while the page still loads it', async () => {
    const host = makeHost();
    host.i18nSetLocale.mockImplementation(async () => true);
    const { tab, stop } = await render(host, 'i18n', 'keys');
    await tab().setLocale('de');
    await settle();
    expect(host.i18nSnapshot.mock.calls.length).toBeGreaterThan(1);
    expect(tab().locale).toBe('de');
    await stop(true);
  });

  it('reads the keys again until a lazily loaded locale is active', async () => {
    const host = makeHost();
    host.i18nSetLocale.mockImplementation(async () => true);
    const { tab, stop } = await render(host, 'i18n', 'keys');
    jest.useFakeTimers();
    try {
      await tab().setLocale('de');
      const reads = host.i18nSnapshot.mock.calls.length;
      host.i18nSnapshot.mockImplementation(async () => snapshotOf('de'));
      jest.advanceTimersByTime(POLL_MS);
      await settle();
      expect(host.i18nSnapshot.mock.calls.length).toBe(reads + 1);
      expect(tab().snapshot!.locale).toBe('de');
      jest.advanceTimersByTime(POLL_MS * 3);
      await settle();
      expect(host.i18nSnapshot.mock.calls.length).toBe(reads + 1);
    } finally {
      jest.useRealTimers();
    }
    await stop(true);
  });

  it('reads the page again while recording, and stops reading when the tab is hidden', async () => {
    const { host, tab, stop } = await render(makeHost(answer(true)));
    jest.useFakeTimers();
    try {
      tab().onTabActive(false);
      tab().onTabActive(true);
      for (let i = 0; i < 6; i++) await Promise.resolve();
      expect(host.i18nMissing).toHaveBeenCalledTimes(2);
      jest.advanceTimersByTime(POLL_MS);
      expect(host.i18nMissing).toHaveBeenCalledTimes(3);
      tab().onTabActive(false);
      jest.advanceTimersByTime(POLL_MS * 3);
      expect(host.i18nMissing).toHaveBeenCalledTimes(3);
    } finally {
      jest.useRealTimers();
    }
    await stop(true);
  });

  it('does not start reading again when an answer arrives after the tab is removed', async () => {
    const { host, tab, stop } = await render(makeHost(answer(true)));
    const view = tab();
    let release = () => {};
    host.i18nMissing.mockImplementation(() => new Promise((done) => (release = () => done(answer(true)))));
    void view.load();
    for (let i = 0; i < 6; i++) await Promise.resolve();
    await stop(true);
    const calls = host.i18nMissing.mock.calls.length;
    jest.useFakeTimers();
    try {
      release();
      for (let i = 0; i < 6; i++) await Promise.resolve();
      jest.advanceTimersByTime(POLL_MS * 3);
      expect(host.i18nMissing).toHaveBeenCalledTimes(calls);
    } finally {
      jest.useRealTimers();
    }
  });

  it('shows the error with Retry', async () => {
    const host = makeHost();
    host.i18nSnapshot.mockImplementation(async () => ({ error: 'Could not load the page script for this tab' }) as any);
    const { appHost, stop } = await render(host);
    expect(appHost.querySelector('.notice-title, .notice')!.textContent).toContain('Could not load the page script for this tab');
    expect(button(appHost, 'Retry')).toBeDefined();
    await stop(true);
  });
});

const keyCells = (root: Element) => [...root.querySelectorAll('.i18n-keys-table tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent!.trim()));

describe('i18n tab Keys and Config views', () => {
  it('opens on Keys with one column per locale and an untranslated cell', async () => {
    const { appHost, tab, stop } = await render(makeHost(answer(false), snapshotOf('de')), 'i18n', 'keys');
    expect(tab().view).toBe('keys');
    expect([...appHost.querySelectorAll('.i18n-keys-table thead th')].map((th) => th.textContent!.trim())).toEqual(['Key', 'en', 'de', 'Untranslated in']);
    expect(keyCells(appHost)[2]).toEqual(['forms.subtitle', 'Fill it in', 'untranslated', 'de']);
    const untranslated = appHost.querySelectorAll('.i18n-keys-table tbody tr')[2].querySelector('.i18n-untranslated')!;
    expect(untranslated.textContent).toBe('untranslated');
    await stop(true);
  });

  it('says "missing" in every locale for a key the page uses that no locale has', async () => {
    const nameHint: I18nKeyRow = { key: 'forms.nameHint', ns: 'translation', values: {} };
    const { appHost, tab, stop } = await render(makeHost(answer(false), snapshotOf('de', [...KEYS, nameHint], { total: 5, missing: 1 })), 'i18n', 'keys');
    expect(keyCells(appHost)[4]).toEqual(['forms.nameHint', 'missing', 'missing', 'en, de']);
    expect(tab().statusItems).toEqual(['5 keys', '2 locales', '1 untranslated in de', '1 missing everywhere']);
    (appHost.querySelectorAll('.i18n-key')[4] as HTMLButtonElement).click();
    await settle();
    expect(appHost.querySelector('.i18n-answered')!.textContent).toBe('de shows the key');
    await stop(true);
  });

  it('puts the totals in the footer only', async () => {
    const { appHost, tab, stop } = await render(makeHost(answer(false), snapshotOf('de')), 'i18n', 'keys');
    expect(tab().statusItems).toEqual(['4 keys', '2 locales', '1 untranslated in de']);
    expect(tab().matchText).toBe('');
    expect(appHost.querySelector('.i18n-toolbar')!.textContent).not.toContain('4 keys');
    await stop(true);
  });

  it('leaves out "untranslated" when the active locale has every key, and titles the Locale picker', async () => {
    const { appHost, tab, stop } = await render(makeHost(), 'i18n', 'keys');
    expect(tab().statusItems).toEqual(['4 keys', '2 locales']);
    expect(appHost.querySelector('.i18n-locale select')!.getAttribute('title')).toBe('Switch the app to this locale');
    await stop(true);
  });

  it('shows the Namespace column only with two or more namespaces', async () => {
    const { appHost, tab, stop } = await render(makeHost(answer(false), snapshotOf('en', KEYS, { namespaces: ['translation', 'forms'] })), 'i18n', 'keys');
    expect([...appHost.querySelectorAll('.i18n-keys-table thead th')].map((th) => th.textContent!.trim())).toEqual(['Key', 'Namespace', 'en', 'de', 'Untranslated in']);
    expect(keyCells(appHost)[0]).toEqual(['forms.title', 'translation', 'Forms', 'Formulare', '']);
    expect(tab().keysColumns.columns.map((c) => c.id)).toEqual(['key', 'ns', 'lng-en', 'lng-de', 'untranslated']);
    expect(appHost.querySelectorAll('.i18n-toolbar .i18n-ns-picker, .i18n-keys-pane search-row .layer-chip')).toHaveLength(2);
    await stop(true);
  });

  it('goes into the detail of the focused key with Enter and back with Esc', async () => {
    const { appHost, tab, stop } = await render(makeHost(), 'i18n', 'keys');
    expect(await enterAndLeave(appHost.querySelector<HTMLElement>('.i18n-keys-table [role="option"]')!, appHost.querySelector('.i18n-detail')!)).toEqual([true, true]);
    expect(tab().selected!.key).toBe('forms.title');
    await stop(true);
  });

  it('reads the uses of a key once a held arrow key rests', async () => {
    const { appHost, tab, host, stop } = await render(makeHost(), 'i18n', 'keys');
    const keys = () => keyCells(appHost).map(([key]) => key);
    const down = () => appHost.querySelector('.i18n-keys-table [role="option"][tabindex="0"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', repeat: true, bubbles: true }));
    down();
    await settle();
    down();
    await settle();
    expect([tab().selected!.key, host.i18nUses.mock.calls.length]).toEqual([keys()[2], 0]);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(host.i18nUses.mock.calls.map(([key]: any[]) => key)).toEqual([keys()[2]]);
    await stop(true);
  });

  it('is a listbox: one Tab stop, Down and End move the selection', async () => {
    const { appHost, tab, stop } = await render(makeHost(), 'i18n', 'keys');
    const list = appHost.querySelector('.i18n-keys-table tbody')!;
    expect(list.getAttribute('role')).toBe('listbox');
    const options = () => [...list.querySelectorAll('[role="option"]')];
    expect(options().map((o) => o.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1']);
    options()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle();
    expect(tab().selected!.key).toBe('forms.name');
    options()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    await settle();
    expect(tab().selected!.key).toBe('forms.hint');
    expect(options().map((o) => o.getAttribute('tabindex'))).toEqual(['-1', '-1', '-1', '0']);
    await stop(true);
  });

  it('filters on the page and shows the match count in the search row', async () => {
    const host = makeHost();
    const { appHost, tab, stop } = await render(host, 'i18n', 'keys');
    host.state.snapshot = snapshotOf('en', [KEYS[0]]);
    type(tab(), 'title');
    await settle();
    expect(host.i18nSnapshot).toHaveBeenLastCalledWith({ filter: 'title', regex: false, ns: '', untranslated: false, app: true });
    expect(keyCells(appHost).map((cells) => cells[0])).toEqual(['forms.title']);
    expect(tab().matchText).toBe('1 match');
    expect(appHost.querySelector('.i18n-keys-pane .search-count')!.textContent).toBe('1 match');
    host.state.snapshot = snapshotOf('en', []);
    type(tab(), 'nope');
    await settle();
    expect(appHost.querySelector('.i18n-keys-empty')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('No keys match "nope". Clear filter');
    expect(tab().matchText).toBe('No matches');
    appHost.querySelector<HTMLElement>('.i18n-keys-empty button')!.click();
    await settle();
    expect([tab().filterText, document.activeElement?.getAttribute('aria-label')]).toEqual(['', 'Filter keys']);
    await stop(true);
  });

  it('Enter before the page has answered waits for the filtered keys', async () => {
    const host = makeHost();
    const { appHost, stop } = await render(host, 'i18n', 'keys');
    host.i18nSnapshot.mockImplementation(async () => {
      await new Promise((resolve) => setTimeout(resolve));
      return snapshotOf('en', [KEYS[3]]);
    });
    expect(await typeAndPress(appHost, 'Filter keys', 'hint', 'Enter')).toContain('forms.hint');
    expect(keyCells(appHost).map((cells) => cells[0])).toEqual(['forms.hint']);
    await stop(true);
    appHost.remove();
  });

  it('filters by a regular expression with the toggle, marks the match, asks for every key while the pattern is invalid and remembers the toggle', async () => {
    const host = makeHost();
    const { appHost, tab, stop } = await render(host, 'i18n', 'keys');
    tab().toggleRegex();
    type(tab(), 'T.tle');
    await settle();
    expect(host.i18nSnapshot).toHaveBeenLastCalledWith({ filter: 'T.tle', regex: true, ns: '', untranslated: false, app: true });
    expect(appHost.querySelector('.i18n-key mark')!.textContent).toBe('title');
    type(tab(), 'T(');
    await settle();
    expect(host.i18nSnapshot).toHaveBeenLastCalledWith({ filter: '', regex: true, ns: '', untranslated: false, app: true });
    expect([tab().filterTitle, tab().matchText]).toEqual(['Invalid regular expression', '']);
    expect(localStorage.getItem('au-devtools.filter-regex.i18n')).toBe('true');
    localStorage.removeItem('au-devtools.filter-regex.i18n');
    await stop(true);
  });

  it('asks only for keys the active locale lacks with Untranslated only', async () => {
    const host = makeHost(answer(false), snapshotOf('de'));
    const { appHost, stop } = await render(host, 'i18n', 'keys');
    host.state.snapshot = snapshotOf('de', [KEYS[2]]);
    const chip = appHost.querySelector('.i18n-keys-pane search-row .layer-chip') as HTMLButtonElement;
    expect(chip.textContent!.trim()).toBe('Untranslated only');
    chip.click();
    await settle();
    expect(host.i18nSnapshot).toHaveBeenLastCalledWith({ filter: '', regex: false, ns: '', untranslated: true, app: true });
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(keyCells(appHost).map((cells) => cells[0])).toEqual(['forms.subtitle']);
    await stop(true);
  });

  it('hides the keys of aurelia-i18n behind the chip Framework, remembers it, and has no chip without such keys', async () => {
    const plain = await render(makeHost(), 'i18n', 'keys');
    expect(plain.appHost.querySelector('.i18n-framework')).toBeNull();
    await plain.stop(true);
    const host = makeHost(answer(false), snapshotOf('en', KEYS, { library: 25 }));
    const { appHost, tab, stop } = await render(host, 'i18n', 'keys');
    const chip = appHost.querySelector('.i18n-framework') as HTMLButtonElement;
    expect([chip.textContent!.trim(), chip.title, chip.getAttribute('aria-pressed')]).toEqual(['Framework', 'Show the 25 keys of aurelia-i18n', 'false']);
    host.state.snapshot = snapshotOf('en', [...KEYS, { key: 'now', ns: 'translation', values: { en: 'now' } }], { library: 25, total: 29, matched: 29 });
    chip.click();
    await settle();
    expect(host.i18nSnapshot.mock.lastCall![0]).toMatchObject({ app: false });
    expect([chip.getAttribute('aria-pressed'), keyCells(appHost).at(-1)![0], tab().statusItems[0], localStorage.getItem(PREF_I18N_FRAMEWORK)]).toEqual(['true', 'now', '29 keys', 'true']);
    localStorage.removeItem(PREF_I18N_FRAMEWORK);
    await stop(true);
  });

  it('says how many more keys there are past the cap', async () => {
    const { tab, stop } = await render(makeHost(answer(false), snapshotOf('en', KEYS, { total: 5004, matched: 5004 })), 'i18n', 'keys');
    expect(tab().statusItems).toContain('and 5,000 more');
    await stop(true);
  });

  it('says when no translations are loaded', async () => {
    const { appHost, stop } = await render(makeHost(answer(false), snapshotOf('en', [], { total: 0 })), 'i18n', 'keys');
    expect(appHost.querySelector('.i18n-keys-empty')!.textContent!.trim()).toBe('No translations loaded yet.');
    await stop(true);
  });

  it('shows the selected key with the locale that answers, where it is used and Reveal in Elements per use', async () => {
    const host = makeHost(answer(false), snapshotOf('de'));
    const { appHost, stop } = await render(host, 'i18n', 'keys');
    (appHost.querySelectorAll('.i18n-key')[2] as HTMLButtonElement).click();
    await settle();
    expect(host.i18nUses).toHaveBeenCalledWith('forms.subtitle', 'translation');
    expect(appHost.querySelector('.i18n-answered')!.textContent).toBe('de falls back to en');
    expect(appHost.querySelector('.detail-name')!.textContent).toBe('forms.subtitle');
    expect([...appHost.querySelectorAll('.i18n-detail .facts dt')].map((dt) => dt.textContent)).toEqual(['en', 'de']);
    expect(appHost.querySelector('.i18n-detail .section h3')).toBeNull();
    const usesHeader = appHost.querySelector('.i18n-detail .section-header')!;
    expect(usesHeader.querySelector('.section-title')!.textContent).toBe('Used on page');
    expect(usesHeader.querySelector('.section-count')!.textContent).toBe('1');
    expect(usesHeader.getAttribute('aria-expanded')).toBe('true');
    expect(appHost.querySelector('.i18n-use')!.textContent).toBe('input.forms-name [title]');
    expect(appHost.querySelector('.detail-bar .nav-elements')).toBeNull();
    const reveal = appHost.querySelector('.i18n-uses .nav-elements') as HTMLButtonElement;
    expect(reveal.getAttribute('aria-label')).toBe('Reveal input.forms-name [title] in Elements');
    reveal.click();
    await settle();
    expect(host.revealI18nElement).toHaveBeenCalledWith(0);
    (appHost.querySelectorAll('.i18n-key')[0] as HTMLButtonElement).click();
    await settle();
    expect(appHost.querySelector('.i18n-answered')).toBeNull();
    await stop(true);
  });

  it('lists the config as a facts list', async () => {
    const { appHost, stop } = await render(makeHost(), 'i18n', 'config');
    expect([...appHost.querySelectorAll('.i18n-config dt, .i18n-config dd')].map((el) => el.textContent)).toEqual(['Language', 'en', 'Namespaces', 'not set']);
    expect(appHost.querySelectorAll('.i18n-toolbar .i18n-ns-picker, .i18n-toolbar .layer-chip')).toHaveLength(0);
    await stop(true);
  });
});

describe('i18n tab columns', () => {
  beforeEach(() => localStorage.clear());

  const handles = (head: Element) => [...head.querySelectorAll('[role="separator"]')].map((s) => s.getAttribute('aria-label'));
  const openMenu = async (root: Element, head: Element) => {
    head.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    await settle();
    return [...root.querySelectorAll<HTMLElement>('[role="menu"] [role^="menuitem"]')];
  };
  const itemStates = (items: HTMLElement[]) => items.map((i) => [i.textContent!.trim(), i.getAttribute('aria-disabled')]);

  it('Missing columns: resize handles, and Kind hidden from the header menu while Key stays', async () => {
    const { appHost, stop } = await render(makeHost(answer(false, [row('a')])));
    const head = appHost.querySelector('.i18n-missing-table thead')!;
    expect(handles(head)).toEqual(['Key column width', 'Namespace column width', 'Locale column width', 'Kind column width', 'Count column width']);
    const items = await openMenu(appHost, head);
    expect(itemStates(items)).toEqual([['Key', 'true'], ['Namespace', 'false'], ['Locale', 'false'], ['Kind', 'false'], ['Count', 'false'], ['Reset columns', null]]);
    items[3].click();
    await settle();
    expect(appHost.querySelector('.i18n-missing-body')!.classList.contains('col-hidden-kind')).toBe(true);
    expect(appHost.querySelectorAll('.i18n-missing-table .i18n-kind-cell').length).toBe(2);
    expect(JSON.parse(localStorage.getItem('au-devtools.columns.i18n-missing')!).h).toEqual(['kind']);
    await stop(true);
  });

  it('Not in the Key cell: each table has one Columns button, in its caption', async () => {
    const keys = await render(makeHost(), 'i18n', 'keys');
    expect(keys.appHost.querySelectorAll('.i18n-keys-table .i18n-key-cell column-menu').length).toBe(0);
    expect(keys.appHost.querySelectorAll('.i18n-keys-table column-menu').length).toBe(1);
    expect(keys.appHost.querySelectorAll('.i18n-keys-table caption column-menu').length).toBe(1);
    await keys.stop(true);
    const missing = await render(makeHost(answer(false, [row('a')])));
    expect(missing.appHost.querySelectorAll('.i18n-missing-table .i18n-key-cell column-menu').length).toBe(0);
    expect(missing.appHost.querySelectorAll('.i18n-missing-table column-menu').length).toBe(1);
    expect(missing.appHost.querySelectorAll('.i18n-missing-table caption column-menu').length).toBe(1);
    await missing.stop(true);
  });

  it('Keys locale columns: the menu lists Key, each loaded locale and Untranslated in (one namespace)', async () => {
    const { appHost, stop } = await render(makeHost(), 'i18n', 'keys');
    const head = appHost.querySelector('.i18n-keys-table thead')!;
    expect(handles(head)).toEqual(['Key column width', 'en column width', 'de column width', 'Untranslated in column width']);
    expect(itemStates(await openMenu(appHost, head))).toEqual([['Key', 'true'], ['en', 'false'], ['de', 'false'], ['Untranslated in', 'false'], ['Reset columns', null]]);
    await stop(true);
  });

  it.each([[900, false], [400, true]])('at %i px the Keys menu lists Untranslated in: %p', async (width, listed) => {
    const { appHost, stop } = await render(makeHost(), 'i18n', 'keys');
    Object.defineProperty(appHost.querySelector('.i18n-keys')!, 'clientWidth', { value: width });
    const entry = (await openMenu(appHost, appHost.querySelector('.i18n-keys-table thead')!)).find((item) => item.textContent!.trim() === 'Untranslated in');
    expect(!!entry).toBe(listed);
    entry?.click();
    await settle();
    expect(!!appHost.querySelector('.col-hidden-untranslated')).toBe(listed);
    await stop(true);
  });

  it('Hide a locale: no de header or cell is left and the en cells are unchanged', async () => {
    const { appHost, stop } = await render(makeHost(), 'i18n', 'keys');
    const items = await openMenu(appHost, appHost.querySelector('.i18n-keys-table thead')!);
    items[2].click();
    await settle();
    expect([...appHost.querySelectorAll('.i18n-keys-table thead th')].map((th) => th.textContent!.trim())).toEqual(['Key', 'en', 'Untranslated in']);
    expect(keyCells(appHost)[0]).toEqual(['forms.title', 'Forms', '']);
    expect(JSON.parse(localStorage.getItem('au-devtools.columns.i18n-keys')!).h).toEqual(['lng-de']);
    await stop(true);
  });

  it('Same locales keep the columns and the Key width; new locales build them again', async () => {
    const host = makeHost();
    const { appHost, tab, stop } = await render(host, 'i18n', 'keys');
    const before = tab().keysColumns;
    appHost.querySelector('.i18n-keys-table thead [role="separator"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    await settle();
    await tab().loadKeys();
    await settle();
    expect(tab().keysColumns === before).toBe(true);
    expect(appHost.querySelector<HTMLElement>('.i18n-keys-body')!.style.getPropertyValue('--col-key')).toMatch(/^\d+px$/);
    host.state.snapshot = snapshotOf('en', KEYS, { loaded: ['en', 'de', 'fr'] });
    await tab().loadKeys();
    await settle();
    expect(tab().keysColumns === before).toBe(false);
    expect(tab().keysColumns.columns.map((c) => c.id)).toEqual(['key', 'lng-en', 'lng-de', 'lng-fr', 'untranslated']);
    expect(tab().keysColumns.widths.key).toBeGreaterThan(0);
    await stop(true);
  });
});
