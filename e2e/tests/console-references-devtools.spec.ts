import { test, expect, type BrowserContext, type ConsoleMessage, type Page } from '@playwright/test';
import { chooseRowAction, connect, frontend, launchWithDevTools, realKey, SELECTED_PANEL, showPanel, targets } from '../helpers/devtools-cdp';

// Drives the real chrome.devtools path (see store-devtools.spec.ts): the hook is injected by devtools.ts,
// calls go through inspectedWindow.eval, and the page console is read from the inspected page itself.

const ROW_ID = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${JSON.stringify(name)})?.id.slice(5)`;

const DRAWER = `(async () => {
  const UI = await import('./ui/legacy/legacy.js');
  const view = UI.InspectorView.InspectorView.instance();
  return JSON.stringify({ visible: view.drawerVisible(), tab: view.drawerTabbedPane?.selectedTabId ?? null });
})()`;

function aureliaLogs(app: Page) {
  const messages: ConsoleMessage[] = [];
  app.on('console', (message) => {
    if (message.text().includes('[Aurelia DevTools]')) messages.push(message);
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
    expect(await panel.eval<number>(`document.querySelectorAll('#panel-components inspector-view .console-ref').length`)).toBe(0);

    const VALUE_ROW = `[...document.querySelectorAll('#panel-components .property-row')].find((r) => r.querySelector('.property-name')?.textContent.trim() === 'value')`;
    const logValue = () => panel.eval(chooseRowAction(VALUE_ROW, 'Log to console'));
    await expect.poll(() => panel.eval<boolean>(`!!${VALUE_ROW}`)).toBe(true);
    await logValue();
    await expect.poll(() => logs.length).toBe(1);
    expect(logs[0].text()).toContain('[Aurelia DevTools]%c <counter>.value');
    expect(await logs[0].args().at(-1)!.jsonValue()).toBe(0);

    await app.locator('counter').first().locator('button.increment').click();
    await logValue();
    await expect.poll(() => logs.length).toBe(2);
    expect(await logs[1].args().at(-1)!.jsonValue()).toBe(1);

    await panel.eval(`(document.getElementById('tree-${counterId}').focus(), true)`);
    await realKey(panel, 'KeyL', 'l');
    await expect.poll(() => logs.length).toBe(3);
    expect(logs[2].text()).toMatch(/\[Aurelia DevTools\]%c <counter>( |$)/);
    expect(await logs[2].args().at(-1)!.evaluate((vm: any) => typeof vm.increment)).toBe('function');
    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();

    for (const tab of ['Services', 'Store']) {
      await panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${JSON.stringify(tab)}).click(), true)`);
      await panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${JSON.stringify(tab)}).focus(), true)`);
      await realKey(panel, 'KeyL', 'l');
    }
    // a check that the tab shortcuts log nothing: give a late log time to show
    await app.waitForTimeout(500);
    expect(logs).toHaveLength(3);
    panel.close();
  });

  test('a log opens the Console drawer under the Aurelia panel and focuses it', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('counter').first()).toBeVisible();
    const logs = aureliaLogs(app);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(ROW_ID('counter')), { timeout: 10000 }).toBeTruthy();
    const counterId = await panel.eval<string>(ROW_ID('counter'));
    await panel.eval(`(document.getElementById('tree-${counterId}').querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`)).toBe('counter');
    const devtools = await frontend(port);
    expect(JSON.parse(await devtools.eval<string>(DRAWER)).visible).toBe(false);

    await panel.eval(`(document.getElementById('tree-${counterId}').focus(), true)`);
    await realKey(panel, 'KeyL', 'l');
    await expect.poll(() => logs.length).toBe(1);
    await expect.poll(async () => JSON.parse(await devtools.eval<string>(DRAWER))).toEqual({ visible: true, tab: 'console-view' });
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    await expect.poll(() => panel.eval<boolean>('document.hasFocus()')).toBe(false);

    await panel.eval(`(document.getElementById('tree-${counterId}').focus(), true)`);
    await realKey(panel, 'KeyL', 'l');
    await expect.poll(() => logs.length).toBe(2);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(JSON.parse(await devtools.eval<string>(DRAWER))).toEqual({ visible: true, tab: 'console-view' });
    devtools.close();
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
    // a check that nothing is logged: give a late log time to show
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
    const logRow = (scope: string, name: string) => panel.eval(chooseRowAction(row(scope, name), 'Log to console'));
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
    expect(await panel.eval(`(() => { const b = ${row(C, 'value')}.querySelector('button[aria-label^="More actions for "]'); return [b.getAttribute('aria-label'), b.getAttribute('aria-haspopup'), b.getAttribute('tabindex')]; })()`))
      .toEqual(['More actions for value', 'menu', '0']);
    await logRow(C, 'value');
    await expect.poll(() => logs.length).toBe(1);
    await expect.poll(live).toBe('Logged value to console');

    await panel.eval(`(${row(C, 'value')}.focus(), true)`);
    await realKey(panel, 'KeyL', 'l', 3);
    await realKey(panel, 'KeyL', 'l', 9);
    await panel.eval(`(document.querySelector('${C} .tree-search input').focus(), true)`);
    await realKey(panel, 'KeyL', 'l');
    // a check that the guarded keys log nothing: give a late log time to show
    await app.waitForTimeout(500);
    expect(logs).toHaveLength(1);
    await panel.eval(`(${row(C, 'value')}.focus(), true)`);
    await realKey(panel, 'KeyL', 'l');
    await expect.poll(() => logs.length).toBe(2);
    expect(logs[1].text()).toContain('[Aurelia DevTools]%c <counter>.value');

    await app.evaluate(() => delete (window as any).$au0.label);
    await logRow(C, 'label');
    await expect.poll(() => logs.length).toBe(3);
    expect(logs[2].text()).toContain('[Aurelia DevTools]%c <counter>.label');
    expect(await lastArg().jsonValue()).toBeUndefined();
    await expect.poll(live).toBe('label no longer exists');

    await select('app');
    await waitRow(C, 'users');
    await logRow(C, 'users');
    await expect.poll(() => logs.length).toBe(4);
    expect(logs[3].text()).toContain('[Aurelia DevTools]%c <app>.users');
    expect(await lastArg().evaluate((users) => users === (window as any).$au0.users)).toBe(true);
    await panel.eval(`(${row(C, 'users')}.querySelector('.disclosure').click(), true)`);
    await waitRow(C, '0');
    await panel.eval(`(${row(C, '0')}.querySelector('.disclosure').click(), true)`);
    await waitRow(C, 'name');
    await logRow(C, 'name');
    await expect.poll(() => logs.length).toBe(5);
    expect(logs[4].text()).toContain('[Aurelia DevTools]%c <app>.users[0].name');
    expect(await lastArg().jsonValue()).toBe('John Doe');

    const showTab = (tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${js(tab)}).click(), true)`);
    const auth = await app.evaluate(() => (window as any).__fixtureServiceNames.AuthService as string);
    await showTab('Services');
    const option = `document.querySelector(${js(`#panel-services [role=option][aria-label^="${auth},"]`)})`;
    await expect.poll(() => panel.eval<string>(`${option}?.getAttribute('aria-label')`), { timeout: 10000 }).toMatch(/, created$/);
    await panel.eval(`(${option}.click(), true)`);
    await waitRow('#panel-services', 'user');
    // the panel has focus before the log, so the Console drawer taking it shows that the forwarded Show Console key landed
    await expect.poll(() => panel.eval<boolean>(`(() => { const r = ${row('#panel-services', 'user')}; r.focus(); return document.hasFocus() && document.activeElement === r; })()`)).toBe(true);
    await logRow('#panel-services', 'user');
    await expect.poll(() => logs.length).toBe(6);
    expect(logs[5].text()).toContain(`[Aurelia DevTools]%c Services › ${auth}.user`);
    expect(await lastArg().jsonValue()).toEqual({ name: 'Ana' });
    // The log opens the Console drawer after the page has printed, which takes focus from the panel
    await expect.poll(live).toBe('Logged user to console');
    // The status shows before the forwarded Show Console key lands; let it take focus before giving it back
    await expect.poll(() => panel.eval<boolean>('document.hasFocus()')).toBe(false);
    await expect.poll(() => panel.eval<boolean>(`(() => { const r = ${row('#panel-services', 'loggedIn')}; r.focus(); return document.hasFocus() && document.activeElement === r; })()`)).toBe(true);
    await realKey(panel, 'KeyL', 'l');
    await expect.poll(() => logs.length).toBe(7);
    expect(logs[6].text()).toContain(`[Aurelia DevTools]%c Services › ${auth}.loggedIn`);
    expect(await lastArg().jsonValue()).toBe(true);

    await showTab('Store');
    await waitRow('#panel-store', 'count');
    await logRow('#panel-store', 'count');
    await expect.poll(() => logs.length).toBe(8);
    expect(logs[7].text()).toContain('[Aurelia DevTools]%c Store default › count');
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
    const more = `document.querySelector('#panel-components inspector-view button[aria-label="More actions"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${more}`)).toBe(true);
    await app.locator('.toggle-panel-btn').click();
    await expect(app.locator('toggled-panel')).toHaveCount(0);
    await panel.eval(`(async () => {
      ${more}.click();
      const find = () => [...document.querySelectorAll('#panel-components [role=menu] [role=menuitem]')].find((i) => i.textContent.trim() === 'Log to console');
      for (let i = 0; i < 40 && !find(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
      find().click();
      return true;
    })()`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view').textContent`))
      .toContain('Component is no longer attached. Select it again.');
    // a check that nothing is logged: give a late log time to show
    await app.waitForTimeout(300);
    expect(logs).toHaveLength(0);
    panel.close();
  });

  test('inspectAurelia brings the Aurelia panel forward with the component selected, and Evaluate logs to the Console', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('user-card').first()).toBeVisible();
    const logs = aureliaLogs(app);
    const inspectAurelia = (target: string) => app.evaluate((t) => (window as any).inspectAurelia(new Function('return ' + t)()), target);
    await expect.poll(() => app.evaluate(() => typeof (window as any).inspectAurelia), { timeout: 10000 }).toBe('function');
    expect(await app.evaluate(() => Object.keys(window).includes('inspectAurelia'))).toBe(false);
    expect(await inspectAurelia('({})')).toBe('inspectAurelia: pass an element, a component view-model or a controller.');
    expect(await inspectAurelia('document.head')).toBe('inspectAurelia: this element is not inside an Aurelia component.');
    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).not.toMatch(/Aurelia$/);

    expect(await inspectAurelia(`document.querySelector('user-card')`)).toBe('Selecting user-card in the Aurelia panel.');
    // Headless DevTools ignores panel.show() and keeps Elements selected, so the test shows the panel itself;
    // the devtools page kept the request and hands it to the panel on its first show
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const inspected = () => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`);
    const selectedRow = () => panel.eval<string>(`document.querySelector('[role=treeitem][aria-selected=true] .node-name')?.textContent.trim()`);
    await expect.poll(inspected, { timeout: 15000 }).toBe('user-card');
    await expect.poll(selectedRow).toBe('user-card');

    await devtools.eval(`(async () => {
      const UI = await import('./ui/legacy/legacy.js');
      await UI.InspectorView.InspectorView.instance().showPanel('elements');
      return true;
    })()`);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('elements');
    expect(await inspectAurelia(`document.querySelector('counter').$au['au:resource:custom-element'].viewModel`)).toBe('Selecting counter in the Aurelia panel.');
    // The panel window exists now, so the request reaches it at once
    await expect.poll(inspected).toBe('counter');
    await expect.poll(selectedRow).toBe('counter');
    devtools.close();

    const evaluate = `[...document.querySelectorAll('#panel-components inspector-view .section-header')].find((h) => h.querySelector('.section-title')?.textContent.trim() === 'Evaluate')`;
    await panel.eval(`(() => { const h = ${evaluate}; if (h.getAttribute('aria-expanded') === 'false') h.click(); return true; })()`);
    expect(await panel.eval<boolean>(`!!document.querySelector('#panel-components .evaluate-hint')`)).toBe(false);
    await panel.eval(`(() => { const input = document.querySelector('#panel-components .expression-input'); input.value = 'this.value'; input.dispatchEvent(new Event('input')); return true; })()`);
    const log = `document.querySelector('#panel-components [aria-label="Log the result of the expression to the Console"]')`;
    expect(await panel.eval<boolean>(`!!${log}`)).toBe(false);
    await panel.eval(`(document.querySelector('#panel-components .run-btn').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${log}?.textContent.trim()`)).toBe('Log to console');
    await panel.eval(`(${log}.click(), true)`);
    await expect.poll(() => logs.length).toBe(1);
    expect(logs[0].text()).toContain('[Aurelia DevTools]%c this.value');
    expect(await logs[0].args().at(-1)!.jsonValue()).toBe(0);
    await expect.poll(() => panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent.trim()`)).toBe('Logged to the Console');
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

    await expect.poll(() => sidebar.eval<string[]>(`[...document.querySelectorAll('inspector-view .console-ref > span')].map((s) => s.textContent.trim())`), { timeout: 10000 }).toEqual(['== $au0', 'In the Console: $au0']);
    // Behind the name on its line, whole, with nothing wider than the pane
    expect(await sidebar.eval<boolean>(`(() => {
      const title = document.querySelector('inspector-view .component-title').getBoundingClientRect();
      const ref = document.querySelector('inspector-view .console-ref');
      const box = ref.getBoundingClientRect();
      return ref.scrollWidth <= ref.clientWidth + 1 && box.right <= title.right + 0.5 && box.top >= title.top - 0.5 && box.bottom <= title.bottom + 0.5;
    })()`)).toBe(true);
    expect(await app.evaluate(() => typeof (window as any).$au0?.increment)).toBe('function');
    expect(await sidebar.eval<string[]>(`[...document.querySelectorAll('inspector-view .header-actions button')].filter((b) => b.offsetWidth > 0).map((b) => b.textContent.trim())`))
      .toEqual(['Sources', 'Editor']);
    sidebar.close();
  });
});
