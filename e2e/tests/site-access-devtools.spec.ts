import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { SELECTED_PANEL, expectAppSource, frontend, launchWithDevTools, openInternals, openPanelReady, type Cdp } from '../helpers/devtools-cdp';
import { countTreeChanges, waitForRow } from '../helpers/row-wait';

// The fixtures reached as aurelia.test, a host outside host_permissions with no optional permission granted:
// Chrome counts the content scripts' <all_urls> match as site access, so the source maps still load (decision R42-3).

const js = JSON.stringify;
const HOST = 'aurelia.test';
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const MENU_ITEM = (text: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} [role="menuitem"]`)})].find((el) => el.textContent.trim() === ${js(text)})`;
const CHANNEL = (name: string) => `[...document.querySelectorAll('#panel-messaging [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${js(name + ',')}))`;
const FIRST_LISTENER = `document.querySelector('#panel-messaging .messaging-listeners [role="option"]')`;
const OPEN_IN_SOURCES = `document.querySelector('#panel-messaging .messaging-subscriber-detail .detail-actions button[aria-keyshortcuts="Alt+O"]')`;
const GRANTED = `chrome.permissions.contains({ origins: ['http://${HOST}/*'] })`;

let server: http.Server;
let opened: URL[] = [];
let template = '';

test.beforeAll(async () => {
  server = http.createServer((request, response) => {
    opened.push(new URL(request.url ?? '/', 'http://editor.test'));
    response.end('ok');
  });
  // blockIdePorts closes 63340-63359, so the stand-in editor listens elsewhere
  for (;;) {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    if (port < 63340 || port > 63359) break;
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  template = `http://127.0.0.1:${(server.address() as AddressInfo).port}/open?file={relativePath}&line={line}`;
});

test.afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

async function openPanel(context: BrowserContext, port: string, url: string, ready: (app: Page) => Promise<void>): Promise<Cdp> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await ready(app);
  const panel = await openPanelReady(port, app);
  await countTreeChanges(panel);
  expect(await panel.eval<boolean>(GRANTED)).toBe(false);
  // the editor setting is saved per site: saved before the panel knows the origin, the site's own setting replaces it
  await expect.poll(() => panel.eval<boolean>(`${VM}.editor.origin !== null`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${VM}.applySetting('editor', { root: 'C:/dev/fixture', preset: 'custom', template: ${js(template)} }), true)`);
  return panel;
}

async function expectOpened(file: string) {
  await expect.poll(() => opened.map((url) => url.searchParams.get('file')), { timeout: 10000 }).toEqual([file]);
}

async function selectComponent(panel: Cdp, name: string) {
  await waitForRow(panel, name, 10000);
  const id = await panel.eval<string>(COMPONENT_ID(name));
  // Right after a navigation the row may be the previous page's; the panel then selects the same path in the new tree
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
  await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${MENU_ITEM('Scroll into view')}`)).toBe(true);
}

async function selectSubscriber(panel: Cdp, channel: string) {
  await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'subscribers', true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${CHANNEL(channel)}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${CHANNEL(channel)}.click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${FIRST_LISTENER}`)).toBe(true);
  await panel.eval(`(${FIRST_LISTENER}.click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${OPEN_IN_SOURCES} && ${OPEN_IN_SOURCES}.getAttribute('aria-disabled') !== 'true'`)).toBe(true);
}

test.describe('Source navigation on a host outside host_permissions', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    opened = [];
    ({ context, port } = await launchWithDevTools({ args: [`--host-resolver-rules=MAP ${HOST} localhost`] }));
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Aurelia 1: the attached row of message-log opens in the editor through the webpack source map', async () => {
    const panel = await openPanel(context, port, `http://${HOST}:4175/`, (app) => expect(app.locator('counter').first()).toBeVisible());
    const app = context.pages()[0];
    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();
    await selectComponent(panel, 'message-log');
    await panel.eval(openInternals(INSPECTOR));
    await panel.eval(`(document.querySelector(${js(`${INSPECTOR} .section-header[data-section="lifecycle"]`)}).click(), true)`);
    const button = `document.querySelector(${js(`${INSPECTOR} .hook-row button[aria-label="Open attached in editor"]`)})`;
    await expect.poll(() => panel.eval<boolean>(`!!${button}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${button}.click(), true)`);
    await expectOpened('src/components/message-log.js');
    expect(opened[0].searchParams.get('line')).toBe('11');
    panel.close();
  });

  test('Aurelia 2: Open in editor and Open template find user-card, and Open in Sources shows the subscriber file', async () => {
    const panel = await openPanel(context, port, `http://${HOST}:4174/about`, (app) => expect(app.locator('p.about-page')).toBeVisible());
    await selectSubscriber(panel, 'counter:changed');
    await panel.eval(`(${OPEN_IN_SOURCES}.click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /about-page\.ts .*onCounterChanged/);
    devtools.close();

    await context.pages()[0].goto(`http://${HOST}:4174/`);
    await expect(context.pages()[0].locator('user-card').first()).toBeVisible();
    await panel.eval(`(${VM}.activeTab = 'components', true)`);
    await selectComponent(panel, 'user-card');
    await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
    await expectOpened('src/components/user-card.ts');
    opened = [];
    await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${MENU_ITEM('Open template in editor')}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${MENU_ITEM('Open template in editor')}.click(), true)`);
    await expectOpened('src/components/user-card.html');
    expect(await panel.eval<boolean>(GRANTED)).toBe(false);
    panel.close();
  });
});
