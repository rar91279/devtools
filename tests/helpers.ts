import { afterAll, beforeAll, mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { EventAggregator } from '@aurelia/kernel';
import { ListenerBinding } from '@aurelia/runtime-html';
import { NO_SOURCE_MAP, type Located } from '../src/sidebar/source-locator';
import { SourceSites } from '../src/sidebar/source-sites';
import type { SourceSite } from '../src/shared/types';
export const nextTick = () => new Promise(res => setTimeout(res, 0));

/** A pipeline as aurelia-router runs it: each step gets the next one, and the last answer is its result */
export const v1Pipeline = (steps: Array<(instruction: unknown, next: () => unknown) => unknown>) => ({
  steps,
  async run(instruction: unknown) {
    let index = -1;
    const next = (): unknown => (++index < this.steps.length ? this.steps[index](instruction, next) : { completed: true });
    return next();
  },
});

/** Waits for a state that a timer brings, however slow the computer is */
export async function until(reached: () => boolean): Promise<void> {
  while (!reached()) await nextTick();
}

export function stubPlatform() {
  return {
    queueMicrotask: (cb: Function) => setTimeout(cb as any, 0)
  } as any;
}

export function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    sites: stubSites(),
    getAllComponents: mock().mockResolvedValue({ tree: [], flat: [] }),
    getErrors: mock().mockResolvedValue([]),
    getPendingActivation: mock().mockResolvedValue(false),
    getPlugins: mock().mockResolvedValue([]),
    getPluginPanels: mock().mockResolvedValue([]),
    getPluginSections: mock().mockResolvedValue([]),
    runPluginAction: mock().mockResolvedValue({ ok: true }),
    editPluginValue: mock().mockResolvedValue({ ok: true }),
    configureTimeline: mock().mockResolvedValue({ recording: false, layers: ['events', 'event-bus', 'navigation'], bufferSize: 500 }),
    getTimeline: mock().mockResolvedValue({ rows: [], dropped: 0, config: { recording: false, layers: ['events', 'event-bus', 'navigation'], bufferSize: 500 } }),
    clearTimeline: mock().mockResolvedValue(true),
    highlightComponent: mock(),
    unhighlightComponent: mock(),
    startPicker: mock().mockResolvedValue(true),
    stopPicker: mock(),
    highlight: mock().mockResolvedValue(true),
    openInSources: mock().mockResolvedValue(true),
    readShownValues: mock().mockResolvedValue(null),
    refreshSelectedComponent: mock().mockResolvedValue(null),
    checkComponentTreeChanges: mock().mockResolvedValue(false),
    attach: mock(),
    revealInElements: mock().mockResolvedValue(true),
    ...overrides
  };
}

/** The sites of a debug host whose page has no source maps, unless `located` says otherwise */
export const stubSites = (located: (site: SourceSite) => Located | Promise<Located> = () => ({ error: `${NO_SOURCE_MAP} it` })) => new SourceSites(async (site) => located(site));

/** A site as it shows once `line` of the original `file` is known */
export const original = (file: string, line: number): Located => ({ file: { relative: file }, url: `http://localhost/${file}`, line, column: 1 });

/** A page has one hook, but every install of a test run shares Aurelia's classes: ends the hooks before, so the next one gets the events */
export function endEarlierHooks(): void {
  window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window as any }));
  for (const { prototype } of [ListenerBinding, EventAggregator]) (prototype as any)[Symbol.for('au-devtools:timeline')]?.clear();
}

let freshSeq = 0;
/** Stand-in for jest.resetModules(): a unique query makes bun evaluate the module (not its deps) again. */
export const importFresh = <T = any>(path: string): Promise<T> => import(`${path}?fresh=${++freshSeq}`);

/** Pairs a view model with its template the way the Vite conventions plugin does at build time; templates using nav-action, cause-text, more-menu, column-handle, column-menu, flow-steps, search-row, entry-detail, detail-head or marked-text get them as dependencies, as main.ts registers them globally. */
export async function defineElement<T extends new (...args: any[]) => any>(name: string, type: T, templatePath: string) {
  const { CustomElement } = await import('aurelia');
  const { readFileSync } = await import('node:fs');
  const { resolve } = await import('node:path');
  const template = readFileSync(resolve(__dirname, '..', templatePath), 'utf8');
  const dependencies = ['nav-action', 'cause-text', 'more-menu', 'column-handle', 'column-menu', 'flow-steps', 'search-row', 'entry-detail', 'detail-head'].filter((tag) => tag !== name && template.includes(`<${tag}`));
  const elements = await Promise.all(dependencies.map(sharedElement));
  if (template.includes('marked-text=')) elements.push((await import('../src/sidebar/components/marked-text')).MarkedText);
  return CustomElement.define({ name, template, dependencies: elements }, type);
}

const shared = new Map<string, any>();
async function sharedElement(tag: string): Promise<any> {
  if (shared.has(tag)) return shared.get(tag);
  const [path, type] = {
    'nav-action': ['src/sidebar/components/nav-action', 'NavAction'],
    'cause-text': ['src/sidebar/components/cause-text', 'CauseText'],
    'more-menu': ['src/sidebar/components/more-menu', 'MoreMenu'],
    'column-handle': ['src/panel/column-handle', 'ColumnHandle'],
    'column-menu': ['src/panel/column-menu', 'ColumnMenu'],
    'search-row': ['src/sidebar/components/search-row', 'SearchRow'],
    'entry-detail': ['src/panel/entry-detail', 'EntryDetail'],
    'detail-head': ['src/panel/detail-head', 'DetailHead'],
    'flow-steps': ['src/sidebar/components/flow-steps', 'FlowSteps'],
  }[tag]!;
  const element = await defineElement(tag, (await import(`../${path}`))[type], `${path}.html`);
  shared.set(tag, element);
  return element;
}

/** The shell's part of the keyboard, for views a spec file renders without it: the keys press the shown buttons. */
export function useButtonKeys(): void {
  let onKeydown: (event: KeyboardEvent) => void;
  beforeAll(async () => {
    onKeydown = (await import('../src/sidebar/button-keys')).pressKeyButton;
    window.addEventListener('keydown', onKeydown, true);
  });
  afterAll(() => window.removeEventListener('keydown', onKeydown, true));
}

export const controlNames = (root: ParentNode, selector: string): string[] =>
  [...root.querySelectorAll(selector)].flatMap((toolbar) =>
    [...toolbar.querySelectorAll<HTMLElement>('button, input, select')].map(
      (control) => control.getAttribute('aria-label') ?? (control.tagName === 'SELECT' ? 'select' : control.textContent!.replace(/\s+/g, ' ').trim())
    )
  );

/** The shared component styles as the bundler sees them: `sidebar-app.css` with its `@import`s inlined. */
export function readSharedStyles(): string {
  const entry = resolve(__dirname, '../src/sidebar/sidebar-app.css');
  return readFileSync(entry, 'utf8').replace(/@import '([^']+)';/g, (_, file: string) => readFileSync(resolve(dirname(entry), file), 'utf8'));
}

export interface ColumnsCase {
  table: string;
  header: string;
  container: string;
  rows: string;
  labels: string[];
  handles: string[];
  main: string;
  hide: string;
  hideId: string;
}

/** Types into the labelled search and presses the key before the typing pause ends; answers with the text of what has the focus then. */
export async function typeAndPress(root: HTMLElement, label: string, text: string, key: string): Promise<string> {
  document.body.append(root);
  const input = root.querySelector<HTMLInputElement>(`.search-field[aria-label="${label}"]`)!;
  input.focus();
  input.value = text;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve));
  const active = document.activeElement!;
  return active === input ? 'search' : (active.getAttribute('aria-label') ?? active.textContent!).replace(/\s+/g, ' ').trim();
}

/** Drives a panel table header built on TableColumns: labels, handles, a keyboard resize that keeps the rows, and hiding a column from the header context menu. */
export async function checkColumns(root: ParentNode, c: ColumnsCase, settle: () => Promise<void>): Promise<void> {
  const { expect } = await import('bun:test');
  const header = root.querySelector(c.header)!;
  const container = root.querySelector<HTMLElement>(c.container)!;
  expect([...header.querySelectorAll('[aria-hidden="true"]')].map((s) => s.textContent!.trim()).filter(Boolean)).toEqual(c.labels);
  const handles = [...header.querySelectorAll('[role="separator"]')];
  expect(handles.map((s) => s.getAttribute('aria-label'))).toEqual(c.handles.map((label) => `${label} column width`));
  const firstRow = root.querySelector<HTMLElement>(c.rows)!;
  firstRow.dataset.kept = 'yes';
  handles[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
  await settle();
  expect(container.getAttribute('style')).toMatch(/--col-[\w-]+: 32px/);
  expect(root.querySelector<HTMLElement>(c.rows)!.dataset.kept).toBe('yes');

  header.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
  await settle();
  const items = [...header.querySelectorAll<HTMLElement>('[role="menu"] [role^="menuitem"]')];
  expect(items.map((i) => [i.textContent!.trim(), i.getAttribute('aria-disabled')])).toEqual([
    ...c.labels.map((label) => [label, String(label === c.main)]),
    ['Reset columns', null],
  ]);
  items[c.labels.indexOf(c.hide)].click();
  await settle();
  expect(container.classList.contains(`col-hidden-${c.hideId}`)).toBe(true);
  const saved = JSON.parse(localStorage.getItem(`au-devtools.columns.${c.table}`)!);
  expect(saved.h).toEqual([c.hideId]);
  expect(Object.values(saved.w)).toEqual([32]);
}

/** Presses Enter on a list row, then Esc: whether the focus was in the detail, then back on the row */
export async function enterAndLeave(row: HTMLElement, detail: Element): Promise<boolean[]> {
  const press = async (key: string) => {
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    for (let i = 0; i < 5; i++) await new Promise((resolve) => setTimeout(resolve));
  };
  if (!row.isConnected) document.body.append(row.getRootNode());
  row.focus();
  await press('Enter');
  const entered = detail.contains(document.activeElement);
  await press('Escape');
  return [entered, document.activeElement === row];
}
