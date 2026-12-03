import { test, expect, chromium, type BrowserContext, type ConsoleMessage, type Page } from '@playwright/test';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Drives the real chrome.devtools path (see store-devtools.spec.ts): the hook is injected by devtools.ts,
// calls go through inspectedWindow.eval, and the page console is read from the inspected page itself.

type Cdp = {
  eval: <T>(expression: string, options?: Record<string, unknown>) => Promise<T>;
  send: (method: string, params?: Record<string, unknown>) => Promise<unknown>;
  close: () => void;
};

async function connect(url: string): Promise<Cdp> {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map<number, (message: any) => void>();
  ws.onmessage = (event) => {
    const message = JSON.parse(String(event.data));
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  const send = (method: string, params: Record<string, unknown> = {}) => new Promise<any>((resolve) => {
    pending.set(++id, resolve);
    ws.send(JSON.stringify({ id, method, params }));
  });
  return {
    eval: async (expression, options = {}) =>
      (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, ...options })).result?.result?.value,
    send,
    close: () => ws.close(),
  };
}

async function targets(port: string): Promise<Array<{ url: string; webSocketDebuggerUrl: string }>> {
  return (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
}

async function launchWithDevTools() {
  const extensionPath = path.join(__dirname, '..', '..', 'dist');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'au-devtools-e2e-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      '--auto-open-devtools-for-tabs',
      '--remote-debugging-port=0',
      '--no-first-run',
      ...(process.env.CI ? ['--headless=new'] : []),
    ],
  });
  const port = fs.readFileSync(path.join(userDataDir, 'DevToolsActivePort'), 'utf8').split('\n')[0];
  return { context, port };
}

async function frontend(port: string): Promise<Cdp> {
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.startsWith('devtools://')))).toBeTruthy();
  return connect(target!.webSocketDebuggerUrl);
}

const SELECTED_PANEL = `(async () => {
  const UI = await import('./ui/legacy/legacy.js');
  return UI.InspectorView.InspectorView.instance().tabbedPane.selectedTabId;
})()`;

async function showPanel(port: string, suffix: string, page: string): Promise<Cdp> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    const view = UI.InspectorView.InspectorView.instance();
    const id = view.tabbedPane.tabIds().find((tab) => tab.endsWith(${JSON.stringify(suffix)}));
    if (id) await view.showPanel(id);
    return !!id;
  })()`)).toBe(true);
  devtools.close();
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith(page)))).toBeTruthy();
  return connect(target!.webSocketDebuggerUrl);
}

const ROW_ID = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${JSON.stringify(name)})?.id.slice(5)`;

async function realKey(cdp: Cdp, code: string, key: string, modifiers = 1) {
  const keyCode = key.toUpperCase().charCodeAt(0);
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, code, key, windowsVirtualKeyCode: keyCode });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, code, key, windowsVirtualKeyCode: keyCode });
}

function aureliaLogs(app: Page) {
  const messages: ConsoleMessage[] = [];
  app.on('console', (message) => {
    if (message.text().includes('[Aurelia]')) messages.push(message);
  });
  return messages;
}

const viewModelIs = (app: Page, slot: string, componentId: string) =>
  app.evaluate(({ s, id }) => {
    const w = window as any;
    return w[s] !== undefined && w[s]?.constructor === w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentType(id);
  }, { s: slot, id: componentId });

test.describe('Console references in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('panel selections fill $auN, rows and Alt+L log live values, hidden tabs do not', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('counter').first()).toBeVisible();
    const logs = aureliaLogs(app);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(ROW_ID('counter')), { timeout: 10000 }).toBeTruthy();
    const counterId = await panel.eval<string>(ROW_ID('counter'));
    const appId = await panel.eval<string>(ROW_ID('app'));
    const click = (id: string) => panel.eval(`(document.getElementById('tree-${id}').querySelector('.node-name').click(), true)`);
    const selected = (id: string) => panel.eval<string>(`document.getElementById('tree-${id}').getAttribute('aria-selected')`);

    await click(counterId);
    await expect.poll(() => selected(counterId)).toBe('true');
    await click(appId);
    await expect.poll(() => selected(appId)).toBe('true');
    await expect.poll(() => viewModelIs(app, '$au0', appId)).toBe(true);
    expect(await viewModelIs(app, '$au1', counterId)).toBe(true);
    expect(await app.evaluate(() => typeof (window as any).$au1.value)).toBe('number');

    await click(counterId);
    await expect.poll(() => viewModelIs(app, '$au0', counterId)).toBe(true);
    expect(await viewModelIs(app, '$au1', appId)).toBe(true);
    expect(await app.evaluate(() => (window as any).$au2)).toBeUndefined();
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .console-ref')?.textContent.trim()`)).toBe('== $au0 in the Console');

    const logValue = () => panel.eval(`(document.querySelector('#panel-components .log-action[aria-label="Log value to console"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-components .log-action[aria-label="Log value to console"]')`)).toBe(true);
    await logValue();
    await expect.poll(() => logs.length).toBe(1);
    expect(logs[0].text()).toContain('[Aurelia]%c <counter>.value');
    expect(await logs[0].args().at(-1)!.jsonValue()).toBe(0);

    await app.locator('counter').first().locator('button.increment').click();
    await logValue();
    await expect.poll(() => logs.length).toBe(2);
    expect(await logs[1].args().at(-1)!.jsonValue()).toBe(1);

    await panel.eval(`(document.getElementById('tree-${counterId}').focus(), true)`);
    await realKey(panel, 'KeyL', 'l');
    await expect.poll(() => logs.length).toBe(3);
    expect(logs[2].text()).toMatch(/\[Aurelia\]%c <counter>( |$)/);
    expect(await logs[2].args().at(-1)!.evaluate((vm: any) => typeof vm.increment)).toBe('function');
    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();

    for (const tab of ['Services', 'Store']) {
      await panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${JSON.stringify(tab)}).click(), true)`);
      await panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${JSON.stringify(tab)}).focus(), true)`);
      await realKey(panel, 'KeyL', 'l');
    }
    await app.waitForTimeout(500);
    expect(logs).toHaveLength(3);
    panel.close();
  });

  test('five slots, most recent first; page-owned and detached slots', async ({ baseURL }) => {
    await context.addInitScript(() => ((window as any).$au2 = 'mine'));
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('toggled-panel')).toBeVisible();
    const logs = aureliaLogs(app);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(ROW_ID('toggled-panel')), { timeout: 10000 }).toBeTruthy();
    const names = ['toggled-panel', 'counter', 'app', 'plain-note', 'shadow-card', 'store-panel'];
    const ids: Record<string, string> = {};
    for (const name of names) ids[name] = await panel.eval<string>(ROW_ID(name));
    const select = async (name: string) => {
      await panel.eval(`(document.getElementById('tree-${ids[name]}').querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.getElementById('tree-${ids[name]}').getAttribute('aria-selected')`)).toBe('true');
      await expect.poll(() => viewModelIs(app, '$au0', ids[name])).toBe(true);
    };
    const description = (name: string) => panel.eval<string | null>(`document.getElementById('tree-${ids[name]}').getAttribute('aria-description')`);

    for (const name of names) await select(name);
    expect(await viewModelIs(app, '$au1', ids['shadow-card'])).toBe(true);
    expect(await app.evaluate(() => (window as any).$au2)).toBe('mine');
    expect(await viewModelIs(app, '$au3', ids.app)).toBe(true);
    expect(await viewModelIs(app, '$au4', ids.counter)).toBe(true);
    expect(await app.evaluate(() => '$au' in window)).toBe(false);
    await expect.poll(() => description('store-panel')).toBe('Console: $au0');
    expect(await description('app')).toBe('Console: $au3');
    expect(await description('plain-note')).toBeNull();
    expect(await description('toggled-panel')).toBeNull();

    await select('toggled-panel');
    await app.locator('.toggle-panel-btn').click();
    await expect(app.locator('toggled-panel')).toHaveCount(0);
    await expect.poll(() => app.evaluate(() => (window as any).$au0)).toBeUndefined();
    expect(await viewModelIs(app, '$au1', ids['store-panel'])).toBe(true);
    expect(await viewModelIs(app, '$au3', ids['plain-note'])).toBe(true);
    await app.waitForTimeout(300);
    expect(logs).toHaveLength(0);
    panel.close();
  });

  test('log actions: feedback, identity, nested paths, Services, Store, shortcut guards, missing paths', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('counter').first()).toBeVisible();
    await app.locator('.login-btn').click();
    const logs = aureliaLogs(app);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(ROW_ID('counter')), { timeout: 10000 }).toBeTruthy();
    const js = JSON.stringify;
    const row = (scope: string, name: string) =>
      `[...document.querySelectorAll(${js(`${scope} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
    const waitRow = (scope: string, name: string) => expect.poll(() => panel.eval<boolean>(`!!${row(scope, name)}`), { timeout: 10000 }).toBe(true);
    const logRow = (scope: string, name: string) => panel.eval(`(${row(scope, name)}.querySelector('.log-action').click(), true)`);
    const live = () => panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent.trim()`);
    const lastArg = () => logs.at(-1)!.args().at(-1)!;
    const select = async (name: string) => {
      const id = await panel.eval<string>(ROW_ID(name));
      await panel.eval(`(document.getElementById('tree-${id}').querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.getElementById('tree-${id}').getAttribute('aria-selected')`)).toBe('true');
    };
    const C = '#panel-components';

    await select('counter');
    await waitRow(C, 'value');
    expect(await panel.eval(`(() => { const b = ${row(C, 'value')}.querySelector('.log-action'); return [b.getAttribute('aria-label'), b.getAttribute('aria-keyshortcuts'), b.getAttribute('tabindex')]; })()`))
      .toEqual(['Log value to console', 'Alt+L', '-1']);
    await logRow(C, 'value');
    await expect.poll(() => logs.length).toBe(1);
    await expect.poll(live).toBe('Logged value to console');
    expect(await panel.eval<boolean>(`${row(C, 'value')}.querySelector('.log-action').classList.contains('confirmed')`)).toBe(true);

    await panel.eval(`(${row(C, 'value')}.focus(), true)`);
    await realKey(panel, 'KeyL', 'l', 3);
    await realKey(panel, 'KeyL', 'l', 9);
    await panel.eval(`(document.querySelector('${C} .tree-search').focus(), true)`);
    await realKey(panel, 'KeyL', 'l');
    await app.waitForTimeout(500);
    expect(logs).toHaveLength(1);
    await panel.eval(`(${row(C, 'value')}.focus(), true)`);
    await realKey(panel, 'KeyL', 'l');
    await expect.poll(() => logs.length).toBe(2);
    expect(logs[1].text()).toContain('[Aurelia]%c <counter>.value');

    await app.evaluate(() => delete (window as any).$au0.label);
    await logRow(C, 'label');
    await expect.poll(() => logs.length).toBe(3);
    expect(logs[2].text()).toContain('[Aurelia]%c <counter>.label');
    expect(await lastArg().jsonValue()).toBeUndefined();
    await expect.poll(live).toBe('label no longer exists');

    await select('app');
    await waitRow(C, 'users');
    await logRow(C, 'users');
    await expect.poll(() => logs.length).toBe(4);
    expect(logs[3].text()).toContain('[Aurelia]%c <app>.users');
    expect(await lastArg().evaluate((users) => users === (window as any).$au0.users)).toBe(true);
    await panel.eval(`(${row(C, 'users')}.querySelector('.disclosure').click(), true)`);
    await waitRow(C, '0');
    await panel.eval(`(${row(C, '0')}.querySelector('.disclosure').click(), true)`);
    await waitRow(C, 'name');
    await logRow(C, 'name');
    await expect.poll(() => logs.length).toBe(5);
    expect(logs[4].text()).toContain('[Aurelia]%c <app>.users[0].name');
    expect(await lastArg().jsonValue()).toBe('John Doe');

    const showTab = (tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${js(tab)}).click(), true)`);
    const auth = await app.evaluate(() => (window as any).__fixtureServiceNames.AuthService as string);
    await showTab('Services');
    const option = `document.querySelector(${js(`#panel-services [role=option][aria-label^="${auth},"]`)})`;
    await expect.poll(() => panel.eval<string>(`${option}?.getAttribute('aria-label')`), { timeout: 10000 }).toMatch(/, instantiated$/);
    await panel.eval(`(${option}.click(), true)`);
    await waitRow('#panel-services', 'user');
    await logRow('#panel-services', 'user');
    await expect.poll(() => logs.length).toBe(6);
    expect(logs[5].text()).toContain(`[Aurelia]%c Services › ${auth}.user`);
    expect(await lastArg().jsonValue()).toEqual({ name: 'Ana' });
    await panel.eval(`(${row('#panel-services', 'loggedIn')}.focus(), true)`);
    await realKey(panel, 'KeyL', 'l');
    await expect.poll(() => logs.length).toBe(7);
    expect(logs[6].text()).toContain(`[Aurelia]%c Services › ${auth}.loggedIn`);
    expect(await lastArg().jsonValue()).toBe(true);

    await showTab('Store');
    await waitRow('#panel-store', 'count');
    await logRow('#panel-store', 'count');
    await expect.poll(() => logs.length).toBe(8);
    expect(logs[7].text()).toContain('[Aurelia]%c Store default › count');
    expect(await lastArg().jsonValue()).toBe(0);

    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();
    panel.close();
  });

  test('logging a detached component logs nothing and shows the notice', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('toggled-panel')).toBeVisible();
    const logs = aureliaLogs(app);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(ROW_ID('toggled-panel')), { timeout: 10000 }).toBeTruthy();
    const id = await panel.eval<string>(ROW_ID('toggled-panel'));
    await panel.eval(`(document.getElementById('tree-${id}').querySelector('.node-name').click(), true)`);
    const header = `document.querySelector('#panel-components inspector-view [aria-label="Log component to console"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${header}`)).toBe(true);
    await app.locator('.toggle-panel-btn').click();
    await expect(app.locator('toggled-panel')).toHaveCount(0);
    await panel.eval(`(${header}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view').textContent`))
      .toContain('Component is no longer attached. Select it again.');
    await app.waitForTimeout(300);
    expect(logs).toHaveLength(0);
    panel.close();
  });

  test('an Elements selection feeds $au0 and the sidebar header', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('counter').first()).toBeVisible();
    const devtools = await frontend(port);
    // Selects a node the way a click in the Elements tree does
    const inspect = (selector: string) => devtools.eval(`(async () => {
      const SDK = await import('./core/sdk/sdk.js');
      const Common = await import('./core/common/common.js');
      const model = SDK.TargetManager.TargetManager.instance().models(SDK.DOMModel.DOMModel)[0];
      const doc = await model.requestDocument();
      const node = model.nodeForId(await model.querySelector(doc.id, ${JSON.stringify(selector)}));
      await Common.Revealer.reveal(node);
      return true;
    })()`);
    await expect.poll(() => inspect('h1')).toBe(true);
    // The extension pane is the one Elements sidebar tab that is not built in
    await expect.poll(() => devtools.eval<string[]>(`(async () => {
      const Elements = await import('./panels/elements/elements.js');
      const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
      const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
      const ids = pane.tabIds().filter((id) => !builtIn.includes(id));
      if (ids.length) pane.selectTab(ids[0]);
      return ids;
    })()`), { timeout: 10000 }).toHaveLength(1);
    let target: { webSocketDebuggerUrl: string } | undefined;
    await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sidebar.html')))).toBeTruthy();
    const sidebar = await connect(target!.webSocketDebuggerUrl);
    await expect.poll(() => sidebar.eval<boolean>(`!!document.querySelector('sidebar-app inspector-view')`), { timeout: 10000 }).toBe(true);
    await inspect('counter');
    devtools.close();

    await expect.poll(() => sidebar.eval<string>(`document.querySelector('inspector-view .console-ref')?.textContent.trim()`), { timeout: 10000 }).toBe('== $au0 in the Console');
    expect(await app.evaluate(() => typeof (window as any).$au0?.increment)).toBe('function');
    sidebar.close();
  });
});
