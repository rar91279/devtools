import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import path from 'path';
import { SELECTED_PANEL, SOURCES_SELECTION, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Open in Sources prefers the workspace file, then the source-mapped original, then the bundle.
// The workspace is the v2 fixture folder written into the temp profile's devtools.file_system_paths preference.

const js = JSON.stringify;
const FIXTURE = path.join(__dirname, '..', 'fixtures', 'aurelia-app');
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const LIVE = `document.querySelector('.sr-only[role="status"]')?.textContent.trim()`;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const click = (selector: string) => `(document.querySelector(${js(selector)}).click(), true)`;

async function openPanel(context: BrowserContext, port: string, url: string): Promise<{ app: Page; panel: Cdp }> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator('counter').first()).toBeVisible();
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  return { app, panel };
}

async function sourcesShows(port: string, file: RegExp): Promise<void> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
  await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION), { timeout: 15000 }).toMatch(file);
  devtools.close();
}

// Records the broken widget's binding error in the Timeline and opens its row in Sources
const OPEN_SITE = `[...document.querySelectorAll('#panel-timeline button')].find((b) => /^Open .+ in Sources$/.test(b.getAttribute('aria-label') ?? ''))`;
const BINDING_FRAME = `[...document.querySelectorAll('#panel-timeline ol.stack-trace li')].find((li) => li.querySelector('.stack-fn').textContent.includes('binding'))?.querySelector('button')`;

async function openErrorRow(app: Page, panel: Cdp, open = OPEN_SITE): Promise<void> {
  await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline button[aria-label="Start recording"]')`)).toBe(true);
  await panel.eval(click('#panel-timeline button[aria-label="Start recording"]'));
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline button[aria-label="Stop recording"]')`)).toBe(true);
  await app.locator('.break-widget input').click();
  const row = `[...document.querySelectorAll('#panel-timeline [role="option"]')].find((o) => o.textContent.includes('AUR0000: fixture failure'))`;
  await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${row}.click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${open}`)).toBe(true);
  await panel.eval(`(${open}.click(), true)`);
}

test.describe('Open in Sources prefers the original and the workspace file', () => {
  let context: BrowserContext;

  test.afterEach(async () => {
    await context.close();
  });

  test('a Timeline error row opens the source-mapped broken-widget.ts, not the bundle', async () => {
    let port: string;
    ({ context, port } = await launchWithDevTools());
    const { app, panel } = await openPanel(context, port, 'http://localhost:4192/');
    await openErrorRow(app, panel);
    await sourcesShows(port, /^http:\/\/localhost:4192\/src\/components\/broken-widget\.ts /);
    await expect.poll(() => panel.eval<string>(LIVE)).toMatch(/^Opened src\/components\/broken-widget\.ts:\d+ in Sources$/);
    panel.close();
  });

  test('a stack frame link in the Timeline detail opens the source-mapped broken-widget.ts', async () => {
    let port: string;
    ({ context, port } = await launchWithDevTools());
    const { app, panel } = await openPanel(context, port, 'http://localhost:4192/');
    await openErrorRow(app, panel, BINDING_FRAME);
    await sourcesShows(port, /^http:\/\/localhost:4192\/src\/components\/broken-widget\.ts /);
    await expect.poll(() => panel.eval<string>(LIVE)).toMatch(/^Opened src\/components\/broken-widget\.ts:\d+ in Sources$/);
    panel.close();
  });

  test('the Profiler Ranked detail opens the counter class in Sources', async () => {
    let port: string;
    ({ context, port } = await launchWithDevTools());
    const { app, panel } = await openPanel(context, port, 'http://localhost:4192/');
    await panel.eval(`(${VM}.activeTab = 'profiler', true)`);
    const record = `document.querySelector('#panel-profiler .record-btn')`;
    await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
    await panel.eval(`(${record}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('true');
    await app.locator('counter button.increment').first().click();
    await panel.eval(`(${record}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-profiler [aria-label="Waterfall"]')`), { timeout: 10000 }).toBe(true);
    await panel.eval(`([...document.querySelectorAll('#panel-profiler button')].find((b) => b.textContent.trim() === 'Ranked').click(), true)`);
    const instances = `[...document.querySelectorAll('#panel-profiler .profiler-toolbar button')].find((b) => b.textContent.trim() === 'By instance')`;
    await expect.poll(() => panel.eval<boolean>(`!!${instances}`)).toBe(true);
    await panel.eval(`(${instances}.click(), true)`);
    const bar = `[...document.querySelectorAll('#panel-profiler [aria-label="Ranked components"] [role="option"]')].find((b) => /^counter(,|$)/.test(b.getAttribute('aria-label')))`;
    await expect.poll(() => panel.eval<boolean>(`!!${bar}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${bar}.dispatchEvent(new MouseEvent('click', { bubbles: true })), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-profiler button[aria-label="Open counter in Sources"]')`)).toBe(true);
    await panel.eval(click('#panel-profiler button[aria-label="Open counter in Sources"]'));
    await sourcesShows(port, /\/src\/components\/counter\.ts /);
    panel.close();
  });

  test('with the project folder in Sources > Workspace, the inspector and an error row open the file on disk', async () => {
    let port: string;
    ({ context, port } = await launchWithDevTools({ preferences: { devtools: { file_system_paths: { [FIXTURE]: '' } } } }));
    const { app, panel } = await openPanel(context, port, 'http://localhost:4192/');
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<number>(`(async () => {
      const W = await import('./models/workspace/workspace.js');
      return W.Workspace.WorkspaceImpl.instance().uiSourceCodes().filter((c) => c.url().startsWith('file://') && c.url().includes('/aurelia-app/src/')).length;
    })()`), { timeout: 15000, message: 'the folder from devtools.file_system_paths never loaded: the preference format may have changed' }).toBeGreaterThan(0);
    devtools.close();

    await expect.poll(() => panel.eval<string>(COMPONENT_ID('user-card')), { timeout: 10000 }).toBeTruthy();
    const id = await panel.eval<string>(COMPONENT_ID('user-card'));
    await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
    const open = `${INSPECTOR} button[aria-label="Open in Sources"]`;
    await expect.poll(() => panel.eval<boolean>(`document.querySelector(${js(open)})?.getAttribute("aria-disabled") === null`)).toBe(true);
    await panel.eval(click(open));
    await sourcesShows(port, /^file:\/\/\/.*\/aurelia-app\/src\/components\/user-card\.ts /);
    panel.close();

    const shown = await showPanel(port, 'Aurelia', '/panel.html');
    await openErrorRow(app, shown);
    await sourcesShows(port, /^file:\/\/\/.*\/aurelia-app\/src\/components\/broken-widget\.ts /);
    shown.close();
  });

  test('Aurelia 1: the message-log subscriber opens message-log.js from the webpack source map', async () => {
    let port: string;
    ({ context, port } = await launchWithDevTools());
    const { app, panel } = await openPanel(context, port, 'http://localhost:4175/');
    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();
    const row = `[...document.querySelectorAll('#panel-messaging [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith('counter:changed,'))`;
    await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'subscribers', true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${row}.click(), true)`);
    const listener = `[...document.querySelectorAll('#panel-messaging .messaging-listeners [role="option"]')].find((o) => o.textContent.includes('onCounterChanged'))`;
    await expect.poll(() => panel.eval<boolean>(`!!${listener}`)).toBe(true);
    await panel.eval(`(${listener}.click(), true)`);
    const open = `document.querySelector('#panel-messaging .messaging-subscriber-detail .detail-actions button[aria-keyshortcuts="Alt+O"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${open} && ${open}.getAttribute('aria-disabled') !== 'true'`)).toBe(true);
    await panel.eval(`(${open}.click(), true)`);
    await sourcesShows(port, /^webpack:\/\/[^/]*\/src\/components\/message-log\.js /);
    panel.close();
  });
});
