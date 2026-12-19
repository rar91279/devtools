import { describe, it, expect, mock, jest } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { I18nTab, POLL_MS } from '@/panel/tabs/i18n-tab';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { I18nMissingAnswer, I18nMissingRow } from '@/shared/types';
import { defineElement } from './helpers';

const TabElement = await defineElement('i18n-tab', I18nTab, 'src/panel/tabs/i18n-tab.html');
const deps = [
  await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  await defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
];

const row = (key: string, kind = 'missing'): I18nMissingRow => ({ key, ns: 'translation', locale: 'en', kind, count: 1 });
const answer = (recording: boolean, rows: I18nMissingRow[] = [], more = 0, moreCapped = false): I18nMissingAnswer => ({ recording, rows, more, moreCapped });

function makeHost(missing = answer(false)) {
  const state = { missing };
  return {
    state,
    i18nLocales: mock(async () => ({ locale: 'en', locales: ['en', 'de'] })),
    i18nMissing: mock(async () => state.missing),
    i18nRecord: mock(async (on: boolean) => (state.missing = { ...state.missing, recording: on })),
    i18nClear: mock(async () => (state.missing = { ...state.missing, rows: [], more: 0 })),
    i18nRetranslate: mock(async () => true),
    i18nSetLocale: mock(async (_locale: string) => true),
  };
}

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host = makeHost(), activeTab = 'i18n') {
  const shell = { activeTab, settingsOpen: false, i18nTab: null as I18nTab | null, onPageNavigated: () => () => {} };
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class { tab = TabElement; shell = shell; },
    [TabElement, ...deps, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
  );
  await fixture.startPromise;
  await settle();
  return Object.assign(fixture, { host, shell, tab: () => shell.i18nTab! });
}

const button = (root: Element, text: string) => [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === text) as HTMLButtonElement | undefined;
const cells = (root: Element) => [...root.querySelectorAll('.i18n-missing-table tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent!.trim()));

describe('i18n tab Missing view', () => {
  it('reads nothing from the page until the tab is shown', async () => {
    const { host, tab, appHost, stop } = await render(makeHost(), 'components');
    expect(host.i18nLocales).not.toHaveBeenCalled();
    expect(host.i18nMissing).not.toHaveBeenCalled();
    tab().onTabActive(true);
    await settle();
    expect(host.i18nMissing).toHaveBeenCalledTimes(1);
    expect(appHost.querySelector('.i18n-missing-empty')!.textContent!.trim()).toBe('Not recording. Record, then use the page or Re-translate page.');
    await stop(true);
  });

  it('records, re-translates only while recording, and says when nothing is recorded yet', async () => {
    const { host, appHost, tab, stop } = await render();
    expect(button(appHost, 'Re-translate page')!.disabled).toBe(true);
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
    expect(appHost.querySelector('.i18n-more')!.textContent).toBe('and at least 1000 more');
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
    host.i18nLocales.mockImplementation(async () => ({ error: 'Could not load the page script for this tab' }) as any);
    const { appHost, stop } = await render(host);
    expect(appHost.querySelector('.notice-title, .notice')!.textContent).toContain('Could not load the page script for this tab');
    expect(button(appHost, 'Retry')).toBeDefined();
    await stop(true);
  });
});
