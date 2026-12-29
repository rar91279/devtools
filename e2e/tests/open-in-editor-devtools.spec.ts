import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import http from 'node:http';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { connectSidebar, inspectInElements, launchWithDevTools, openInternals, openPanelReady, realKey, type Cdp } from '../helpers/devtools-cdp';
import { countTreeChanges, waitForRow } from '../helpers/row-wait';

// Open in editor in real DevTools: the panel finds the page code through getResources and the fixture's
// source maps, then requests the Custom URL; a local server stands in for the editor.

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const MENU_ITEM = (text: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} [role="menuitem"]`)})].find((el) => el.textContent.trim() === ${js(text)})`;
const ROUTE = (label: string) => `[...document.querySelectorAll('#panel-router [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${js(label + ',')}))`;
const CHANNEL = (name: string) => `[...document.querySelectorAll('#panel-messaging [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${js(name + ',')}))`;
const FIRST_LISTENER = `document.querySelector('#panel-messaging .messaging-listeners [role="option"]')`;
const MESSAGING_EDITOR = `document.querySelector('#panel-messaging .messaging-subscriber-detail .detail-actions .nav-editor')`;
const FIXTURE_V2 = path.join(__dirname, '..', 'fixtures', 'aurelia-app');
const FIXTURE_V1 = path.join(__dirname, '..', 'fixtures', 'aurelia1-app');
const FROM_DEV_SERVER = '(project folder from your dev server)';
const LIVE = `document.querySelector('.sr-only[role="status"]')?.textContent.trim()`;
const EDITOR_SELECT = `[...document.querySelectorAll('#settings-page fieldset label')].find((l) => l.textContent.trim().startsWith('Open with'))?.querySelector('select')`;

let server: http.Server;
let opened: URL[] = [];
let template = '';
let jetbrainsTemplate = '';
// /api/about and /api/file stand in for a WebStorm 2026.3 without the open-file service
let refused: http.IncomingHttpHeaders[] = [];

// Free ports outside 63340-63359, which blockIdePorts closes so a real IDE is never reached
async function listenAwayFromIdePorts(server: http.Server): Promise<number> {
  for (;;) {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    if (port < 63340 || port > 63359) return port;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

type StubIde = { port: number; abouts: number; files: URL[]; headers: http.IncomingHttpHeaders[]; fileStatus: number; close: () => Promise<void> };

/** A JetBrains built-in server: product null refuses /api/about like an IDE with "Allow unsigned requests" off */
async function stubIde(product: string | null, fileStatus: number): Promise<StubIde> {
  const stub = { abouts: 0, files: [] as URL[], headers: [] as http.IncomingHttpHeaders[], fileStatus } as StubIde;
  const server = http.createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://ide.test');
    if (url.pathname === '/api/about') {
      stub.abouts++;
      response.statusCode = product ? 200 : 404;
      return void response.end(product ? JSON.stringify({ name: `${product} 2026.3`, productName: product }) : '');
    }
    stub.files.push(url);
    stub.headers.push(request.headers);
    response.statusCode = url.pathname.startsWith('/api/file/') ? stub.fileStatus : 404;
    response.end();
  });
  stub.port = await listenAwayFromIdePorts(server);
  stub.close = () => new Promise<void>((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
  return stub;
}

test.beforeAll(async () => {
  server = http.createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://editor.test');
    if (url.pathname === '/api/about') return void response.end(JSON.stringify({ name: 'WebStorm 2026.3', productName: 'WebStorm' }));
    if (url.pathname.startsWith('/api/file/')) {
      refused.push(request.headers);
      response.statusCode = 404;
      return void response.end();
    }
    opened.push(url);
    response.end('ok');
  });
  const base = `http://127.0.0.1:${await listenAwayFromIdePorts(server)}`;
  template = `${base}/open?file={relativePath}&path={path}&line={line}`;
  jetbrainsTemplate = `${base}/api/file/{path}:{line}:{column}`;
});

test.afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

async function openPanel(context: BrowserContext, port: string, url: string, ready: (app: Page) => Promise<void>): Promise<Cdp> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await ready(app);
  const panel = await openPanelReady(port, app);
  await countTreeChanges(panel);
  return panel;
}

// The root is saved per site, so a save before the origin is read is replaced by the site's own root
const originKnown = (panel: Cdp) => expect.poll(() => panel.eval<boolean>(`${VM}.editor.origin !== null`)).toBe(true);

const useCustomEditor = async (panel: Cdp, root = 'C:/dev/fixture') => (await originKnown(panel), panel.eval(`(${VM}.applySetting('editor', { root: ${js(root)}, preset: 'custom', template: ${js(template)} }), true)`));

async function expectDetectedRoot(panel: Cdp, root: string) {
  await expect.poll(() => panel.eval<string | null>(`${VM}.editor.detectedRoot`), { timeout: 10000 }).toBe(root);
}

const openedPath = () => opened[0]?.searchParams.get('path');
const slashes = (folder: string) => folder.replace(/\\/g, '/');

async function expectOpened(file: string) {
  await expect.poll(() => opened.map((url) => url.searchParams.get('file')), { timeout: 10000 }).toEqual([file]);
  expect(Number(opened[0].searchParams.get('line'))).toBeGreaterThan(0);
}

async function selectComponent(panel: Cdp, name: string) {
  await waitForRow(panel, name, 10000);
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
  await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${MENU_ITEM('Scroll into view')}`)).toBe(true);
}

async function openHookInEditor(panel: Cdp, component: string, hook: string) {
  await selectComponent(panel, component);
  await panel.eval(openInternals(INSPECTOR));
  await panel.eval(`(document.querySelector(${js(`${INSPECTOR} .section-header[data-section="lifecycle"]`)}).click(), true)`);
  const button = `document.querySelector(${js(`${INSPECTOR} .hook-row button[aria-label="Open ${hook} in editor"]`)})`;
  await expect.poll(() => panel.eval<boolean>(`!!${button}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${button}.click(), true)`);
}

async function openSubscriberInEditor(panel: Cdp, channel: string) {
  await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'subscribers', true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${CHANNEL(channel)}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${CHANNEL(channel)}.click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${FIRST_LISTENER}`)).toBe(true);
  await panel.eval(`(${FIRST_LISTENER}.click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${MESSAGING_EDITOR} && ${MESSAGING_EDITOR}.getAttribute('aria-disabled') !== 'true'`)).toBe(true);
  await panel.eval(`(${MESSAGING_EDITOR}.click(), true)`);
}

test.describe('Open in editor in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    opened = [];
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  // MEASURE=1: click to announcement for user-card, each on a fresh page load so the locator starts cold
  test('measure Open in editor for user-card', async () => {
    test.skip(!process.env.MEASURE, 'measurement only');
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await useCustomEditor(panel);
    const times: number[] = [];
    for (let i = 0; i < 7; i++) {
      if (i) {
        await context.pages()[0].reload();
        await expect(context.pages()[0].locator('user-card').first()).toBeVisible();
        await countTreeChanges(panel);
      }
      await expect(() => selectComponent(panel, 'user-card')).toPass({ timeout: 20000 });
      times.push(await panel.eval<number>(`new Promise((done) => {
        const start = performance.now();
        const live = document.querySelector('.sr-only[role="status"]');
        const observer = new MutationObserver(() => { if (live.textContent.includes('user-card.ts')) { observer.disconnect(); done(performance.now() - start); } });
        observer.observe(live, { childList: true, characterData: true, subtree: true });
        ${MENU_ITEM('Open in editor')}.click();
      })`));
    }
    console.log(`Open in editor ms: ${times.map((t) => t.toFixed(1)).join(', ')}; median ${[...times].sort((a, b) => a - b)[3].toFixed(1)}`);
    panel.close();
  });

  test('without a saved or detected project root the inspector action opens Settings at the project root', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await expectDetectedRoot(panel, FIXTURE_V2);
    await panel.eval(`(${VM}.editor.detectedRoot = null, true)`);
    await selectComponent(panel, 'user-card');
    expect(await panel.eval<string | null>(`${MENU_ITEM('Open in editor')}.getAttribute('aria-disabled')`)).toBeNull();
    expect(await panel.eval<string>(`${MENU_ITEM('Open in editor')}.title`)).toBe('Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json.');
    await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
    await expect.poll(() => panel.eval<string | null>(`document.activeElement?.id ?? null`)).toBe('editor-root');
    expect(await panel.eval<boolean>(`!!document.querySelector('#settings-page')`)).toBe(true);
    panel.close();
  });

  test('settings entered in the dialog open user-card.ts through the source map', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await originKnown(panel);
    await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
    const field = (label: string) => `[...document.querySelectorAll('#settings-page fieldset label')].find((l) => l.textContent.trim().startsWith(${js(label)})).querySelector('input, select')`;
    const change = (label: string, value: string) => panel.eval(`(() => { const f = ${field(label)}; f.value = ${js(value)}; f.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#settings-page')`)).toBe(true);
    expect(await panel.eval<string>(`${field('Open with')}.value`)).toBe('jetbrains');
    await change('Project root', 'C:\\dev\\fixture');
    await change('Open with', 'custom');
    await expect.poll(() => panel.eval<boolean>(`document.activeElement === ${field('URL template')}`)).toBe(true);
    await change('URL template', template);
    await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);

    await selectComponent(panel, 'user-card');
    expect(await panel.eval<string | null>(`${MENU_ITEM('Open in editor')}.getAttribute('aria-disabled')`)).toBeNull();
    await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
    await expectOpened('src/components/user-card.ts');
    await expect.poll(() => panel.eval<string>(LIVE)).toMatch(/^Opened src\/components\/user-card\.ts:\d+ in your editor$/);
    panel.close();
  });

  test('Open template in editor opens user-card.html at line 1, not the build name user-card.$au.ts', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4174/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await useCustomEditor(panel);
    await selectComponent(panel, 'user-card');
    await expect.poll(() => panel.eval<boolean>(`!!${MENU_ITEM('Open template in editor')}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${MENU_ITEM('Open template in editor')}.click(), true)`);
    await expect.poll(() => opened.map((url) => url.searchParams.get('file')), { timeout: 10000 }).toEqual(['src/components/user-card.html']);
    expect(opened[0].searchParams.get('line')).toBe('1');
    panel.close();
  });

  // The inspected-tab opener is replaced by a recorder, so no editor ever starts; window.open is recorded to prove it is unused
  for (const [preset, name] of [['vscode', 'VS Code'], ['cursor', 'Cursor'], ['windsurf', 'Windsurf'], ['zed', 'Zed']] as const) {
    test(`the ${name} chosen in Settings opens two components in a row through the inspected tab, with no new tab`, async () => {
      const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
      await originKnown(panel);
      await panel.eval(`(${VM}.applySetting('editor', { root: 'C:/dev/fixture', preset: 'jetbrains', template: '' }), true)`);
      await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${EDITOR_SELECT}`)).toBe(true);
      await panel.eval(`(() => { const s = ${EDITOR_SELECT}; s.value = ${js(preset)}; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
      await panel.eval(`(() => {
        window.__editorLinks = []; window.__windowOpens = [];
        chrome.tabs.update = (tabId, props) => { window.__editorLinks.push([tabId, props.url]); return Promise.resolve({}); };
        window.open = (url) => { window.__windowOpens.push(String(url)); return null; };
        return true;
      })()`);
      const pages = context.pages().length;
      const tabId = await panel.eval<number>(`chrome.devtools.inspectedWindow.tabId`);
      for (const [index, component] of ['user-card', 'counter'].entries()) {
        await selectComponent(panel, component);
        await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
        await expect.poll(() => panel.eval<unknown[]>(`window.__editorLinks`), { timeout: 10000 }).toHaveLength(index + 1);
        await expect.poll(() => panel.eval<string>(LIVE)).toMatch(new RegExp(`^Sent src/components/${component}\\.ts:\\d+ to ${name}\\. If nothing opens, check that ${name} is installed\\.$`));
        expect(await panel.eval<string>(`document.querySelector('#panel-components inspector-view .nav-info')?.textContent.trim() ?? ''`)).toBe(await panel.eval<string>(LIVE));
      }
      const links = await panel.eval<Array<[number, string]>>(`window.__editorLinks`);
      expect(links.map(([id]) => id)).toEqual([tabId, tabId]);
      expect(links[0][1]).toMatch(new RegExp(`^${preset}://file/C:/dev/fixture/src/components/user-card\\.ts:\\d+:\\d+$`));
      expect(links[1][1]).toMatch(new RegExp(`^${preset}://file/C:/dev/fixture/src/components/counter\\.ts:\\d+:\\d+$`));
      expect(await panel.eval<string[]>(`window.__windowOpens`)).toEqual([]);
      expect(context.pages().length).toBe(pages);
      panel.close();
    });
  }

  test('Zed picked in the panel Settings is still shown after reopening DevTools, in the panel and the Elements pane', async () => {
    const first = context.pages()[0] ?? (await context.newPage());
    let panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${EDITOR_SELECT}?.value`)).toBe('jetbrains');
    await panel.eval(`(() => { const s = ${EDITOR_SELECT}; s.value = 'zed'; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    panel.close();

    // closing the tab closes its DevTools; the new tab opens a fresh DevTools window
    const second = await context.newPage();
    await first.close();
    panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${EDITOR_SELECT}?.value`)).toBe('zed');
    expect(await panel.eval<string>(`${EDITOR_SELECT}.selectedOptions[0].textContent.trim()`)).toBe('Zed');
    panel.close();

    const devtools = await inspectInElements(port, 'user-card');
    const pane = await connectSidebar(port);
    await pane.eval(`(document.querySelector('sidebar-app button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => pane.eval<string>(`${EDITOR_SELECT}?.value`)).toBe('zed');
    expect(await pane.eval<string>(`${EDITOR_SELECT}.selectedOptions[0].textContent.trim()`)).toBe('Zed');
    pane.close();
    devtools.close();
    expect(second.isClosed()).toBe(false);
  });

  // WebStorm 2026.3 without "IDE Remote Control" answers /api/about but 404 to /api/file; chrome.tabs.update is a recorder so no IDE starts
  for (const [version, url, component, file] of [['Aurelia 1', 'http://localhost:4175/', 'counter', 'src/components/counter.js'], ['Aurelia 2', 'http://localhost:4192/', 'user-card', 'src/components/user-card.ts']] as const) {
    test(`${version}: a JetBrains IDE without the open-file service gets a jetbrains:// link through the inspected tab, and the request carries no origin or referrer`, async () => {
      refused = [];
      const panel = await openPanel(context, port, url, (app) => expect(app.locator(component).first()).toBeVisible());
      await originKnown(panel);
      await panel.eval(`(${VM}.applySetting('editor', { root: 'C:/dev/fixture', preset: 'custom', template: ${js(jetbrainsTemplate)} }), true)`);
      await panel.eval(`(() => {
        window.__editorLinks = []; window.__windowOpens = [];
        chrome.tabs.update = (tabId, props) => { window.__editorLinks.push([tabId, props.url]); return Promise.resolve({}); };
        window.open = (url) => { window.__windowOpens.push(String(url)); return null; };
        return true;
      })()`);
      await selectComponent(panel, component);
      await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
      await expect.poll(async () => (await panel.eval<string>(LIVE))?.replace(/ The path is copied\.$/, ''), { timeout: 10000 }).toBe(
        'WebStorm has no open-file service for the browser, so the file went to WebStorm through a jetbrains:// link for the project "fixture". If it does not open, set the project root in Settings to the folder WebStorm has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins).',
      );
      const links = await panel.eval<Array<[number, string]>>(`window.__editorLinks`);
      expect(links.map(([id]) => id)).toEqual([await panel.eval<number>(`chrome.devtools.inspectedWindow.tabId`)]);
      const [prefix, position] = links[0][1].split(`${file}:`);
      expect(prefix).toBe('jetbrains://web-storm/navigate/reference?project=fixture&path=');
      expect(position).toMatch(/^\d+:\d+$/);
      expect(await panel.eval<string[]>(`window.__windowOpens`)).toEqual([]);
      expect(refused).toHaveLength(1);
      // The built-in server refuses chrome-extension:// in Origin or Referer; with host permissions neither is sent
      expect([refused[0].origin, refused[0].referer, refused[0].cookie]).toEqual([undefined, undefined, undefined]);
      panel.close();
    });
  }

  test('a JetBrains IDE that refuses /api/about and the file names the Allow unsigned requests setting', async () => {
    const ide = await stubIde(null, 404);
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await originKnown(panel);
    await panel.eval(`(${VM}.applySetting('editor', { root: 'C:/dev/fixture', preset: 'custom', template: ${js(`http://127.0.0.1:${ide.port}/api/file/{path}:{line}:{column}`)} }), true)`);
    await selectComponent(panel, 'user-card');
    await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(LIVE), { timeout: 10000 }).toMatch(
      /^Your JetBrains IDE did not open the file\. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again\.( The path is copied\.)?$/,
    );
    expect(ide.files).toHaveLength(1);
    panel.close();
    await ide.close();
  });

  test('Settings list the running JetBrains IDEs and Open in editor asks the chosen one', async () => {
    const webstorm = await stubIde('WebStorm', 200);
    const rustrover = await stubIde('RustRover', 200);
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await originKnown(panel);
    await panel.eval(`(${VM}.applySetting('editor', { root: 'C:/dev/fixture', preset: 'vscode', template: '' }), true)`);
    await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${VM}.settings`)).toBe(true);
    await panel.eval(`(${VM}.settings.jetbrainsPorts = ${js([webstorm.port, rustrover.port])}, true)`);
    const field = (label: string) => `[...document.querySelectorAll('#settings-page fieldset label')].find((l) => l.textContent.trim().startsWith(${js(label)}))?.querySelector('select')`;
    const choose = (label: string, value: string) => panel.eval(`((s) => { s.value = ${js(value)}; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })(${field(label)})`);
    await choose('Open with', 'jetbrains');
    const expected = [[webstorm.port, `WebStorm (port ${webstorm.port})`], [rustrover.port, `RustRover (port ${rustrover.port})`], [63342, 'Port 63342 (not answering)']] as const;
    await expect.poll(() => panel.eval<string[]>(`[...(${field('IDE')}?.options ?? [])].map((o) => o.textContent.trim())`), { timeout: 10000 })
      .toEqual([...expected].sort((a, b) => a[0] - b[0]).map(([, label]) => label));
    await choose('IDE', String(rustrover.port));
    await expect.poll(() => panel.eval<number>(`${VM}.editor.prefs.port`)).toBe(rustrover.port);
    expect(await panel.eval<string>(`${field('IDE')}.selectedOptions[0].textContent.trim()`)).toBe(`RustRover (port ${rustrover.port})`);
    await panel.eval(`(document.querySelector('#settings-page .settings-back').click(), true)`);
    const asked = webstorm.abouts + rustrover.abouts;
    await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${field('IDE')}?.selectedOptions[0]?.textContent.trim()`)).toBe(`RustRover (port ${rustrover.port})`);
    expect(webstorm.abouts + rustrover.abouts).toBe(asked);
    await panel.eval(`(document.querySelector('#settings-page .settings-back').click(), true)`);

    await selectComponent(panel, 'user-card');
    await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(LIVE), { timeout: 10000 }).toMatch(/^Opened \S*user-card\.ts:\d+ in RustRover$/);
    expect(rustrover.files.map((url) => url.pathname)).toEqual([expect.stringMatching(/^\/api\/file\/C:\/dev\/fixture\/src\/\S*user-card\.ts:\d+:\d+$/)]);
    expect(webstorm.files).toEqual([]);

    rustrover.fileStatus = 404;
    await panel.eval(`(chrome.tabs.update = () => Promise.resolve({}), true)`);
    await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${MENU_ITEM('Open in editor')}`)).toBe(true);
    await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(LIVE), { timeout: 10000 }).toMatch(/^RustRover has no open-file service for the browser, so the file went to RustRover through a jetbrains:\/\/ link for the project "fixture"\./);
    panel.close();
    await webstorm.close();
    await rustrover.close();
  });

  test('the Editor tooltip names JetBrains IDEs and Settings until an editor is chosen, then only the program', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await expectDetectedRoot(panel, FIXTURE_V2);
    await selectComponent(panel, 'user-card');
    const title = `document.querySelector('#panel-components .header-actions .nav-editor')?.title ?? ''`;
    await expect.poll(() => panel.eval<string>(title)).toBe('Open the component class in JetBrains IDEs (Alt+Shift+O). Change it in Settings > Editor.');
    await panel.eval(`(${VM}.editor.save({ ...${VM}.editor.prefs, preset: 'vscode' }), true)`);
    await expect.poll(() => panel.eval<string>(title)).toBe('Open the component class in VS Code (Alt+Shift+O)');
    panel.close();
  });

  test('Alt+Shift+O opens the selected component class in the editor', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await useCustomEditor(panel);
    await selectComponent(panel, 'user-card');
    await panel.eval(`(document.getElementById(${js(`tree-${await panel.eval<string>(COMPONENT_ID('user-card'))}`)}).focus(), true)`);
    await realKey(panel, 'KeyO', 'O', 1 | 8);
    await expectOpened('src/components/user-card.ts');
    panel.close();
  });

  const PICK = `document.querySelector('button[aria-keyshortcuts="Alt+P"]')`;

  async function pickCounterWithShift(surface: Cdp, app: Page) {
    const value = await app.locator('counter .counter-value').first().textContent();
    await surface.eval(`(${PICK}.click(), true)`);
    await expect.poll(() => surface.eval<string>(`${PICK}.getAttribute('aria-pressed')`)).toBe('true');
    expect(await surface.eval<string>(`document.querySelector('.picker-strip .picker-hint').textContent.trim()`)).toBe('Click a component on the page. Shift+click opens it in the editor. Esc to cancel.');
    const at = (await app.locator('counter .increment').first().boundingBox())!;
    const pages = context.pages().length;
    await app.keyboard.down('Shift');
    await app.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await expect(app.locator('au-devtools-overlay')).toHaveAttribute('data-component', 'counter');
    await app.mouse.click(at.x + at.width / 2, at.y + at.height / 2);
    await app.keyboard.up('Shift');
    await expect.poll(() => surface.eval<string>(`${PICK}.getAttribute('aria-pressed')`)).toBe('false');
    expect(context.pages().length).toBe(pages);
    await expect(app.locator('counter .counter-value').first()).toHaveText(value!);
  }

  for (const [version, url, file] of [['Aurelia 2', 'http://localhost:4192/', 'src/components/counter.ts'], ['Aurelia 1', 'http://localhost:4175/', 'src/components/counter.js']] as const) {
    test(`${version}: Shift+click in the picker selects counter and opens it in the editor once`, async () => {
      const panel = await openPanel(context, port, url, (app) => expect(app.locator('counter').first()).toBeVisible());
      await useCustomEditor(panel);
      await waitForRow(panel, 'counter', 10000);
      await pickCounterWithShift(panel, context.pages()[0]);
      await expectOpened(file);
      await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('counter');
      expect(await panel.eval<string>(`document.getElementById('tree-' + ${COMPONENT_ID('counter')}).getAttribute('aria-selected')`)).toBe('true');
      await expect.poll(() => panel.eval<string>(LIVE)).toMatch(/^Opened src\/components\/counter\.[jt]s:\d+ in your editor$/);
      expect(opened).toHaveLength(1);
      panel.close();
    });
  }

  test('Shift+click on markup inside an if selects the if and opens the component around it', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('.pending h2')).toBeVisible());
    await useCustomEditor(panel);
    await waitForRow(panel, 'counter', 10000);
    const app = context.pages()[0];
    await app.locator('.pending h2').scrollIntoViewIfNeeded();
    await panel.eval(`(${PICK}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${PICK}.getAttribute('aria-pressed')`)).toBe('true');
    const at = (await app.locator('.pending h2').boundingBox())!;
    await app.keyboard.down('Shift');
    await app.mouse.move(at.x + 5, at.y + at.height / 2);
    await expect(app.locator('au-devtools-overlay')).toHaveAttribute('data-component', 'if');
    await app.mouse.click(at.x + 5, at.y + at.height / 2);
    await app.keyboard.up('Shift');
    await expectOpened('src/app.ts');
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('if');
    expect(opened).toHaveLength(1);
    panel.close();
  });

  test('Shift+click in the picker of the Elements pane opens the editor once, although the panel hears the pick too', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('counter').first()).toBeVisible());
    await useCustomEditor(panel);
    const devtools = await inspectInElements(port, 'user-card');
    const pane = await connectSidebar(port);
    await expect.poll(() => pane.eval<string>(`document.querySelector('inspector-view .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
    await pickCounterWithShift(pane, context.pages()[0]);
    await expectOpened('src/components/counter.ts');
    await expect.poll(() => pane.eval<string>(`document.querySelector('inspector-view .component-name')?.textContent.trim()`)).toBe('counter');
    await expect.poll(() => pane.eval<string>(LIVE)).toMatch(/^Opened src\/components\/counter\.ts:\d+ in your editor$/);
    expect(opened).toHaveLength(1);
    pane.close();
    devtools.close();
    panel.close();
  });

  test('a lifecycle hook row opens the hook in the editor', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await context.pages()[0].locator('.break-widget input').check();
    await useCustomEditor(panel);
    await openHookInEditor(panel, 'broken-widget', 'binding');
    await expectOpened('src/components/broken-widget.ts');
    expect(opened[0].searchParams.get('line')).toBe('2');
    panel.close();
  });

  test('Aurelia 1: the attached row of message-log opens the hook through the webpack source map', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4175/', (app) => expect(app.locator('counter').first()).toBeVisible());
    const app = context.pages()[0];
    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();
    await useCustomEditor(panel);
    await openHookInEditor(panel, 'message-log', 'attached');
    await expectOpened('src/components/message-log.js');
    expect(opened[0].searchParams.get('line')).toBe('11');
    panel.close();
  });

  test('the Editor button of a Timeline stack frame opens broken-widget.ts', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('counter').first()).toBeVisible());
    const app = context.pages()[0];
    await useCustomEditor(panel);
    await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
    const record = `document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
    await panel.eval(`(${record}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    await app.locator('.break-widget input').click();
    const row = `[...document.querySelectorAll('#panel-timeline [role="option"]')].find((o) => o.textContent.includes('AUR0000: fixture failure'))`;
    await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${row}.click(), true)`);
    const editor = `[...document.querySelectorAll('#panel-timeline ol.stack-trace li')].find((li) => li.querySelector('.stack-fn').textContent.includes('binding'))?.querySelector('button.nav-editor')`;
    await expect.poll(() => panel.eval<string>(`${editor}?.getAttribute('aria-label')`)).toMatch(/ line \d+ in editor$/);
    expect(await panel.eval<string>(`${editor}.getAttribute('aria-label')`)).toMatch(/^Open \S+ line \d+ in editor$/);
    await panel.eval(`(${editor}.click(), true)`);
    await expectOpened('src/components/broken-widget.ts');
    panel.close();
  });

  for (const [version, url, file, fail] of [
    ['Aurelia 2', 'http://localhost:4192/', 'broken-widget.ts', (app: Page) => app.locator('.break-widget input').check()],
    ['Aurelia 1', 'http://localhost:4175/', 'failing-panel.js', (app: Page) => app.locator('button.fail-attached-btn').click()],
  ] as const) {
    test(`${version}: an editor that does not answer is named in the status bar of Timeline and Problems until the next click`, async () => {
      const panel = await openPanel(context, port, url, (app) => expect(app.locator('counter').first()).toBeVisible());
      const closed = http.createServer();
      const free = await listenAwayFromIdePorts(closed);
      await new Promise<void>((resolve) => closed.close(() => resolve()));
      await originKnown(panel);
      const nobody = `http://127.0.0.1:${free}/open?file={relativePath}`;
      await panel.eval(`(${VM}.applySetting('editor', { root: 'C:/dev/fixture', preset: 'custom', template: ${js(nobody)} }), true)`);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const record = (pressed: boolean) => `document.querySelector('#panel-timeline .record-btn[aria-pressed="${pressed}"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${record(false)}`)).toBe(true);
      await panel.eval(`(${record(false)}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${record(true)}`)).toBe(true);
      await fail(context.pages()[0]);
      const note = `document.querySelector('footer[aria-label="Status"] .status-note')`;
      for (const tab of ['timeline', 'problems']) {
        await panel.eval(`(${VM}.activeTab = ${js(tab)}, true)`);
        const row = `[...document.querySelectorAll('#panel-${tab} [role="option"]')].find((o) => /AUR0000: fixture failure|Fixture attached failure/.test(o.textContent))`;
        await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 10000 }).toBe(true);
        await panel.eval(`(${row}.click(), true)`);
        const editor = `[...document.querySelectorAll('#panel-${tab} .nav-editor')].find((b) => b.getAttribute('aria-label').includes(${js(file)}))`;
        await expect.poll(() => panel.eval<boolean>(`!!${editor}`), { timeout: 10000 }).toBe(true);
        await panel.eval(`(${editor}.click(), true)`);
        await expect.poll(() => panel.eval<string>(`${note}?.textContent.trim() ?? ''`), { timeout: 10000 }).toMatch(new RegExp(`^Could not open ${file.replace('.', '\\.')} in your editor: Your editor did not answer\\.`));
        expect(await panel.eval<boolean>(`${note}.checkVisibility()`)).toBe(true);
        await panel.eval(`(${row}.click(), true)`);
        await expect.poll(() => panel.eval<boolean>(`!!${note}`)).toBe(false);
      }
      expect(opened).toEqual([]);
      panel.close();
    });
  }

  // indexed.js carries no sourceMappingURL comment: its two-section index map comes from the SourceMap header,
  // and the second section is loaded from its own url; inlineFailure sits in an inline <script> of index.html
  for (const [label, fn, file] of [
    ['an index map from the SourceMap header', 'indexedFailure', 'src/indexed/second.js'],
    ['an inline script with an inline map', 'inlineFailure', 'src/inline/inline-helper.js'],
  ] as const) {
    test(`a Timeline stack frame in ${label} opens its original file`, async () => {
      const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('counter').first()).toBeVisible());
      await useCustomEditor(panel);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const record = `document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
      await panel.eval(`(${record}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
      await context.pages()[0].evaluate((name) => void setTimeout(() => (window as unknown as Record<string, () => void>)[name]()), fn);
      const row = `[...document.querySelectorAll('#panel-timeline [role="option"]')].find((o) => /Fixture (indexed|inline) failure/.test(o.textContent))`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${row}.click(), true)`);
      const editor = `[...document.querySelectorAll('#panel-timeline ol.stack-trace li')].find((li) => li.querySelector('.stack-fn')?.textContent.includes(${js(fn)}))?.querySelector('button.nav-editor')`;
      await expect.poll(() => panel.eval<string>(`${editor}?.getAttribute('aria-label')`)).toMatch(/ line \d+ in editor$/);
      await panel.eval(`(${editor}.click(), true)`);
      await expectOpened(file);
      expect(opened[0].searchParams.get('line')).toBe('2');
      panel.close();
    });
  }

  test('the Router detail opens the user-detail route component', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/users/1', (app) => expect(app.locator('p.user-detail')).toHaveText('User 1'));
    await useCustomEditor(panel);
    await panel.eval(`(${VM}.activeTab = 'router', true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${ROUTE('users/:id')}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${ROUTE('users/:id')}.click(), true)`);
    const button = `document.querySelector('#panel-router .detail-bar .nav-editor')`;
    await expect.poll(() => panel.eval<string>(`${button}?.getAttribute('aria-label')`)).toBe('Open user-detail in editor');
    await panel.eval(`(${button}.click(), true)`);
    await expectOpened('src/pages/user-detail.ts');
    panel.close();
  });

  test('the Resources detail opens the user-card class in the editor', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await useCustomEditor(panel);
    await panel.eval(`(${VM}.activeTab = 'resources', true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${VM}.resourcesTab?.rows.some((r) => r.name === 'user-card')`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${VM}.resourcesTab.select(${VM}.resourcesTab.rows.find((r) => r.name === 'user-card').key), true)`);
    const button = `document.querySelector('#panel-resources .detail-bar .nav-editor')`;
    await expect.poll(() => panel.eval<string>(`${button}?.getAttribute('aria-label')`)).toBe('Open user-card in editor');
    await panel.eval(`(${button}.click(), true)`);
    await expectOpened('src/components/user-card.ts');
    panel.close();
  });

  test('a Messaging subscriber on the production build opens its original file', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4174/about', (app) => expect(app.locator('p.about-page')).toBeVisible());
    await useCustomEditor(panel);
    await openSubscriberInEditor(panel, 'counter:changed');
    await expectOpened('src/pages/about-page.ts');
    panel.close();
  });

  test('Aurelia 1: a Messaging subscriber opens through the webpack source map', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4175/', (app) => expect(app.locator('counter').first()).toBeVisible());
    const app = context.pages()[0];
    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();
    await useCustomEditor(panel);
    await openSubscriberInEditor(panel, 'counter:changed');
    await expectOpened('src/components/message-log.js');
    panel.close();
  });

  test('without a saved root user-card opens through the folder the dev server publishes', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await expectDetectedRoot(panel, FIXTURE_V2);
    await useCustomEditor(panel, '');
    await selectComponent(panel, 'user-card');
    await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
    await expectOpened('src/components/user-card.ts');
    expect(openedPath()).toBe(`${slashes(FIXTURE_V2)}/src/components/user-card.ts`);
    await expect.poll(() => panel.eval<string>(LIVE)).toMatch(new RegExp(`^Opened src/components/user-card\\.ts:\\d+ in your editor ${FROM_DEV_SERVER.replace(/[()]/g, '\\$&')}$`));
    expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.editor-root.http://localhost:4192')`)).toBeNull();
    panel.close();
  });

  test('Settings show the fixture folder from the dev server and a typed folder wins', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4192/', (app) => expect(app.locator('user-card').first()).toBeVisible());
    await expectDetectedRoot(panel, FIXTURE_V2);
    await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<string | null>(`document.getElementById('editor-root-hint')?.textContent.trim() ?? null`)).toBe('Detected from your dev server.');
    expect(await panel.eval<string>(`document.getElementById('editor-root').value`)).toBe(FIXTURE_V2);
    const text = await panel.eval<string>(`document.querySelector('#settings-page').textContent`);
    expect(text).toContain('To edit files on disk from Sources, connect this folder in Sources > Workspace.');
    expect(text).not.toContain('Use this folder');
    expect(text).not.toContain('Link handling');
    expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.editor-root.http://localhost:4192')`)).toBeNull();

    const change = (id: string, value: string) => panel.eval(`(() => { const f = document.getElementById(${js(id)}); f.value = ${js(value)}; f.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await change('editor-root', 'C:\\dev\\other');
    await expect.poll(() => panel.eval<string>(LIVE)).toBe('Project root set to C:\\dev\\other');
    await expect.poll(() => panel.eval<string>(`document.getElementById('editor-root-hint')?.textContent.replace(/\\s+/g, ' ').trim()`)).toBe(`Your dev server reports a different folder: ${FIXTURE_V2}. Use this folder`);
    await panel.eval(`(${VM}.applySetting('editor', { ...${VM}.editor.prefs, preset: 'custom', template: ${js(template)} }), true)`);
    await panel.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
    await selectComponent(panel, 'user-card');
    await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
    await expectOpened('src/components/user-card.ts');
    expect(openedPath()).toBe('C:/dev/other/src/components/user-card.ts');
    panel.close();
  });

  test('Aurelia 1: without a saved root a subscriber opens through the folder the dev server publishes', async () => {
    const panel = await openPanel(context, port, 'http://localhost:4175/', (app) => expect(app.locator('counter').first()).toBeVisible());
    const app = context.pages()[0];
    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();
    await expectDetectedRoot(panel, FIXTURE_V1);
    await useCustomEditor(panel, '');
    await openSubscriberInEditor(panel, 'counter:changed');
    await expectOpened('src/components/message-log.js');
    expect(openedPath()).toBe(`${slashes(FIXTURE_V1)}/src/components/message-log.js`);
    panel.close();
  });
});
