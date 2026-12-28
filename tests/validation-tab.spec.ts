import { afterEach, describe, it, expect, jest, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { ValidationTab } from '@/panel/tabs/validation-tab';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { SplitPane } from '@/sidebar/components/split-pane';
import { NavAction } from '@/sidebar/components/nav-action';
import { PREF_HIDE_KEYS, writePref } from '@/sidebar/preferences';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { ValidationControllerRow, ValidationSnapshot } from '@/shared/types';
import { defineElement, enterAndLeave, useButtonKeys } from './helpers';

useButtonKeys();

const TabElement = await defineElement('validation-tab', ValidationTab, 'src/panel/tabs/validation-tab.html');
const deps = [
  await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  await defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
  await defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  await defineElement('nav-action', NavAction, 'src/sidebar/components/nav-action.html'),
];

const controller = (componentId: string, component: string, property: string, extra: Partial<ValidationControllerRow> = {}): ValidationControllerRow => ({
  id: `${componentId}:${property}`,
  componentId,
  component,
  property,
  trigger: 'focusout',
  renderers: ['validation-container'],
  fieldCount: 1,
  fields: [{ n: 0, property: 'name', element: 'input.forms-name', trigger: 'focusout', rules: 'required' }],
  objects: [],
  rules: [{ property: 'name', rule: 'required', sequence: 1, tag: '', when: false }],
  errors: [],
  validated: true,
  ...extra,
});
const FORMS = controller('aui-3', 'forms-page', 'validation');
const snapshotOf = (controllers: ValidationControllerRow[] = [FORMS], extra: Partial<ValidationSnapshot> = {}): ValidationSnapshot => ({ version: 2, controllers, more: 0, orphans: [], ...extra });

function makeHost(snapshot = snapshotOf()) {
  const state = { snapshot, changed: false };
  return {
    state,
    validationSnapshot: mock(async () => state.snapshot),
    validationChanged: mock(async () => state.changed),
    validationRun: mock(async (_id: string, _action: string) => true as const),
    revealValidationElement: mock(async (_n: number) => true as const),
  };
}

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host = makeHost(), activeTab = 'validation') {
  let treeListener = () => {};
  const shell = { activeTab, settingsOpen: false, validationTab: null as ValidationTab | null, onPageNavigated: () => () => {}, onTreeChanged: (fn: () => void) => ((treeListener = fn), () => {}), selectComponent: mock((_id: string) => {}) };
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class { tab = TabElement; shell = shell; },
    [TabElement, ...deps, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
  );
  await fixture.startPromise;
  await settle();
  return Object.assign(fixture, { host, shell, tab: () => shell.validationTab!, treeChanged: () => treeListener() });
}

const button = (root: Element, text: string) => [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === text) as HTMLButtonElement | undefined;
const rows = (root: Element, table: string) => [...root.querySelectorAll(`${table} tbody tr`)].map((tr) => [...tr.children].map((td) => td.textContent!.trim()));

describe('Validation tab', () => {
  it('reads nothing from the page until the tab is shown', async () => {
    const { host, tab, stop } = await render(makeHost(), 'components');
    expect(host.validationSnapshot).not.toHaveBeenCalled();
    tab().onTabActive(true);
    await settle();
    expect(host.validationSnapshot).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('lists the controllers and selects the first, with its trigger, renderers, fields and rules', async () => {
    const { appHost, tab, stop } = await render();
    expect(rows(appHost, '.validation-list')).toEqual([['forms-page.validation', '1', '0']]);
    expect(tab().selectedId).toBe('aui-3:validation');
    expect([...appHost.querySelectorAll('.validation-detail .facts > *')].map((el) => el.textContent!.trim())).toEqual(['Default trigger', 'focusout', 'Renderers', 'validation-container']);
    expect(rows(appHost, '.validation-fields')).toEqual([['name', 'input.forms-name', 'focusout', 'required', '']]);
    expect(appHost.querySelector('.validation-rules')).toBeNull();
    (appHost.querySelector('.section[aria-label="Rules"] .section-header') as HTMLButtonElement).click();
    await settle();
    expect(rows(appHost, '.validation-rules')).toEqual([['name', '1. required', '', '']]);
    expect(appHost.querySelector('.validation-objects')).toBeNull();
    expect(appHost.querySelector('.validation-no-errors')!.textContent!.trim()).toBe('No errors.');
    expect([...appHost.querySelectorAll('.validation-detail .section')].map((el) => [el.getAttribute('aria-label'), el.querySelector('.section-count')?.textContent ?? null])).toEqual([['Errors', null], ['Fields', '1'], ['Rules', '1']]);
    expect(tab().statusItems).toEqual([]);
    await stop(true);
  });

  it.each<[string, Partial<ValidationControllerRow>, string]>([
    ['rules and no result', {}, 'Not validated yet.'],
    ['rules only at its field', { rules: [] }, 'Not validated yet.'],
    ['rules only at an added object', { rules: [], fields: [], objects: [{ name: 'Order', rules: 2 }] }, 'Not validated yet.'],
    ['no rules', { rules: [], fields: [] }, 'No errors reported.'],
    ['only rules with a condition', { rules: [{ property: 'name', rule: 'email', sequence: 1, tag: '', when: true }] }, 'No errors reported.'],
  ])('says for a controller with %s and no result what is known, and shows no count', async (_name, extra, text) => {
    const { appHost, stop } = await render(makeHost(snapshotOf([controller('aui-3', 'forms-page', 'validation', { validated: false, ...extra })])));
    expect(appHost.querySelector('.validation-no-errors')!.textContent!.trim()).toBe(text);
    expect(appHost.querySelector('.section[aria-label="Errors"] .section-count')).toBeNull();
    expect(rows(appHost, '.validation-list')).toEqual([['forms-page.validation', '1', '']]);
    await stop(true);
  });

  it('warns on Aurelia 1 when the selected controller has no renderer', async () => {
    const { appHost, stop } = await render(makeHost(snapshotOf([controller('aui-3', 'plugin-demo', 'controller', { renderers: [] })], { version: 1 })));
    const dd = appHost.querySelector('.validation-detail .facts dd:last-child')!;
    expect([dd.textContent!.trim(), dd.classList.contains('validation-warn')]).toEqual(['none: errors are not shown on the page', true]);
    await stop(true);
  });

  it('keeps the plain fact on Aurelia 2 when the selected controller has no renderer', async () => {
    const { appHost, stop } = await render(makeHost(snapshotOf([controller('aui-3', 'forms-page', 'validation', { renderers: [] })])));
    const dd = appHost.querySelector('.validation-detail .facts dd:last-child')!;
    expect([dd.textContent!.trim(), dd.classList.contains('validation-warn')]).toEqual(['none', false]);
    await stop(true);
  });

  it('validates and resets the selected controller, then reads the page again', async () => {
    const host = makeHost();
    const { appHost, stop } = await render(host);
    host.state.snapshot = snapshotOf([controller('aui-3', 'forms-page', 'validation', { errors: [{ property: 'name', message: 'Name is required.', rule: 'required', value: '""' }] })]);
    button(appHost, 'Validate')!.click();
    await settle();
    expect(host.validationRun).toHaveBeenCalledWith('aui-3:validation', 'validate');
    expect(rows(appHost, '.validation-errors')).toEqual([['name', 'Name is required.', '""', '']]);
    expect(rows(appHost, '.validation-list')).toEqual([['forms-page.validation', '1', '1']]);
    button(appHost, 'Reset')!.click();
    await settle();
    expect(host.validationRun).toHaveBeenCalledWith('aui-3:validation', 'reset');
    await stop(true);
  });

  it('is a listbox: one Tab stop, Down selects and shows the next controller', async () => {
    const { appHost, tab, stop } = await render(makeHost(snapshotOf([FORMS, controller('aui-7', 'sign-up', 'rules')])));
    const list = appHost.querySelector('.validation-list tbody')!;
    expect(list.getAttribute('role')).toBe('listbox');
    const options = () => [...list.querySelectorAll('[role="option"]')];
    expect(options().map((o) => o.getAttribute('tabindex'))).toEqual(['0', '-1']);
    options()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle();
    expect(tab().selectedId).toBe('aui-7:rules');
    expect(options().map((o) => o.getAttribute('tabindex'))).toEqual(['-1', '0']);
    expect(appHost.querySelector('.detail-name')!.textContent).toBe('sign-up.rules');
    await stop(true);
  });

  it('goes into the detail with Enter and back with Esc', async () => {
    const { appHost, stop } = await render();
    expect(await enterAndLeave(appHost.querySelector<HTMLElement>('.validation-list [role="option"]')!, appHost.querySelector('.validation-detail')!)).toEqual([true, true]);
    await stop(true);
  });

  it('leads the detail with a way back to the component in Components', async () => {
    const { appHost, shell, stop } = await render();
    const head = appHost.querySelector('.detail-bar')!;
    expect([...head.querySelectorAll('button')].map((b) => b.textContent!.trim())).toEqual(['Select in Components', 'Validate', 'Reset']);
    const select = button(head, 'Select in Components')!;
    expect([select.getAttribute('aria-label'), select.title]).toEqual(['Select in Components: forms-page', 'Select forms-page in Components (Alt+C)']);
    select.click();
    expect(shell.selectComponent).toHaveBeenCalledWith('aui-3');
    await stop(true);
  });

  it('puts Errors first and open in collapsible sections, Rules closed, and reveals an error field', async () => {
    const host = makeHost(snapshotOf([controller('aui-3', 'forms-page', 'validation', { errors: [{ property: 'name', message: 'Name is required.', rule: 'required', value: '""' }, { property: 'other', message: 'Bad.', rule: 'x' }] })]));
    const { appHost, stop } = await render(host);
    const detail = appHost.querySelector('.validation-detail')!;
    expect(detail.querySelector('.section h3')).toBeNull();
    const fieldHeads = [...detail.querySelectorAll('.validation-fields thead th')];
    expect(fieldHeads.map((th) => th.textContent)).toEqual(['Property', 'Element', 'Trigger', 'Rules', 'Elements']);
    const headers = [...detail.querySelectorAll('.section-header')];
    expect(headers.map((h) => [h.querySelector('.section-title')!.textContent, h.querySelector('.section-count')?.textContent ?? '', h.getAttribute('aria-expanded')])).toEqual([
      ['Errors', '2', 'true'], ['Fields', '1', 'true'], ['Rules', '1', 'false'],
    ]);
    const reveals = [...detail.querySelectorAll('.validation-errors tbody tr')].map((tr) => !!tr.querySelector('.nav-elements'));
    expect(reveals).toEqual([true, false]);
    (detail.querySelector('.validation-errors .nav-elements') as HTMLButtonElement).click();
    await settle();
    expect(host.revealValidationElement).toHaveBeenCalledWith(0);
    await stop(true);
  });

  it('hides the value of a hidden name and a preview with a hidden key, by the setting of the moment', async () => {
    const errors = [['password', '"hunter2"'], ['user.token', '"abc"'], ['card', '{pin: 1}'], ['login', '{password: "x"}'], ['note', '"{password: x}"'], ['total', undefined], ['secret', undefined]]
      .map(([property, value]) => ({ property: property!, message: 'Wrong.', rule: 'custom', value }));
    const { appHost, tab, stop } = await render(makeHost(snapshotOf([controller('aui-3', 'forms-page', 'validation', { errors })])));
    const values = () => rows(appHost, '.validation-errors').map((row) => row[2]);
    expect([...appHost.querySelectorAll('.validation-errors thead th')].map((th) => th.textContent)).toEqual(['Property', 'Message', 'Value', 'Elements']);
    expect(values()).toEqual(['[hidden]', '[hidden]', '{pin: 1}', '[hidden]', '"{password: x}"', '', '']);
    try {
      writePref(PREF_HIDE_KEYS, 'pin');
      tab().onTabActive(false);
      tab().onTabActive(true);
      await settle();
      expect(values()).toEqual(['"hunter2"', '"abc"', '[hidden]', '{password: "x"}', '"{password: x}"', '', '']);
    } finally {
      localStorage.removeItem(PREF_HIDE_KEYS);
    }
    await stop(true);
  });

  it('reveals a field in Elements', async () => {
    const { host, appHost, stop } = await render();
    (appHost.querySelector('.validation-fields tbody td:last-child button') as HTMLButtonElement).click();
    await settle();
    expect(host.revealValidationElement).toHaveBeenCalledWith(0);
    await stop(true);
  });

  it('names the v2 way to create a controller when there is none', async () => {
    const { appHost, tab, stop } = await render(makeHost(snapshotOf([])));
    expect(appHost.querySelector('.validation-empty')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('No validation controller on this page. Controllers appear when a component creates one with newInstanceForScope(IValidationController).');
    expect(tab().statusItems).toEqual([]);
    await stop(true);
  });

  it('names the v1 way on Aurelia 1', async () => {
    const { appHost, stop } = await render(makeHost(snapshotOf([], { version: 1 })));
    expect(appHost.querySelector('.validation-empty')!.textContent).toContain('NewInstance.of(ValidationController)');
    await stop(true);
  });

  it('names the fields with & validate that no controller sees, and shows the first in Elements', async () => {
    const host = makeHost(snapshotOf([FORMS], { orphans: [{ n: 1, element: 'input.signup-email', component: 'sign-up' }] }));
    const { appHost, stop } = await render(host);
    const notice = appHost.querySelector('.validation-orphans')!;
    expect(notice.querySelector('.notice-title')!.textContent!.trim()).toBe('1 field has & validate but no controller');
    expect(notice.textContent).toContain('input.signup-email in sign-up');
    expect(notice.textContent).toContain('newInstanceForScope(IValidationController)');
    const reveal = button(notice, 'Elements')!;
    expect(reveal.title).toBe('Reveal the first of these fields in Elements');
    reveal.click();
    await settle();
    expect(host.revealValidationElement).toHaveBeenCalledWith(1);
    await stop(true);
  });

  it('shows the error of a failed read with Retry', async () => {
    const host = makeHost();
    host.validationSnapshot.mockImplementation(async () => ({ error: 'Could not load the page script for this tab' }) as never);
    const { appHost, stop } = await render(host);
    expect(appHost.textContent).toContain('Could not load the page script for this tab');
    await stop(true);
  });

  it('selects the first controller of a component asked for from the inspector', async () => {
    const other = controller('aui-7', 'sign-up', 'rules');
    const { tab, appHost, stop } = await render(makeHost(snapshotOf([FORMS, other, controller('aui-7', 'sign-up', 'second')])));
    await tab().showController('aui-7');
    await settle();
    expect(tab().selectedId).toBe('aui-7:rules');
    expect(appHost.querySelector('.validation-list tr.selected')!.textContent).toContain('sign-up.rules');
    await stop(true);
  });

  it('says how many controllers are past the cap', async () => {
    const { tab, stop } = await render(makeHost(snapshotOf([FORMS], { more: 4 })));
    expect(tab().statusItems).toEqual(['and 4 more']);
    await stop(true);
  });
});

describe('Validation tab follows the page', () => {
  afterEach(() => jest.useRealTimers());

  const withError = () => snapshotOf([controller('aui-3', 'forms-page', 'validation', { errors: [{ property: 'name', message: 'Name is required.', rule: 'required', value: '""' }] })]);

  it('reads again once the page has other errors, and keeps the focus in the Fields table', async () => {
    jest.useFakeTimers();
    const { host, appHost, stop } = await render();
    const reveal = appHost.querySelector('.validation-fields .nav-elements') as HTMLButtonElement;
    reveal.focus();
    jest.advanceTimersByTime(1000);
    await settle();
    expect(host.validationChanged).toHaveBeenCalledTimes(1);
    expect(host.validationSnapshot).toHaveBeenCalledTimes(1);
    host.state.snapshot = withError();
    host.state.changed = true;
    jest.advanceTimersByTime(1000);
    await settle();
    expect(rows(appHost, '.validation-errors')).toEqual([['name', 'Name is required.', '""', '']]);
    expect(document.activeElement === reveal).toBe(true);
    await stop(true);
  });

  it('asks the page nothing while another tab is shown', async () => {
    jest.useFakeTimers();
    const { host, tab, treeChanged, stop } = await render();
    treeChanged();
    tab().onTabActive(false);
    treeChanged();
    jest.advanceTimersByTime(5000);
    await settle();
    expect(host.validationChanged).not.toHaveBeenCalled();
    expect(host.validationSnapshot).toHaveBeenCalledTimes(1);
    tab().onTabActive(true);
    await settle();
    expect(host.validationSnapshot).toHaveBeenCalledTimes(2);
    await stop(true);
    jest.advanceTimersByTime(5000);
    expect(host.validationChanged).not.toHaveBeenCalled();
  });

  it('reads once for a burst of component tree changes, so a form that opens later is listed', async () => {
    jest.useFakeTimers();
    const { host, appHost, treeChanged, stop } = await render(makeHost(snapshotOf([])));
    host.state.snapshot = withError();
    treeChanged();
    treeChanged();
    jest.advanceTimersByTime(300);
    await settle();
    expect(host.validationSnapshot).toHaveBeenCalledTimes(2);
    expect(rows(appHost, '.validation-list')).toEqual([['forms-page.validation', '1', '1']]);
    await stop(true);
  });

  it('keeps the focus in the Errors table when a tree change brings the same data', async () => {
    jest.useFakeTimers();
    const { host, appHost, treeChanged, stop } = await render(makeHost(withError()));
    const reveal = appHost.querySelector('.validation-errors .nav-elements') as HTMLButtonElement;
    reveal.focus();
    host.state.snapshot = withError();
    treeChanged();
    jest.advanceTimersByTime(300);
    await settle();
    expect(host.validationSnapshot).toHaveBeenCalledTimes(2);
    expect(reveal.isConnected && document.activeElement === reveal).toBe(true);
    await stop(true);
  });

  it('drops the note about a gone element with the next read', async () => {
    const host = makeHost();
    host.revealValidationElement.mockImplementation(async () => false as never);
    const { tab, stop } = await render(host);
    await tab().reveal(0);
    expect(tab().revealNote).toContain('no longer on the page');
    await tab().refresh();
    expect(tab().revealNote).toBe('');
    await stop(true);
  });
});
