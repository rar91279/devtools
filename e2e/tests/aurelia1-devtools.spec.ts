import { test, expect, type BrowserContext, type ConsoleMessage, type Page } from '@playwright/test';
import { runTool } from '../helpers/agent-tool';
import { lineIn } from '../helpers/fixture-line';
import { stable } from '../helpers/stable';
import { countTreeChanges, waitForRow } from '../helpers/row-wait';
import { PANEL_VM, builtVersion, chooseRowAction, connectSidebar, expectAppSource, frontend, inspectInElements, launchWithDevTools, openInternals, openPanelReady, realKey, SELECTED_PANEL, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// The Aurelia 1 fixture (e2e/fixtures/aurelia1-app, a webpack build of aurelia-framework 1.4) in real DevTools: devtools.ts injects the hook
// and every call goes through inspectedWindow.eval, so the v1 branches run exactly as a user sees them.

const V1_URL = 'http://localhost:4175/';
const js = JSON.stringify;
const ROW = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const VISIBLE_ROWS = `[...document.querySelectorAll('[role=treeitem]')].filter((r) => r.checkVisibility()).map((r) => r.querySelector('.node-name').textContent.trim())`;
const PANEL_INSPECTOR = '#panel-components inspector-view';
// Each Injected services row as "<facts after the kind> [in N containers] | <title>"
const DEP_LINES = (scope: string) => `[...document.querySelectorAll('${scope} .dep-row')].map((r) => { const c = r.cloneNode(true); c.querySelectorAll('.dep-kind, .dep-kind + .dep-sep, .dep-shadow-short').forEach((e) => e.remove()); return (c.querySelector('.dep-facts').textContent + ' ' + (c.querySelector('.dep-shadow')?.textContent ?? '')).replace(/\\s+/g, ' ').trim() + ' | ' + r.title; })`;
const SIDEBAR_INSPECTOR = 'sidebar-app inspector-view';

const propertyRow = (scope: string, name: string) =>
  `[...document.querySelectorAll(${js(`${scope} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const propertyValue = (cdp: Cdp, scope: string, name: string) => cdp.eval<string | undefined>(`${propertyRow(scope, name)}?.querySelector('.property-value')?.textContent.trim()`);
const inspectorText = (cdp: Cdp, scope: string) => cdp.eval<string>(`document.querySelector(${js(scope)})?.innerText ?? ''`);
const sectionHeader = (scope: string, title: string) =>
  `[...document.querySelectorAll(${js(`${scope} .section-header`)})].find((h) => h.querySelector('.section-title')?.textContent.trim() === ${js(title)})`;
const expand = async (cdp: Cdp, scope: string, title: string) => {
  // again until it is open: the section can come after the name of the component, and eval swallows a click on nothing
  await expect.poll(async () => {
    await cdp.eval(openInternals(scope));
    return cdp.eval<boolean>(`(() => { const h = ${sectionHeader(scope, title)}; if (h?.getAttribute('aria-expanded') === 'false') h.click(); return h?.getAttribute('aria-expanded') === 'true'; })()`);
  }).toBe(true);
};
const sectionText = (cdp: Cdp, scope: string, title: string) => cdp.eval<string>(`${sectionHeader(scope, title)}?.closest('section')?.innerText ?? ''`);
const editValue = (cdp: Cdp, scope: string, name: string, value: string) =>
  cdp.eval(`(async () => { const row = ${propertyRow(scope, name)}; row.querySelector('.property-value').click(); await new Promise((r) => setTimeout(r, 50)); const input = row.querySelector('.property-editor'); input.value = ${js(value)}; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
const showTab = (panel: Cdp, tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${js(tab)} || t.id === ${js(`tab-${tab.toLowerCase()}`)}).click(), true)`);
const PLUGIN_OPTIONS = `[...document.querySelectorAll('#panel-plugins [role=option] .timeline-title')].map((o) => o.textContent.trim())`;
const choosePlugin = (panel: Cdp, label: string) =>
  expect.poll(() => panel.eval<boolean>(`(() => { const option = [...document.querySelectorAll('#panel-plugins [role=option]')].find((o) => o.querySelector('.timeline-title').textContent.trim() === ${js(label)}); option?.click(); return !!option; })()`)).toBe(true);
const visiblePanelText = (panel: Cdp, id: string) => panel.eval<string>(`document.getElementById(${js(id)})?.innerText ?? ''`);

const PROFILER_ROWS = `[...document.querySelectorAll('#panel-profiler [role="tree"] [role="treeitem"]')].map((el) => el.getAttribute('aria-label'))`;
const PROFILER_SELECTED = `document.querySelector('#panel-profiler [role="listbox"][aria-label="Activities"] [aria-selected="true"]')?.getAttribute('aria-label') ?? ''`;
const PROFILER_LEGEND = `[...document.querySelectorAll('#panel-profiler [role="toolbar"][aria-label="Row types"] button .btn-text')].map((b) => b.textContent.trim())`;

async function recordProfile(panel: Cdp, app: Page, act: () => Promise<void>) {
  await showTab(panel, 'Profiler');
  const record = `document.querySelector('#panel-profiler .record-btn')`;
  await panel.eval(`(${record}.click(), true)`);
  await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('true');
  await act();
  await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
  await panel.eval(`(${record}.click(), true)`);
  await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('false');
}

async function profilerRowDetail(panel: Cdp, rowName: string, shown = rowName): Promise<string> {
  await panel.eval(`([...document.querySelectorAll('#panel-profiler [role="tree"] [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${js(`${rowName}, `)})).click(), true)`);
  const detail = `[...document.querySelectorAll('#panel-profiler .detail-name, #panel-profiler .detail-meta')].map((e) => e.textContent.trim()).join(' · ')`;
  await expect.poll(() => panel.eval<string>(detail)).toContain(shown);
  return panel.eval<string>(detail);
}

async function openV1(context: BrowserContext): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(V1_URL);
  await expect(app.locator('counter').first()).toBeVisible();
  return app;
}

/** With `app`, also waits for the hook `methods` the test calls in the page and for the panel to detect the app */
async function openPanel(port: string, app?: Page, methods?: string[]): Promise<Cdp> {
  const panel = app ? await openPanelReady(port, app, methods) : await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await countTreeChanges(panel);
  await waitForRow(panel, 'counter');
  return panel;
}

async function selectRow(panel: Cdp, name: string) {
  await panel.eval(`(${ROW(name)}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`${ROW(name)}.getAttribute('aria-selected')`)).toBe('true');
  await expect.poll(() => panel.eval<string>(`document.querySelector('${PANEL_INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

function aureliaLogs(app: Page) {
  const messages: ConsoleMessage[] = [];
  app.on('console', (message) => {
    if (message.text().includes('[Aurelia DevTools]')) messages.push(message);
  });
  return messages;
}

test.describe('Aurelia 1 in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('panel shell and Components tree: v1 label, containerless badge only on plain-note, search, route swap and reload', async () => {
    const app = await openV1(context);
    const errors: string[] = [];
    app.on('pageerror', (e) => errors.push(e.message));
    const panel = await openPanel(port);

    expect(await panel.eval<string>(`document.querySelector('panel-app').innerText`)).toContain('Aurelia 1');
    expect(await panel.eval<boolean>(`!!document.querySelector('panel-app [role=alert]')`)).toBe(false);
    const names = await panel.eval<string[]>(VISIBLE_ROWS);
    expect(names).toEqual(expect.arrayContaining(['counter', 'user-card', 'counter[highlight]', 'div[highlight]', 'p[highlight]', 'plain-note']));
    expect(names).not.toContain('a[route-href]');
    const labels = await panel.eval<string[]>(`[...document.querySelectorAll('[role=treeitem]')].map((r) => r.getAttribute('aria-label'))`);
    expect(labels.filter((l) => /no host element/.test(l))).toEqual([expect.stringContaining('plain-note')]);
    expect(await panel.eval<string[]>(`[...${ROW('plain-note')}.querySelectorAll('.node-kind')].map((b) => b.textContent.trim())`)).toEqual(['no host element']);
    expect(await panel.eval<string>(`${ROW('div[highlight]')}.getAttribute('aria-label')`)).toBe('div[highlight], attribute');

    await panel.eval(`(() => { const s = document.querySelector('#panel-components .tree-search input'); s.value = 'counter'; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS)).not.toContain('user-card');
    expect(await panel.eval<string[]>(VISIBLE_ROWS)).toContain('counter');
    await panel.eval(`(() => { const s = document.querySelector('#panel-components .tree-search input'); s.value = 'route-href'; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS)).not.toContain('counter');
    expect(await panel.eval<string[]>(VISIBLE_ROWS)).toContain('a[route-href]');
    await panel.eval(`(() => { const s = document.querySelector('#panel-components .tree-search input'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);

    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS)).toContain('counter');
    expect(await panel.eval<string[]>(VISIBLE_ROWS)).not.toContain('a[route-href]');

    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();
    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS), { timeout: 10000 }).toEqual(expect.arrayContaining(['counter', 'message-log']));
    await app.goBack();
    await expect(app.locator('message-log')).toHaveCount(0);
    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS), { timeout: 10000 }).not.toContain('message-log');
    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();

    await app.reload();
    await expect(app.locator('message-log')).toBeVisible();
    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS), { timeout: 15000 }).toEqual(expect.arrayContaining(['counter', 'message-log']));
    expect(await panel.eval<string>(`document.querySelector('panel-app').innerText`)).toContain('Aurelia 1');
    expect(errors).toEqual([]);
    panel.close();
  });

  test('the Components tree shows the app root, a counted tree and no Still activating toggle', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    expect(await panel.eval<string>(`document.querySelector('[role=treeitem][aria-level="1"] .node-name')?.textContent.trim()`)).toBe('app');
    expect(await panel.eval<boolean>(`!!document.querySelector('#panel-components .pending-only')`)).toBe(false);
    const kinds = await panel.eval<{ elements: number; attributes: number }>(`(() => {
      const counts = { elements: 0, attributes: 0 };
      const visit = (nodes) => nodes.forEach((n) => (n.kind === 'custom-element' ? counts.elements++ : n.kind === 'custom-attribute' && n.name !== 'route-href' && counts.attributes++, visit(n.children)));
      visit(document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.componentsTab.snapshot.apps);
      return counts;
    })()`);
    expect(kinds.attributes).toBeGreaterThan(0);
    expect(await panel.eval<string[]>(`[...document.querySelectorAll('footer[aria-label="Status"] .status-item')].map((item) => item.textContent.trim())`)).toEqual([`${kinds.elements} components`, `${kinds.attributes} attribute${kinds.attributes === 1 ? '' : 's'}`]);
    panel.close();
  });

  test('template controller rows, the shadow DOM badge and Components only', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    const ROWS = `[...document.querySelectorAll('#component-tree [role=treeitem]')].map((r) => [r.querySelector('.node-name').textContent.trim(), Number(r.getAttribute('aria-level'))])`;
    const badges = (name: string) => panel.eval<string[]>(`[...${ROW(name)}.querySelectorAll('.node-kind')].map((b) => b.textContent.trim())`);
    const levelOf = (rows: [string, number][], name: string) => rows.find(([n]) => n === name)?.[1];
    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS)).toContain('shadow-child');

    const rows = await panel.eval<[string, number][]>(ROWS);
    const repeatAt = rows.findIndex(([n]) => n === 'repeat');
    expect(rows.slice(repeatAt + 1, repeatAt + 3)).toEqual([['user-card', rows[repeatAt][1] + 1], ['user-card', rows[repeatAt][1] + 1]]);
    const ifAt = rows.findIndex(([n]) => n === 'if');
    expect(rows[ifAt + 1]).toEqual(['toggled-panel', rows[ifAt][1] + 1]);
    expect(await badges('shadow-child')).toContain('shadow DOM');
    expect(await badges('shadow-card')).not.toContain('shadow DOM');

    await panel.eval(`(document.querySelector('components-tab .components-only').click(), true)`);
    await expect.poll(async () => (await panel.eval<[string, number][]>(ROWS)).filter(([n]) => n === 'repeat' || n === 'if')).toEqual([]);
    const only = await panel.eval<[string, number][]>(ROWS);
    expect(levelOf(only, 'user-card')).toBe(levelOf(only, 'app')! + 1);
    panel.close();
  });

  test('inspector: bindables, properties, live pushes, inline edit and the v1 unavailable states', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Components');
    await selectRow(panel, 'counter');
    const I = PANEL_INSPECTOR;

    await expect.poll(() => propertyValue(panel, I, 'label')).toBe('"Main Counter"');
    expect(await propertyValue(panel, I, 'value')).toBe('0');
    // The observers aurelia-binding created push the change, so it does not wait for the next read of the values
    await panel.eval(`(() => { const vm = document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel; const push = vm.applyPropertyPush.bind(vm); window.__pushed = []; vm.applyPropertyPush = (payload, ...rest) => (window.__pushed.push(payload.propertyName), push(payload, ...rest)); return true; })()`);
    expect(await inspectorText(panel, I)).not.toContain('live updates are not available');

    await app.locator('counter button.increment').first().click();
    await expect.poll(() => propertyValue(panel, I, 'value'), { timeout: 1500 }).toBe('1');
    await expect.poll(() => panel.eval<string[]>('window.__pushed')).toContain('value');

    await panel.eval(`(${propertyRow(I, 'value')}.querySelector('.property-value').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${I} .property-editor')`)).toBe(true);
    await panel.eval(`(() => { const input = document.querySelector('${I} .property-editor'); input.value = '7'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
    await expect(app.locator('counter .counter-value').first()).toHaveText('7');
    await expect.poll(() => propertyValue(panel, I, 'value'), { timeout: 1500 }).toBe('7');

    const more = `${propertyRow(I, 'value')}.querySelector('button[aria-label="More actions for value"]')`;
    await panel.eval(`(${more}.click(), true)`);
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('${I} [role=menu] [role^=menuitem]')].map((i) => i.textContent.trim())`))
      .toEqual(['Log to console', 'Edit value', 'Log changes to console', 'Pause when it changes']);
    await panel.eval(`(${more}.click(), true)`);
    await expand(panel, I, 'Dependency injection');
    await expect.poll(() => sectionText(panel, I, 'Dependency injection')).toContain('EventAggregator');
    await expand(panel, I, 'Reactivity');
    await expect.poll(() => sectionText(panel, I, 'Reactivity')).toContain('@watch and getter dependencies need Aurelia 2.');
    expect(await panel.eval<string[]>(`[...document.querySelectorAll('${I} .header-actions button')].map((b) => b.textContent.trim())`)).toEqual(['Elements', 'Sources', 'Editor']);
    expect(await panel.eval<boolean>(`!!document.querySelector('${I} [data-section="updates"]')`)).toBe(true);
    await panel.eval(`(document.querySelector('${I} button[aria-label="More actions"]').click(), true)`);
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('${I} .more-menu [role=menuitem]:not(.narrow-only)')].map((i) => i.textContent.trim())`))
      .toEqual(['Log to console', 'Scroll into view', 'Copy as JSON', 'Show in Services']);
    await panel.eval(`(document.querySelector('${I} button[aria-label="More actions"]').click(), true)`);

    await selectRow(panel, 'user-card');
    await expect.poll(() => panel.eval<boolean>(`!!${sectionHeader(I, 'Definition')} && !${sectionHeader(I, 'Dependency injection')}`)).toBe(true);

    await showTab(panel, 'Components');
    await selectRow(panel, 'counter');
    await panel.eval(`(document.querySelector('${I} button[aria-label="Reveal in Elements"]').click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('elements');
    await expect.poll(() => devtools.eval<string>(`(async () => {
      const UI = await import('./ui/legacy/legacy.js');
      const SDK = await import('./core/sdk/sdk.js');
      return UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode)?.localName();
    })()`)).toBe('counter');
    devtools.close();
    panel.close();
  });

  test('Open in Sources on counter opens the Counter class in counter.js', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Components');
    await selectRow(panel, 'counter');
    const open = `document.querySelector(${js(`${PANEL_INSPECTOR} button[aria-label="Open in Sources"]`)})`;
    expect(await panel.eval<string>(`${open}.title`)).toBe('Open the component class in Sources (Alt+O)');
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('sources');
    await expectAppSource(devtools, /\/src\/components\/counter\.js +(export class Counter|constructor\(ea\))/);
    devtools.close();
    panel.close();
  });

  test('Show in Services: EventAggregator of counter in the Root container, Alt+S on service-scope selects its container', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    const I = PANEL_INSPECTOR;
    const selectedContainer = `document.querySelector('#panel-services [role=tree] [role=treeitem][aria-selected=true]')?.getAttribute('aria-label')`;
    const selectedOption = `document.querySelector('#panel-services [role=listbox] [role=option][aria-selected=true]')?.getAttribute('aria-label')`;

    await showTab(panel, 'Components');
    await selectRow(panel, 'counter');
    await expand(panel, I, 'Dependency injection');
    const showEa = `document.querySelector('${I} button[aria-label="Show EventAggregator in Services"]')`;
    await expect.poll(() => panel.eval<string>(`${showEa}?.textContent.trim()`)).toBe('EventAggregator');
    expect(await panel.eval<number>(`document.querySelectorAll('${I} .dep-show').length`)).toBe(0);
    expect(await sectionText(panel, I, 'Dependency injection')).toContain('Root container');
    await panel.eval(`(${showEa}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.getElementById('tab-services').getAttribute('aria-selected')`)).toBe('true');
    await expect.poll(() => panel.eval<string>(selectedContainer), { timeout: 10000 }).toMatch(/^Root container,/);
    await expect.poll(() => panel.eval<string>(selectedOption)).toMatch(/^EventAggregator,/);

    await showTab(panel, 'Components');
    await selectRow(panel, 'service-scope');
    await expand(panel, I, 'Dependency injection');
    await expect.poll(() => sectionText(panel, I, 'Dependency injection')).toContain('ScopedCounter');
    await panel.eval(`(document.querySelector('[role=tab]').focus(), true)`);
    await realKey(panel, 'KeyS', 's');
    await expect.poll(() => panel.eval<string>(selectedContainer), { timeout: 10000 }).toMatch(/^service-scope,/);
    await expect.poll(() => visiblePanelText(panel, 'panel-services')).toContain('ScopedCounter');
    panel.close();
  });

  test('autoinject: profile-card lists EventAggregator from Root container and Lazy.of(ApiClient), Show in Services selects the root registration', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}?profile`);
    await app.locator('.profile-card-btn').click();
    await expect(app.locator('profile-card')).toBeAttached();
    const panel = await openPanel(port);
    const I = PANEL_INSPECTOR;
    const mains = `[...document.querySelectorAll('${I} .dep-row')].map((r) => r.textContent.replace(/\\s+/g, ' ').trim() + ' | ' + r.title)`;

    await showTab(panel, 'Components');
    await waitForRow(panel, 'profile-card');
    await selectRow(panel, 'profile-card');
    await expand(panel, I, 'Dependency injection');
    await expect.poll(() => panel.eval<string[]>(mains)).toEqual([expect.stringMatching(/^ea EventAggregator class · singleton · Root container \| from Root container · singleton/),expect.stringMatching(/^Lazy\.of\(ApiClient\)/)]);
    await panel.eval(`(document.querySelector('${I} button[aria-label="Show EventAggregator in Services"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-services [role=tree] [role=treeitem][aria-selected=true]')?.getAttribute('aria-label')`), { timeout: 10000 }).toMatch(/^Root container,/);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-services [role=listbox] [role=option][aria-selected=true]')?.getAttribute('aria-label')`)).toMatch(/^EventAggregator,/);
    panel.close();
  });

  test('service-scope EventAggregator is answered by its own container and the root one is not used', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    const I = PANEL_INSPECTOR;

    await showTab(panel, 'Components');
    await selectRow(panel, 'service-scope');
    await expand(panel, I, 'Dependency injection');
    await expect.poll(() => panel.eval<string[]>(DEP_LINES(I))).toEqual([
      'new instance · service-scope | from service-scope · singleton; a new instance for this component',
      "this component's container | this component's container",
      'singleton · service-scope in 2 containers | from service-scope · singleton; also registered in Root container (not used)',
      'singleton · Root container | from Root container · singleton; from the parent container',
    ]);
    panel.close();
  });

  test('Parent.of row: Parent.of(EventAggregator) on service-scope comes from the parent container, not its own', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    const I = PANEL_INSPECTOR;
    const parentRow = `[...document.querySelectorAll('${I} .dep-row')].find((r) => r.title.includes('from the parent container'))`;

    await showTab(panel, 'Components');
    await selectRow(panel, 'service-scope');
    await expand(panel, I, 'Dependency injection');
    await expect.poll(() => panel.eval<boolean>(`!!${parentRow}`), { timeout: 10000 }).toBe(true);
    expect(await panel.eval<string>(`${parentRow}.title`)).toBe('from Root container · singleton; from the parent container');
    expect(await panel.eval<string>(`${parentRow}.querySelector('.dep-link, .dep-key, .dep-name').textContent.trim()`)).toBe('EventAggregator');
    expect(await panel.eval<boolean>(`!!${parentRow}.querySelector('button[aria-label="Select service-scope in Components"]')`)).toBe(false);
    panel.close();
  });

  test('panel inspector lists the custom attribute on the selected element', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Components');
    await selectRow(panel, 'counter');
    await expect.poll(() => panel.eval<boolean>(`!!${sectionHeader(PANEL_INSPECTOR, 'Custom attributes')}`), { timeout: 3000 }).toBe(true);
    panel.close();
  });

  test('console references and Log to console use the v1 view-model', async () => {
    const app = await openV1(context);
    const logs = aureliaLogs(app);
    const panel = await openPanel(port);

    await showTab(panel, 'Components');
    await selectRow(panel, 'counter');
    await expect.poll(() => app.evaluate(() => (window as any).$au0?.constructor?.name)).toBe('Counter');
    await selectRow(panel, 'user-card');
    await expect.poll(() => app.evaluate(() => (window as any).$au0?.constructor?.name)).toBe('UserCard');
    expect(await app.evaluate(() => (window as any).$au1?.constructor?.name)).toBe('Counter');

    await showTab(panel, 'Components');
    await selectRow(panel, 'counter');
    await app.locator('counter button.increment').first().click();
    await expect.poll(() => propertyValue(panel, PANEL_INSPECTOR, 'value'), { timeout: 1500 }).toBe('1');
    await panel.eval(chooseRowAction(propertyRow(PANEL_INSPECTOR, 'value'), 'Log to console'));
    await expect.poll(() => logs.length).toBe(1);
    expect(logs[0].text()).toContain('[Aurelia DevTools]%c counter.value');
    expect(await logs[0].args().at(-1)!.jsonValue()).toBe(1);
    panel.close();
  });

  test('inspectAurelia selects the v1 component in the panel and Evaluate logs to the Console', async () => {
    const app = await openV1(context);
    const logs = aureliaLogs(app);
    await expect.poll(() => app.evaluate(() => typeof (window as any).inspectAurelia), { timeout: 10000 }).toBe('function');
    expect(await app.evaluate(() => (window as any).inspectAurelia(document.querySelector('counter button.increment')))).toBe('Selecting counter in the Aurelia panel.');
    // Headless DevTools ignores panel.show() and keeps Elements selected, so the test shows the panel itself;
    // the devtools page kept the request and hands it to the panel on its first show
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`document.querySelector('${PANEL_INSPECTOR} .component-name')?.textContent.trim()`), { timeout: 15000 }).toBe('counter');
    await expect.poll(() => panel.eval<string>(`${ROW('counter')}?.getAttribute('aria-selected')`)).toBe('true');

    await expand(panel, PANEL_INSPECTOR, 'Evaluate');
    await panel.eval(`(() => { const input = document.querySelector('${PANEL_INSPECTOR} .expression-input'); input.value = 'this.value'; input.dispatchEvent(new Event('input')); return true; })()`);
    await panel.eval(`(document.querySelector('${PANEL_INSPECTOR} .run-btn').click(), true)`);
    const log = `document.querySelector('${PANEL_INSPECTOR} [aria-label="Log to console: the result of the expression"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${log}`)).toBe(true);
    await panel.eval(`(${log}.click(), true)`);
    await expect.poll(() => logs.length).toBe(1);
    expect(logs[0].text()).toContain('[Aurelia DevTools]%c this.value');
    expect(await logs[0].args().at(-1)!.jsonValue()).toBe(0);
    panel.close();
  });

  test('hover outlines the host or the containerless content, selecting plain-note inspects it, the picker selects counter', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    const overlay = app.locator('au-devtools-overlay');

    const box = await panel.eval<{ x: number; y: number }>(`(() => { const r = ${ROW('counter')}.querySelector('.node-name').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
    await expect(overlay).toHaveAttribute('data-component', 'counter');
    const outline = (await overlay.boundingBox())!;
    const host = await app.locator('counter').first().evaluate((el) => el.getBoundingClientRect().toJSON());
    for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(outline[key] - host[key])).toBeLessThanOrEqual(1);
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });

    const noteRow = await panel.eval<{ x: number; y: number }>(`(() => { ${ROW('plain-note')}.scrollIntoView({ block: 'center' }); const r = ${ROW('plain-note')}.querySelector('.node-name').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: noteRow.x, y: noteRow.y });
    await expect(overlay).toHaveAttribute('data-component', 'plain-note');
    const noteOutline = (await overlay.boundingBox())!;
    const noteText = (await app.locator('.plain-note').boundingBox())!;
    for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(noteOutline[key] - noteText[key])).toBeLessThanOrEqual(1);
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
    await selectRow(panel, 'plain-note');
    await expect.poll(() => inspectorText(panel, PANEL_INSPECTOR)).toContain('Containerless note');

    await selectRow(panel, 'user-card');
    await panel.eval(`(document.querySelector('button[aria-keyshortcuts="Alt+P"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('button[aria-keyshortcuts="Alt+P"]').getAttribute('aria-pressed')`)).toBe('true');
    const note = (await app.locator('.plain-note').boundingBox())!;
    await app.mouse.move(note.x + note.width / 2, note.y + note.height / 2);
    expect(await stable(() => overlay.getAttribute('data-component'))).not.toBe('plain-note');
    const button = (await app.locator('counter .counter-label').first().boundingBox())!;
    await app.mouse.move(button.x + 2, button.y + 2);
    await expect.poll(() => panel.eval<boolean>(`${ROW('counter')}.classList.contains('picker-hover')`)).toBe(true);
    await app.mouse.click(button.x + 2, button.y + 2);
    await expect.poll(() => panel.eval<string>(`${ROW('counter')}.getAttribute('aria-selected')`)).toBe('true');
    expect(await panel.eval<number>(`document.querySelectorAll('.picker-hover').length`)).toBe(0);
    panel.close();
  });

  test('hovering the repeat row outlines its repeated user-cards from the first one on', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    const overlay = app.locator('au-devtools-overlay');
    await expect(app.locator('user-card').nth(1)).toBeVisible();
    const at = await panel.eval<{ x: number; y: number }>(`(() => { ${ROW('repeat')}.scrollIntoView({ block: 'center' }); const r = ${ROW('repeat')}.querySelector('.node-name').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at.x, y: at.y });
    await expect(overlay).toHaveAttribute('data-component', 'repeat');
    const outline = (await overlay.boundingBox())!;
    const cards = await app.locator('user-card').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
    expect(Math.abs(outline.x - Math.min(...cards.map((c) => c.x)))).toBeLessThanOrEqual(1);
    expect(Math.abs(outline.y - cards[0].y)).toBeLessThanOrEqual(1);
    expect(Math.abs(outline.y + outline.height - cards[cards.length - 1].bottom)).toBeLessThanOrEqual(1);
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });
    panel.close();
  });

  test('Timeline shows every chip and records clicks with their component; Store logs aurelia-store actions and jumps; Flash is disabled', async () => {
    const app = await openV1(context);
    const errors: string[] = [];
    app.on('pageerror', (e) => errors.push(e.message));
    const panel = await openPanel(port, app, ['configureTimeline', 'getTimeline']);

    await showTab(panel, 'Timeline');
    const chips = `[...document.querySelectorAll('.timeline-layers .layer-chip')].map((c) => c.textContent.replace('✓', '').trim())`;
    await expect.poll(() => panel.eval<string[]>(chips), { timeout: 15000 }).toEqual(['DOM events', 'Messages', 'Navigation', 'Errors', 'Warnings', 'Store']);
    const timelineText = await visiblePanelText(panel, 'panel-timeline');
    expect(timelineText).not.toContain('Aurelia 1:');
    expect(timelineText).toContain('Press Record, use the app, then press Stop. DOM events, messages and navigations show up here.');

    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    await app.locator('counter button.increment').first().click();
    await app.locator('.delegate-btn').click();
    const clickRows = () => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline().rows.filter((r: any) => r.layer === 'events').map((r: any) => [r.title, r.detail.handler, r.componentName]));
    await expect.poll(clickRows).toEqual([['click', 'increment()', 'counter'], ['click', 'increment()', 'app']]);
    await app.locator('a.nav-about').click();
    await expect(app.locator('p.about-page')).toBeVisible();
    await app.locator('a.nav-user').click();
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const rows = () => panel.eval<Array<[string, string]>>(`[...document.querySelectorAll('#panel-timeline [role=option]')].map((o) => [o.querySelector('.timeline-title').textContent.trim(), o.querySelector('.timeline-component').textContent.trim()])`);
    const titles = async () => (await rows()).map(([title]) => title);
    await expect.poll(async () => (await rows()).filter(([title]) => title.startsWith('click'))).toEqual([['click → increment()', 'app'], ['click → increment()', 'counter']]);
    await expect.poll(async () => (await titles()).filter((t) => t.startsWith('Navigated to')).length, { timeout: 5000 }).toBe(2);
    expect((await stable(titles)).filter((t) => t.startsWith('Navigating to'))).toEqual([]);
    expect((await rows()).filter(([t]) => t.startsWith('Navigated to'))).toEqual([['Navigated to /users/1', 'user-detail'], ['Navigated to /about', 'about-page']]);
    // user-detail is unbound by Back, so its link is followed while it is still shown; the hidden Components tab reads the tree when the link shows it
    const index = (await titles()).indexOf('Navigated to /users/1');
    await panel.eval(`(document.querySelectorAll('#panel-timeline [role=option]')[${index}].click(), true)`);
    await panel.eval(`([...document.querySelectorAll('#panel-timeline .timeline-detail button')].find((b) => b.textContent.trim() === 'Select in Components').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${ROW('user-detail')}?.getAttribute('aria-selected') ?? ''`)).toBe('true');
    await showTab(panel, 'Timeline');
    await app.goBack();
    await expect(app.locator('p.about-page')).toBeVisible();
    await expect.poll(async () => (await titles()).filter((t) => t === 'Navigated to /about').length, { timeout: 5000 }).toBe(2);
    expect((await stable(titles)).filter((t) => !/^(Navigating to|Navigated to) \/|^Page loaded at \/|^counter:changed$|^click → increment\(\)$/.test(t))).toEqual([]);
    expect(await titles()).toContain('counter:changed');
    expect((await titles()).filter((t) => t.startsWith('Page loaded at'))).toHaveLength(1);

    await showTab(panel, 'Store');
    const storeLabels = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`);
    await expect.poll(() => storeLabels(), { timeout: 10000 }).toEqual(['@init']);
    const storeText = await visiblePanelText(panel, 'panel-store');
    expect(storeText).not.toContain('Store: default');
    expect(storeText).not.toContain('Reset');
    expect(storeText).toContain('Only the initial state so far. Actions the app dispatches appear here.');
    await app.locator('.add-todo-btn').click();
    await expect.poll(() => storeLabels()).toEqual(['addTodo', '@init']);
    const storeTimes = await panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-time')].map((el) => el.textContent.trim())`);
    expect(storeTimes.every((time) => /^\d{2}:\d{2}:\d{2}\.\d{3}$/.test(time))).toBe(true);
    await expect(app.locator('.store-state')).toHaveText('1 todos, filter all');
    await panel.eval(`(document.querySelector('#panel-store [role=option]').click(), true)`);
    const changes = `[...document.querySelectorAll('#panel-store .store-change')].map((c) => c.innerText.replace(/\\s+/g, ' ').trim())`;
    await expect.poll(() => panel.eval<string[]>(changes)).toEqual(['+ todos[0] : {id: 1, text: "Todo 1"}']);
    await panel.eval(`(document.querySelector('#panel-store button[aria-label="Dispatch an action"]').click(), true)`);
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('#store-dispatch-action option')].map((o) => o.value)`)).toEqual(['addTodo', 'toggleFilter']);
    await panel.eval(`(() => { const f = document.getElementById('store-dispatch-input'); f.value = '["From DevTools"]'; f.dispatchEvent(new Event('input')); document.querySelector('#store-dispatch .messaging-publish-send').click(); return true; })()`);
    await expect(app.locator('.store-state')).toHaveText('2 todos, filter all');
    await expect.poll(() => storeLabels()).toEqual(['addTodo', 'addTodo', '@init']);
    await panel.eval(`([...document.querySelectorAll('#panel-store [role=option]')].at(-1).click(), true)`);
    await panel.eval(`(document.querySelector('#panel-store .store-jump').click(), true)`);
    await expect(app.locator('.store-state')).toHaveText('0 todos, filter all');
    await panel.eval(`(document.querySelector('footer[aria-label="Status"] button[aria-label="Refresh store state"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent`)).toContain('2 actions');
    expect(await storeLabels()).toEqual(['addTodo', 'addTodo', '@init']);
    expect(await panel.eval<boolean>(`!!document.querySelector('#panel-store .notice-error')`)).toBe(false);
    await panel.eval(`(() => { const row = [...document.querySelectorAll('#panel-store .property-row')].find((r) => r.querySelector('.property-name').textContent === 'filter'); row.querySelector('.property-value.editable').click(); return true; })()`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-store .property-editor')`)).toBe(true);
    await panel.eval(`(() => { const input = document.querySelector('#panel-store .property-editor'); input.value = 'open'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
    await expect(app.locator('.store-state')).toHaveText('0 todos, filter open');
    await expect.poll(() => storeLabels()).toEqual(['@edit filter', 'addTodo', 'addTodo', '@init']);

    await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#settings-page .settings-about')`)).toBe(true);
    expect(await panel.eval<string[]>(`[...document.querySelectorAll('.settings-about > span')].map((s) => s.textContent.trim())`)).toEqual([`Aurelia DevTools ${builtVersion()}`, 'Unofficial fork - original by Aurelia Team', 'Aurelia 1 on this page', 'User guide · Aurelia home page · Aurelia docs']);
    expect(errors).toEqual([]);
    panel.close();
  });

  test('Track updates flashes counter, counts it, lists value in text in Updates, and Alt+U turns it off', async () => {
    const app = await openV1(context);
    const errors: string[] = [];
    app.on('pageerror', (e) => errors.push(e.message));
    const panel = await openPanel(port);
    const flashNames = () => app.evaluate(() => ((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getUpdateFlashes?.() ?? []).map((f: { name: string }) => f.name));
    const increment = () => app.evaluate(() => (document.querySelector('counter button.increment') as HTMLButtonElement).click());

    expect(await panel.eval<boolean>(`!!document.querySelector('components-tab .clear-counts')`)).toBe(false);
    await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('update-highlight-help')`)).toBe(true);
    await panel.eval(`([...document.querySelectorAll('#settings-page label')].find((l) => l.textContent.trim() === 'Track updates').querySelector('input').click(), true)`);
    await expect.poll(() => panel.eval<string | null>(`localStorage.getItem('au-devtools.updateHighlight')`)).toBe('true');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('components-tab .clear-counts')`)).toBe(true);
    await panel.eval(`([...document.querySelectorAll('#settings-page label')].find((l) => l.textContent.trim() === 'Outline updates on the page').querySelector('input').click(), true)`);
    await expect.poll(() => panel.eval<string | null>(`localStorage.getItem('au-devtools.updateOutline')`)).toBe('true');
    expect(await panel.eval<boolean>(`!!document.querySelector('#settings-page .notice-error')`)).toBe(false);
    await panel.eval(`(document.querySelector('#settings-page .settings-back').click(), true)`);

    await showTab(panel, 'Components');
    await selectRow(panel, 'counter');
    await expand(panel, PANEL_INSPECTOR, 'Updates');
    await expect.poll(async () => {
      await increment();
      return flashNames();
    }, { timeout: 10000 }).toContain('counter');
    await expect.poll(() => panel.eval<string>(`${ROW('counter')}.querySelector('.node-kind.count')?.textContent.trim() ?? ''`)).toMatch(/^\d+ updates?$/);
    await expect.poll(async () => {
      await increment();
      return panel.eval<string[]>(`[...document.querySelectorAll('${PANEL_INSPECTOR} .recent-update')].map((row) => row.textContent.replace(/\\s+/g, ' ').trim().replace(/(\\d+ → )?\\d+$/, ''))`);
    }, { timeout: 10000 }).toContain('value in text: ');
    expect(await panel.eval<string>(`document.querySelector('${PANEL_INSPECTOR} .recent-updates').textContent`)).toContain('click → increment()');

    await panel.eval(`(document.querySelector('[role=tab]').focus(), true)`);
    await realKey(panel, 'KeyU', 'u');
    await expect.poll(() => panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent.trim()`)).toBe('Track updates off');
    // a check that nothing flashes: once the earlier boxes have faded, a click draws none in the next frame
    await expect.poll(async () => {
      if ((await flashNames()).length) return ['an earlier box is still fading'];
      await increment();
      await app.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      return flashNames();
    }, { timeout: 10000 }).toEqual([]);
    expect(errors).toEqual([]);
    panel.close();
  });

  test('Timeline lists the aurelia-logging warning of Warn twice as one row naming app', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port, app, ['configureTimeline']);
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    await app.locator('button.warn-btn').click();
    const warningTitles = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-timeline .timeline-row.layer-warnings .timeline-title')].map((t) => t.textContent.trim())`);
    await expect.poll(warningTitles).toEqual(['WARN [fixture] Fixture warning (2 times)']);
    expect(await panel.eval<string>(`document.querySelector('#panel-timeline .timeline-row.layer-warnings .timeline-component').textContent.trim()`)).toBe('app');
    await panel.eval(`(document.querySelector('#panel-timeline .timeline-row.layer-warnings').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline [aria-label="Details"] .timeline-component-link')?.textContent.trim() ?? ''`)).toBe('Select in Components');
    panel.close();
  });

  test('Timeline lists the attached throw of Throw in attached as one Errors row naming failing-panel', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port, app, ['configureTimeline']);
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    await app.locator('button.fail-attached-btn').click();
    const errorRows = () => panel.eval<Array<[string, string]>>(`[...document.querySelectorAll('#panel-timeline .timeline-row.layer-errors')].map((o) => [o.querySelector('.timeline-title').textContent.trim(), o.querySelector('.timeline-component').textContent.trim()])`);
    await expect.poll(errorRows).toEqual([['Fixture attached failure', 'failing-panel']]);
    expect(await stable(errorRows)).toEqual([['Fixture attached failure', 'failing-panel']]);
    panel.close();
  });

  test('Timeline and Router History give a link click and Back their trigger', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port, app, ['configureTimeline']);
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    await app.locator('a.nav-about').click();
    await expect(app.locator('p.about-page')).toBeVisible();
    await app.locator('a.nav-user').click();
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    await app.goBack();
    await expect(app.locator('p.about-page')).toBeVisible();

    const titles = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-timeline [role=option] .timeline-title')].map((t) => t.textContent.trim())`);
    await expect.poll(async () => (await titles()).filter((t) => t.startsWith('Navigated to')), { timeout: 10000 }).toEqual(['Navigated to /about', 'Navigated to /users/1', 'Navigated to /about']);
    const triggerOf = async (index: number) => {
      await panel.eval(`([...document.querySelectorAll('#panel-timeline [role=option]')].filter((o) => o.querySelector('.timeline-title').textContent.trim().startsWith('Navigated to'))[${index}].click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .timeline-detail')?.innerText ?? ''`)).toContain('Trigger');
      return panel.eval<string>(`document.querySelector('#panel-timeline .timeline-detail').innerText.match(/Trigger\\W*(link or code|back or forward)/)?.[1] ?? ''`);
    };
    expect(await triggerOf(2)).toBe('link or code');
    expect(await triggerOf(1)).toBe('link or code');
    expect(await triggerOf(0)).toBe('back or forward');

    await showTab(panel, 'Router');
    await showTab(panel, 'History');
    const ended = `[...document.querySelectorAll('#panel-history [role="option"]')].map((row) => row.textContent.replace(/\\s+/g, ' ').trim()).filter((t) => / by /.test(t))`;
    await expect.poll(() => panel.eval<string[]>(ended), { timeout: 10000 }).toEqual([
      expect.stringMatching(/about [\d,]+ ms · by back or forward$/),
      expect.stringMatching(/users\/1 [\d,]+ ms · by link or code$/),
      expect.stringMatching(/about [\d,]+ ms · by link or code$/),
    ]);
    panel.close();
  });

  test('Router lists the v1 routes with the redirect, navigates and records History with the redirect', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Router');
    const route = (label: string) => `[...document.querySelectorAll('#panel-router [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${js(label + ',')}))`;
    await expect.poll(() => panel.eval<string>(`${route('old-users')}?.getAttribute('aria-label') ?? ''`), { timeout: 10000 }).toContain('redirects to users/1');
    for (const path of ['about', 'users/:id', 'reports']) expect(await panel.eval<boolean>(`!!${route(path)}`)).toBe(true);

    await panel.eval(`(() => { const input = document.querySelector('#panel-router input[aria-label^="Navigate"]') ?? document.querySelector('#panel-router .navigate-input'); input.value = '/about'; input.dispatchEvent(new Event('input')); return true; })()`);
    const go = `[...document.querySelectorAll('#panel-router button')].find((b) => b.textContent.trim() === 'Go')`;
    // enabled once the typed path is rendered
    await expect.poll(() => panel.eval<boolean>(`${go}.disabled`)).toBe(false);
    await panel.eval(`(${go}.click(), true)`);
    await expect(app).toHaveURL(/\/about$/);
    await expect.poll(() => panel.eval<string | null>(`${route('about')}?.getAttribute('aria-describedby') ?? null`), { timeout: 10000 }).not.toBeNull();
    // the routes are read right after Go, some time before the event of the navigation; History chooses its row as it opens
    await expect.poll(() => panel.eval<string>(`${PANEL_VM}.routerTab.history[0]?.path`)).toBe('/about');
    await showTab(panel, 'History');
    const history = `[...document.querySelectorAll('#panel-history [role="option"]')].map((row) => row.textContent.replace(/\\s+/g, ' ').trim())`;
    await expect.poll(() => panel.eval<string[]>(history), { timeout: 10000 }).toContainEqual(expect.stringMatching(/\/about [\d,]+ ms/));
    const chosen = `document.querySelector('#panel-history [aria-selected="true"] .router-path')?.textContent ?? ''`;
    await expect.poll(() => panel.eval<string>(chosen)).toBe('/about');
    await panel.eval(`(() => { const input = document.querySelector('#panel-router input[aria-label^="Navigate"]') ?? document.querySelector('#panel-router .navigate-input'); input.value = '/old-users'; input.dispatchEvent(new Event('input')); return true; })()`);
    await panel.eval(`([...document.querySelectorAll('#panel-router button')].find((b) => b.textContent.trim() === 'Go').click(), true)`);
    await expect(app).toHaveURL(/\/users\/1$/);
    await showTab(panel, 'History');
    await expect.poll(() => panel.eval<string[]>(history), { timeout: 10000 }).toContainEqual(expect.stringMatching(/\/users\/1 [\d,]+ ms · redirected from \/old-users( · by [a-z ]+)?$/));
    expect(await panel.eval<string>(chosen)).toBe('/about');

    await panel.eval(`(() => { const input = document.querySelector('#panel-router .navigate-input'); input.value = '/users/locked'; input.dispatchEvent(new Event('input')); return true; })()`);
    await panel.eval(`([...document.querySelectorAll('#panel-router button')].find((b) => b.textContent.trim() === 'Go').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.getElementById('router-navigate-result')?.textContent ?? ''`)).toBe('Navigation to /users/locked was cancelled by canActivate of UserDetail');
    await expect.poll(() => panel.eval<string[]>(history)).toContainEqual(expect.stringMatching(/users\/locked cancelled by canActivate of UserDetail$/));
    // Aurelia 1 puts back the address before the redirect
    await expect(app).toHaveURL(/\/old-users$/);
    const outcome = `document.querySelector('#panel-router .navigation-outcome')?.textContent ?? ''`;
    const params = `!!document.querySelector('#panel-router .router-detail [role="region"][aria-label="Params"]')`;
    const row = (words: string) => `([...document.querySelectorAll('#panel-history [role="option"]')].find((el) => el.textContent.includes(${js(words)})).click(), true)`;
    await panel.eval(row('users/locked'));
    await expect.poll(() => panel.eval<string>(outcome)).toBe('/users/locked cancelled by canActivate of UserDetail');
    expect(await panel.eval<boolean>(params)).toBe(false);
    expect(await panel.eval<boolean>(`!!document.getElementById('router-navigate-result')`)).toBe(false);
    // the redirect led to the page that is still open
    await panel.eval(row('redirected from /old-users'));
    await expect.poll(() => panel.eval<boolean>(params)).toBe(true);
    expect(await panel.eval<string>(outcome)).toBe('');

    const historyLength = await app.evaluate(() => history.length);
    await showTab(panel, 'Routes');
    await panel.eval(`(() => { const input = document.querySelector('#panel-router .navigate-input'); input.value = '/users/2'; input.dispatchEvent(new Event('input')); return true; })()`);
    await expect.poll(() => panel.eval<string>(`document.getElementById('router-navigate-result')?.textContent ?? ''`)).toBe('Matches users/:id · id = 2');
    await expect(app).toHaveURL(/\/old-users$/);
    expect(await app.evaluate(() => history.length)).toBe(historyLength);

    const field = `document.querySelector('#panel-router .navigate-input').value`;
    const button = `document.querySelector('#panel-router .use-in-navigate')?.textContent.trim() ?? ''`;
    await panel.eval(`(${route('users/:id')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(button)).toBe('Use in Navigate');
    await panel.eval(`(${route('about')}.click(), ${route('about')}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), true)`);
    await expect.poll(() => panel.eval<string>(field)).toBe('/about');
    await expect.poll(() => panel.eval<string>(button)).toBe('Navigate');
    await expect(app).toHaveURL(/\/old-users$/);
    await panel.eval(`(document.querySelector('#panel-router .use-in-navigate').click(), true)`);
    await expect(app).toHaveURL(/\/about$/);
    panel.close();
  });

  test('Router names the guard behind a redirect route', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}?chain`);
    await expect(app.locator('.home-page')).toBeVisible();
    const panel = await openPanel(port, app, ['getRouterSnapshot']);
    await showTab(panel, 'Router');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-router .navigate-input')`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(() => { const input = document.querySelector('#panel-router .navigate-input'); input.value = '/old-locked'; input.dispatchEvent(new Event('input')); return true; })()`);
    const go = `[...document.querySelectorAll('#panel-router button')].find((b) => b.textContent.trim() === 'Go')`;
    await expect.poll(() => panel.eval<boolean>(`!!${go} && !${go}.disabled`)).toBe(true);
    await panel.eval(`(${go}.click(), true)`);
    await showTab(panel, 'History');
    const rows = `[...document.querySelectorAll('#panel-history [role="option"]')].map((el) => el.textContent.replace(/\\s+/g, ' ').trim())`;
    await expect.poll(() => panel.eval<string[]>(rows), { timeout: 10000 }).toContainEqual(expect.stringMatching(/\/old-locked cancelled by canActivate of UserDetail$/));
    await expect(app.locator('.home-page')).toBeVisible();
    panel.close();
  });

  test('Router and an agent name the page that refuses to leave', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}draft?unsaved`);
    await expect(app.locator('.draft-page')).toBeVisible();
    const panel = await openPanel(port, app, ['getRouterSnapshot']);
    expect((await runTool(app, 'aurelia_timeline', { action: 'start' })).recording).toBe(true);
    await app.locator('a.nav-about').click();
    const guard = 'canDeactivate of DraftPage';
    const refused = async () => (await runTool(app, 'aurelia_timeline', { action: 'rows', layer: 'navigation', limit: 500 })).rows.map((row: { payload?: { guard?: string } }) => row.payload?.guard);
    await expect.poll(refused, { timeout: 10000 }).toContain(guard);
    await runTool(app, 'aurelia_timeline', { action: 'stop' });
    await expect(app.locator('.draft-page')).toBeVisible();

    await showTab(panel, 'Router');
    await showTab(panel, 'History');
    const row = `[...document.querySelectorAll('#panel-history [role="option"]')].find((el) => el.textContent.includes('/about'))`;
    await expect.poll(() => panel.eval<string>(`${row}?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`), { timeout: 10000 }).toMatch(/\/about cancelled by canDeactivate of DraftPage$/);
    await panel.eval(`(${row}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-router .navigation-outcome')?.textContent ?? ''`)).toBe(`/about cancelled by ${guard}`);

    await app.locator('.draft-page .unsaved').uncheck();
    await app.locator('a.nav-about').click();
    await expect(app.locator('p.about-page')).toBeVisible();
    panel.close();
  });

  test('Router shows the v1 pipeline step, the active route hooks, the app root on / and opens UserDetail in Sources', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Router');
    // the field exists once the tab has read the router; eval swallows a throw, so a missing field would skip Go silently
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-router .navigate-input')`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(() => { const input = document.querySelector('#panel-router .navigate-input'); input.value = '/users/1'; input.dispatchEvent(new Event('input')); return true; })()`);
    await expect.poll(() => panel.eval<boolean>(`[...document.querySelectorAll('#panel-router button')].some((b) => b.textContent.trim() === 'Go' && !b.disabled)`)).toBe(true);
    await panel.eval(`([...document.querySelectorAll('#panel-router button')].find((b) => b.textContent.trim() === 'Go').click(), true)`);
    await expect(app).toHaveURL(/\/users\/1$/);
    const route = (label: string) => `[...document.querySelectorAll('#panel-router [role="treeitem"]')].find((el) => el.getAttribute('aria-label').split(',')[0] === ${js(label)})`;
    const select = async (label: string) => {
      await expect.poll(() => panel.eval<boolean>(`!!${route(label)}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${route(label)}.click(), true)`);
    };
    const hookRows = `[...document.querySelectorAll('#panel-router .route-hook')].map((r) => r.querySelector('.property-name').textContent.trim() + ' ' + r.querySelector('.route-hook-owner').textContent.trim())`;
    const open = `document.querySelector('#panel-router button.nav-sources')`;

    await select('users/:id');
    await expect.poll(() => panel.eval<string[]>(hookRows)).toEqual(['canActivate UserDetail', 'activate UserDetail']);
    expect(await panel.eval<string | null>(`${open}.getAttribute('aria-disabled')`)).not.toBe('true');

    await select('(root)');
    await expect.poll(() => panel.eval<string[]>(hookRows)).toEqual(['authorize AuthorizeStep (pipeline)']);
    expect(await panel.eval<[string | null, string | null]>(`[${open}.getAttribute('aria-disabled'), ${open}.getAttribute('aria-label')]`)).toEqual([null, 'Open app in Sources']);

    await select('reports');
    await expect.poll(() => visiblePanelText(panel, 'panel-router')).toContain('Hooks are shown while this route is active.');
    expect(await panel.eval<string>(`${open}.title`)).toBe("Open the route first: Aurelia 1 keeps only the active route's component");

    await select('users/:id');
    await expect.poll(() => panel.eval<string | null>(`${open}.getAttribute('aria-disabled')`)).not.toBe('true');
    await panel.eval(`(${open}.click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('sources');
    await expectAppSource(devtools, /\/src\/pages\/user-detail\.js +(export class UserDetail|constructor\(\))/);
    devtools.close();
    panel.close();
  });

  test('the Route section of user-detail reads the router on /users/1 and Show in Router selects users/:id', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openPanel(port);
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('user-detail')}`), { timeout: 10000 }).toBe(true);
    await selectRow(panel, 'user-detail');
    // one click right after the selection was lost once in three runs, so expand until the section reads
    await expect.poll(async () => (await expand(panel, PANEL_INSPECTOR, 'Route'), sectionText(panel, PANEL_INSPECTOR, 'Route')), { timeout: 10000 }).toContain('/users/1');
    expect(await sectionText(panel, PANEL_INSPECTOR, 'Route')).toMatch(/^id\s*:\s*1$/m);

    const show = `document.querySelector(${js(`${PANEL_INSPECTOR} button[aria-label="Show in Router: /users/1"]`)})`;
    await panel.eval(`(${show}.click(), true)`);
    const selected = `document.querySelector('#panel-router [role="treeitem"][aria-selected="true"]')?.getAttribute('aria-label') ?? ''`;
    await expect.poll(() => panel.eval<string>(selected), { timeout: 10000 }).toMatch(/^users\/:id,/);
    expect(await panel.eval<string>(`[...document.querySelectorAll('[role=status]')].map((s) => s.textContent).join(' ')`)).not.toContain('no route of its own');

    await showTab(panel, 'Components');
    await selectRow(panel, 'counter');
    await showTab(panel, 'Router');
    const selectIn = `document.querySelector('#panel-router button.select-in-components')`;
    await expect.poll(() => panel.eval<string>(`${selectIn}?.getAttribute('aria-disabled')`)).toBe('false');
    await panel.eval(`(${selectIn}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('${PANEL_INSPECTOR} .component-name')?.textContent.trim()`)).toBe('user-detail');
    panel.close();
  });

  test('the Lifecycle hooks of user-detail list canActivate and activate as router hooks, and Open in Sources lands on activate', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openPanel(port);
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('user-detail')}`), { timeout: 10000 }).toBe(true);
    await selectRow(panel, 'user-detail');
    await expand(panel, PANEL_INSPECTOR, 'Lifecycle hooks');
    const rowTexts = `[...document.querySelectorAll(${js(`${PANEL_INSPECTOR} .hook-row`)})].map((r) => r.textContent.replace(/\\s+/g, ' ').trim())`;
    await expect.poll(() => panel.eval<string[]>(rowTexts), { timeout: 10000 }).toEqual(['canActivate (router)', 'activate (router) async']);

    await panel.eval(`(document.querySelector(${js(`${PANEL_INSPECTOR} .hook-row button[aria-label="Open router hook activate in Sources"]`)}).click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('sources');
    await expectAppSource(devtools, /\/src\/pages\/user-detail\.js +activate\(params\)/);
    devtools.close();
    panel.close();
  });

  test('the property filter keeps the user-card email by its value and marks the match', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Components');
    await selectRow(panel, 'user-card');
    const I = PANEL_INSPECTOR;
    await panel.eval(`(() => { const f = document.querySelector(${js(`${I} input[aria-label="Filter properties"]`)}); f.value = 'example.COM'; f.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    const bindables = `${sectionHeader(I, 'Bindables')}?.closest('section')`;
    await expect.poll(() => panel.eval<string[]>(`[...(${bindables}?.querySelectorAll('.property-name') ?? [])].map((n) => n.textContent.trim())`)).toEqual(['email']);
    expect(await panel.eval<string>(`${sectionHeader(I, 'Bindables')}.querySelector('.section-count').textContent.trim()`)).toBe('1 of 3');
    expect(await panel.eval<string>(`${bindables}.querySelector('.property-value mark').textContent`)).toBe('example.com');
    panel.close();
  });

  test('Router keeps reports active under /reports/q1 with its child route, and the check while typing names the nested match', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Router');
    const input = `document.querySelector('#panel-router .navigate-input')`;
    await expect.poll(() => panel.eval<boolean>(`!!${input}`), { timeout: 10000 }).toBe(true);
    const type = (path: string) => panel.eval(`(() => { const input = ${input}; input.value = ${js(path)}; input.dispatchEvent(new Event('input')); return true; })()`);
    const check = async (path: string) => {
      await type(path);
      return expect.poll(() => panel.eval<string>(`document.getElementById('router-navigate-result')?.textContent ?? ''`));
    };
    const rows = `[...document.querySelectorAll('#panel-router [role="treeitem"]')]`;
    const row = (label: string) => `${rows}.find((el) => el.getAttribute('aria-label').split(',')[0] === ${js(label)})`;
    const active = (label: string) => panel.eval<boolean>(`!!${row(label)}?.getAttribute('aria-describedby')`);

    await expect.poll(() => panel.eval<boolean>(`!!${row('reports')}`), { timeout: 10000 }).toBe(true);
    await type('/reports/q1');
    await expect.poll(() => panel.eval<boolean>(`[...document.querySelectorAll('#panel-router button')].some((b) => b.textContent.trim() === 'Go' && !b.disabled)`)).toBe(true);
    await panel.eval(`([...document.querySelectorAll('#panel-router button')].find((b) => b.textContent.trim() === 'Go').click(), true)`);
    await expect(app).toHaveURL(/\/reports\/q1$/);
    await expect(app.locator('p.report-quarter')).toHaveText('Quarter q1');
    await expect.poll(() => active('reports'), { timeout: 10000 }).toBe(true);
    await expect.poll(() => active('reports/:quarter')).toBe(true);
    await panel.eval(`(${row('reports/:quarter')}.click(), true)`);
    const params = () => panel.eval<string>(`document.querySelector('#panel-router section[aria-label="Params"]')?.innerText.replace(/\\s+/g, ' ').trim() ?? ''`);
    await expect.poll(params).toBe('Params 1 quarter q1');
    await panel.eval(`(document.querySelector('#panel-router .use-in-navigate').click(), true)`);
    expect(await panel.eval<string>(`${input}.value`)).toBe('/reports/q1');
    await panel.eval(`(${row('reports')}.click(), true)`);
    await expect.poll(params).toBe('');

    await (await check('/reports/q2')).toBe('Matches reports/:quarter · quarter = q2');
    expect(await panel.eval<string>(`${row('reports')}.getAttribute('aria-selected')`)).toBe('true');

    await type('/about');
    await panel.eval(`([...document.querySelectorAll('#panel-router button')].find((b) => b.textContent.trim() === 'Go').click(), true)`);
    await expect(app).toHaveURL(/\/about$/);
    await expect.poll(() => active('about'), { timeout: 10000 }).toBe(true);
    await (await check('/reports/q2')).toBe('Matches reports · open reports to check q2');
    await (await check('/about/x')).toBe('Matches about · x is ignored: about has no child routes');
    await expect(app).toHaveURL(/\/about$/);
    panel.close();
  });

  test('Services shows the v1 registrations with lifetimes and the di-modes container', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Services');
    const rows = `[...document.querySelectorAll('#panel-services [role="listbox"] [role="option"]')].map((o) => o.getAttribute('aria-label'))`;
    await expect.poll(() => panel.eval<string[]>(rows), { timeout: 10000 }).toEqual(expect.arrayContaining([
      expect.stringMatching(/^AuthService, singleton/),
      expect.stringMatching(/^ApiClient, transient/),
      expect.stringMatching(/^ISettings, alias → IAppConfig/),
      expect.stringMatching(/^IGreeter, array \(2\)/),
    ]));
    expect(await visiblePanelText(panel, 'panel-services')).toContain('di-modes');
    panel.close();
  });

  test('Services marks the two NewInstance.of ScopedCounters and the filter names the containers that match', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Services');
    const tree = (label: string) => `[...document.querySelectorAll('#panel-services [role=tree] [role=treeitem]')].find((t) => t.getAttribute('aria-label').startsWith('${label},'))`;
    const scoped = `document.querySelector('#panel-services [role=option][aria-label^="ScopedCounter,"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${tree('service-scope')}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${tree('service-scope')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${scoped}?.getAttribute('aria-label')`), { timeout: 10000 }).toMatch(/in 2 containers, also registered in di-modes$/);
    await panel.eval(`(${scoped}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-services .services-registered-in-note')?.textContent.trim()`)).toBe('2 instances exist, one per container.');

    await panel.eval(`(${tree('Root container')}.click(), true)`);
    await panel.eval(`(() => { const i = document.querySelector('#panel-services input[aria-label="Filter services"]'); i.value = 'ScopedCounter'; i.dispatchEvent(new Event('input')); return true; })()`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-services .services-list-pane .empty')?.textContent.replace(/\\s+/g, ' ').trim()`), { timeout: 10000 })
      .toMatch(/^No services match "ScopedCounter"\. Found in service-scope, di-modes\./);
    await panel.eval(`([...document.querySelectorAll('#panel-services .services-found-in button')].find((b) => b.textContent.trim() === 'di-modes').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-services [role=tree] [role=treeitem][aria-selected=true]')?.getAttribute('aria-label')`)).toMatch(/^di-modes,/);
    await expect.poll(() => panel.eval<boolean>(`!!${scoped}`)).toBe(true);
    panel.close();
  });

  test('Show in Services on the routed plugin-demo selects its own container under Root container', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}plugin-demo?plugin`);
    await expect(app.locator('.greeting')).toHaveText('Hello');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('plugin-demo')}`), { timeout: 15000 }).toBe(true);
    await showTab(panel, 'Services');
    const containers = `[...document.querySelectorAll('#panel-services [role=tree] [role=treeitem]')].map((t) => [t.getAttribute('aria-label').split(',')[0], t.getAttribute('aria-level')])`;
    await expect.poll(() => panel.eval<string[][]>(containers), { timeout: 10000 }).toEqual(expect.arrayContaining([['Root container', '1'], ['plugin-demo', '2']]));

    await showTab(panel, 'Components');
    await selectRow(panel, 'plugin-demo');
    await panel.eval(`(document.querySelector('${PANEL_INSPECTOR} button[aria-label="More actions"]').click(), true)`);
    const showInServices = `[...document.querySelectorAll('${PANEL_INSPECTOR} [role=menuitem]')].find((b) => b.textContent.trim() === 'Show in Services')`;
    await expect.poll(() => panel.eval<boolean>(`!!${showInServices}`)).toBe(true);
    await panel.eval(`(${showInServices}.click(), true)`);
    const selected = `document.querySelector('#panel-services [role=tree] [role=treeitem][aria-selected=true]')?.getAttribute('aria-label')`;
    await expect.poll(() => panel.eval<string>(selected), { timeout: 10000 }).toMatch(/^plugin-demo,/);
    panel.close();
  });

  test('has a Profiler tab and no Plugins tab without plugin panels', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    const tabs = `[...document.querySelectorAll('.panel-bar [role=tab]')].map((t) => t.textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(tabs)).toEqual(['Overview', 'Components', 'Services', 'Resources', 'Timeline', 'Messaging', 'Profiler', 'Memory', 'Router', 'Store']);
    panel.close();
  });

  test('Profiler records the User 1 navigation with user-detail attach, its activate hook, its render and its request', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Profiler');
    const record = `document.querySelector('#panel-profiler .record-btn')`;
    await panel.eval(`(${record}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('true');
    await app.locator('a.nav-user').click();
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
    await panel.eval(`(${record}.click(), true)`);

    const selectedActivity = `document.querySelector('#panel-profiler [role="listbox"][aria-label="Activities"] [aria-selected="true"]')?.getAttribute('aria-label') ?? ''`;
    await expect.poll(() => panel.eval<string>(selectedActivity), { timeout: 10000 }).toMatch(/^Navigation to \/users\/1, <?[\d.,]+ ms(, longest frame [\d,]+ ms)?$/);
    const rows = await panel.eval<string[]>(`[...document.querySelectorAll('#panel-profiler [role="tree"] [role="treeitem"]')].map((el) => el.getAttribute('aria-label'))`);
    for (const name of ['user-detail attach', 'user-detail activate()', 'user-detail rendered', 'GET /api/users/1']) expect(rows.some((label) => label.startsWith(`${name}, `))).toBe(true);
    expect(await panel.eval<string[]>(PROFILER_LEGEND)).toContain('Templates');
    expect(await profilerRowDetail(panel, 'user-detail rendered')).toMatch(/^user-detail rendered · <?[\d.,]+ ms$/);
    expect(await profilerRowDetail(panel, 'user-detail activate()', 'activate()')).toMatch(/^user-detail · activate\(\) · /);

    const row = `[...document.querySelectorAll('#panel-profiler [role="tree"] [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith('user-detail attach, '))`;
    await panel.eval(`(${row}.click(), true)`);
    await panel.eval(`([...document.querySelectorAll('#panel-profiler button')].find((b) => b.textContent.trim() === 'Select in Components').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components [role="treeitem"][aria-selected="true"] .node-name')?.textContent.trim() ?? ''`)).toBe('user-detail');
    panel.close();
  });

  test('Profiler shows an Updates row for counter after a click on +', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await recordProfile(panel, app, async () => {
      await app.locator('counter button.increment').first().scrollIntoViewIfNeeded();
      await app.locator('counter button.increment').first().click();
    });
    await expect.poll(() => panel.eval<string>(PROFILER_SELECTED), { timeout: 10000 }).toMatch(/^click → increment\(\), <?[\d.,]+ ms(, longest frame [\d,]+ ms)?$/);
    expect((await panel.eval<string[]>(PROFILER_ROWS)).some((label) => /^counter: \d+ updates?, /.test(label))).toBe(true);
    // A click that only updates counter has one row type, so the legend shows no chips
    expect(await panel.eval<string[]>(PROFILER_LEGEND)).not.toContain('Updates');
    panel.close();
  });

  test('Profiler shows report-page template compiled, first use only, when /reports opens for the first time', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await recordProfile(panel, app, async () => {
      await app.evaluate(() => {
        history.pushState({}, '', '/reports');
        dispatchEvent(new PopStateEvent('popstate'));
      });
      await expect(app.locator('p.report-page')).toBeVisible();
    });
    await expect.poll(() => panel.eval<string>(PROFILER_SELECTED), { timeout: 10000 }).toMatch(/^Navigation to \/reports, <?[\d.,]+ ms(, longest frame [\d,]+ ms)?$/);
    expect(await profilerRowDetail(panel, 'report-page template compiled')).toMatch(/^report-page template compiled · <?[\d.,]+ ms · first use only$/);
    panel.close();
  });

  test('Plugins tab lists the V1 Cart plugin turned on from the home page', async () => {
    const app = await openV1(context);
    await expect(app.locator('.plugins-off')).toHaveText('Plugins are off. Turn on plugins (i18n, validation, dialog and the V1 Cart page-API plugin)');
    const panel = await openPanel(port);
    const lastTab = `[...document.querySelectorAll('.panel-bar [role=tab]')].at(-1)?.textContent.trim()`;
    await expect.poll(() => panel.eval<string>(lastTab)).toBe('Store');
    await app.getByRole('link', { name: 'Turn on plugins (i18n, validation, dialog and the V1 Cart page-API plugin)' }).click();
    await expect(app.locator('.plugins-on')).toHaveText('Plugins are on: i18n, validation, dialog and V1 Cart. Turn off plugins');
    await expect.poll(() => panel.eval<string>(lastTab), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Plugins');
    await expect.poll(() => visiblePanelText(panel, 'panel-plugins')).toContain('V1 Cart');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins .plugins-detail .detail-bar')?.textContent.replace(/\\s+/g, ' ').trim()`)).toBe('V1 Cart 1.2.0, reported by the plugin');
    expect(await propertyValue(panel, '#panel-plugins', 'Items')).toBe('1');
    await panel.eval(`([...document.querySelectorAll('#panel-plugins button')].find((b) => b.textContent.trim() === 'Add item').click(), true)`);
    await expect.poll(() => propertyValue(panel, '#panel-plugins', 'Items')).toBe('2');
    await app.evaluate(() => window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-unregister', { detail: { id: 'v1-cart' } })));
    // i18n and Validation have tabs of their own, so nothing is left for Plugins
    await expect.poll(() => panel.eval<string>(lastTab)).toBe('Validation');
    await expect.poll(() => panel.eval<string>(`document.querySelector('.panel-bar [role=tab][aria-selected=true]')?.textContent.trim()`)).toBe('Overview');
    // the component that injects DialogService creates it, and then Dialogs is a panel
    await app.evaluate(() => {
      history.pushState({}, '', '/plugin-demo?plugin');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(app.locator('.greeting')).toHaveText('Hello');
    await expect.poll(() => panel.eval<string>(lastTab)).toBe('Plugins');
    await showTab(panel, 'Plugins');
    await expect.poll(() => panel.eval<string[]>(PLUGIN_OPTIONS)).toEqual(['Dialogs']);
    panel.close();
  });

  test('a plugin that registers again with an open panel shows its new data without Refresh', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}?plugin`);
    await expect(app.locator('.plugins-on')).toBeVisible();
    const panel = await openPanel(port);
    await expect.poll(() => panel.eval<string>(`[...document.querySelectorAll('.panel-bar [role=tab]')].at(-1)?.textContent.trim()`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Plugins');
    const register = (items: number) => app.evaluate((n) => {
      window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register', {
        detail: { id: 'e2e-fresh', label: 'Fresh', api: 2, panel: () => ({ sections: [{ title: 'Fresh', rows: [{ label: 'Items', value: n }] }] }) },
      }));
    }, items);
    await register(3);
    await expect.poll(() => panel.eval<string[]>(PLUGIN_OPTIONS)).toContain('Fresh');
    await choosePlugin(panel, 'Fresh');
    await expect.poll(() => propertyValue(panel, '#panel-plugins', 'Items')).toBe('3');
    await register(27);
    await expect.poll(() => propertyValue(panel, '#panel-plugins', 'Items'), { timeout: 2000 }).toBe('27');
    panel.close();
  });

  test('V1 Cart: Items is editable and Add item records a Plugins row in the Timeline', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}?plugin`);
    await expect(app.locator('.plugins-on')).toBeVisible();
    const panel = await openPanel(port);
    await expect.poll(() => panel.eval<string>(`[...document.querySelectorAll('.panel-bar [role=tab]')].at(-1)?.textContent.trim()`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Plugins');
    await expect.poll(() => propertyValue(panel, '#panel-plugins', 'Items')).toBe('1');
    await editValue(panel, '#panel-plugins', 'Items', '7');
    await expect.poll(() => propertyValue(panel, '#panel-plugins', 'Items')).toBe('7');

    await showTab(panel, 'Timeline');
    const chips = `[...document.querySelectorAll('.timeline-layers .layer-chip')].map((c) => c.textContent.replace('✓', '').trim())`;
    await expect.poll(() => panel.eval<string[]>(chips)).toEqual(['DOM events', 'Messages', 'Navigation', 'Errors', 'Warnings', 'Plugins', 'Store']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    await showTab(panel, 'Plugins');
    await panel.eval(`([...document.querySelectorAll('#panel-plugins button')].find((b) => b.textContent.trim() === 'Add item').click(), true)`);
    await expect.poll(() => propertyValue(panel, '#panel-plugins', 'Items')).toBe('8');
    await showTab(panel, 'Timeline');
    const pluginRows = `[...document.querySelectorAll('#panel-timeline [role=option].layer-plugins')].map((o) => o.querySelector('.timeline-title').textContent.trim() + ' | ' + o.querySelector('.timeline-tag').textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(pluginRows)).toEqual(['Item added | V1 Cart']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    panel.close();
  });

  test('Locale rows on Aurelia 1: a locale change while recording adds one i18n row', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}?plugin`);
    await expect(app.locator('.plugins-on')).toBeVisible();
    const panel = await openPanel(port);
    await expect.poll(() => panel.eval<string>(`[...document.querySelectorAll('.panel-bar [role=tab]')].at(-1)?.textContent.trim()`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    // the panel turns the rows on right after it evaluates the script
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginRowsOn?.() === true)).toBe(true);
    await app.evaluate(() => (window as any).__fixtureI18n.setLocale('de'));
    const pluginRows = `[...document.querySelectorAll('#panel-timeline [role=option].layer-plugins')].map((o) => o.querySelector('.timeline-title').textContent.trim() + ' | ' + o.querySelector('.timeline-tag').textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(pluginRows)).toEqual(['Locale en → de | i18n']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    panel.close();
  });

  test('Validation rows on Aurelia 1: a validation run while recording adds one Validation row', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}plugin-demo?plugin`);
    await expect(app.locator('.greeting')).toBeVisible();
    const panel = await openPanel(port);
    await expect.poll(() => panel.eval<string>(`[...document.querySelectorAll('.panel-bar [role=tab]')].at(-1)?.textContent.trim()`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    // the panel turns the rows on right after it evaluates the script
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginRowsOn?.() === true)).toBe(true);
    // the Aurelia 1 blur trigger validates only a binding the user changed
    await app.locator('.name-input').fill('Ann');
    await app.locator('.name-input').blur();
    const pluginRows = `[...document.querySelectorAll('#panel-timeline [role=option].layer-plugins')].map((o) => o.querySelector('.timeline-title').textContent.trim() + ' | ' + o.querySelector('.timeline-tag').textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(pluginRows)).toEqual(['Validated plugin-demo.controller | Validation']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    panel.close();
  });

  test('Form opened after Record on Aurelia 1: a controller created while recording adds its Validation row', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}about?plugin`);
    const panel = await openPanel(port);
    await expect.poll(() => panel.eval<string>(`[...document.querySelectorAll('.panel-bar [role=tab]')].at(-1)?.textContent.trim()`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    // the panel turns the rows on right after it evaluates the script
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginRowsOn?.() === true)).toBe(true);
    // an in-app navigation, so the plugin demo and its controller are created while recording
    await app.evaluate(() => {
      history.pushState(null, '', '/plugin-demo?plugin');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(app.locator('.greeting')).toBeVisible();
    await app.locator('.name-input').fill('Ann');
    await app.locator('.name-input').blur();
    const pluginRows = `[...document.querySelectorAll('#panel-timeline [role=option].layer-plugins')].map((o) => o.querySelector('.timeline-title').textContent.trim() + ' | ' + o.querySelector('.timeline-tag').textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(pluginRows)).toEqual(['Validated plugin-demo.controller | Validation']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    panel.close();
  });

  test('Failed run on Aurelia 1: a validation run that rejects adds one Validation failed row', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}plugin-demo?plugin`);
    await expect(app.locator('.greeting')).toBeVisible();
    const panel = await openPanel(port);
    await expect.poll(() => panel.eval<string>(`[...document.querySelectorAll('.panel-bar [role=tab]')].at(-1)?.textContent.trim()`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    // the panel turns the rows on right after it evaluates the script
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginRowsOn?.() === true)).toBe(true);
    await app.evaluate(() => {
      const validator = (document.querySelector('router-view') as any).au['router-view'].viewModel.view.bindingContext.controller.validator;
      validator.validateObject = validator.validateProperty = () => Promise.reject(new Error('rule crashed'));
    });
    await app.locator('.name-input').fill('Bob');
    await app.locator('.name-input').blur();
    const pluginRows = `[...document.querySelectorAll('#panel-timeline [role=option].layer-plugins')].map((o) => o.querySelector('.timeline-title').textContent.trim() + ' | ' + o.querySelector('.timeline-tag').textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(pluginRows)).toEqual(['Validation failed: rule crashed | Validation']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    panel.close();
  });

  test('v1 fixture plugins: i18n, Dialogs and Validation work on Aurelia 1', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}plugin-demo?plugin`);
    await expect(app.locator('.greeting')).toHaveText('Hello');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('plugin-demo')}`), { timeout: 15000 }).toBe(true);
    await showTab(panel, 'Plugins');
    await expect.poll(() => panel.eval<string[]>(PLUGIN_OPTIONS)).toEqual(['V1 Cart', 'Dialogs']);
    expect((await panel.eval<string[]>(`[...document.querySelectorAll('.panel-bar [role=tab]')].map((t) => t.textContent.trim())`)).slice(-3)).toEqual(['i18n', 'Validation', 'Plugins']);
    await showTab(panel, 'i18n');
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('#panel-i18n .i18n-locale option')].map((o) => o.value)`)).toEqual(['en', 'de']);
    await panel.eval(`(() => { const s = document.querySelector('#panel-i18n .i18n-locale select'); s.value = 'de'; s.dispatchEvent(new Event('change')); return true; })()`);
    await expect(app.locator('.greeting')).toHaveText('Hallo');
    const KEY = `[...document.querySelectorAll('#panel-i18n .i18n-key')].find((b) => b.textContent.trim() === 'greeting')`;
    const cellsOf = (key: string) => panel.eval<string[]>(`[...[...document.querySelectorAll('#panel-i18n .i18n-keys-table tbody tr')].find((tr) => tr.querySelector('.i18n-key').textContent.trim() === ${js(key)})?.querySelectorAll('.i18n-locale-cell') ?? []].map((td) => td.textContent.trim())`);
    await expect.poll(() => cellsOf('forms.subtitle')).toEqual(['Fill it in', 'untranslated']);
    // the 25 relative-time texts of aurelia-i18n are not the app's
    const framework = `document.querySelector('#panel-i18n .i18n-framework')`;
    const footer = () => panel.eval<string>(`document.querySelector('.status-bar .status-item')?.textContent.trim() ?? ''`);
    expect(await panel.eval<string[]>(`[${framework}.textContent.trim(), ${framework}.title, ${framework}.getAttribute('aria-pressed')]`)).toEqual(['Framework', 'Show the 25 keys of aurelia-i18n', 'false']);
    expect(await cellsOf('now')).toEqual([]);
    expect(await footer()).toBe('3 keys');
    await panel.eval(`(${framework}.click(), true)`);
    await expect.poll(() => cellsOf('now')).toEqual(['now', 'jetzt']);
    expect(await footer()).toBe('28 keys');
    await panel.eval(`(${framework}.click(), true)`);
    await expect.poll(() => cellsOf('now')).toEqual([]);
    await expect.poll(() => cellsOf('demo.nameHint')).toEqual(['missing', 'missing']);
    await panel.eval(`(${KEY}.click(), true)`);
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('#panel-i18n .i18n-use')].map((u) => u.textContent.trim())`)).toEqual(['p.greeting']);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-i18n .i18n-answered')`)).toBe(false);
    await panel.eval(`(document.querySelector('#panel-i18n #tab-config').click(), true)`);
    await expect.poll(() => panel.eval<string>(`[...document.querySelectorAll('#panel-i18n .i18n-config dt')].find((dt) => dt.textContent === 'Language')?.nextElementSibling.textContent`)).toBe('de');
    await showTab(panel, 'Plugins');

    await choosePlugin(panel, 'Dialogs');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins .plugin-summary')?.textContent.trim()`)).toBe('No dialog is open.');
    await app.getByRole('button', { name: 'Open dialog' }).click();
    await expect(app.locator('.fixture-dialog-text')).toHaveText('Fixture dialog');
    const headers = `[...document.querySelectorAll('#panel-plugins table.plugin-table th')].map((th) => th.textContent.trim())`;
    // aurelia-dialog lists the dialog only after its open transition ends
    await expect.poll(() => panel.eval<string[]>(headers)).toEqual(['Component', 'State']);
    expect(await panel.eval<number>(`document.querySelectorAll('#panel-plugins table.plugin-table tbody tr').length`)).toBe(1);
    await app.getByRole('button', { name: 'Close' }).click();
    await expect(app.locator('.fixture-dialog-text')).toHaveCount(0);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins .plugin-summary')?.textContent.trim()`)).toBe('No dialog is open.');

    await showTab(panel, 'Components');
    await selectRow(panel, 'plugin-demo');
    const header = `document.querySelector('${PANEL_INSPECTOR} [data-section="plugin:au:validation"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${header}`)).toBe(true);
    await selectRow(panel, 'nav-bar');
    await expect.poll(() => panel.eval<boolean>(`!!${header}`)).toBe(false);
    await selectRow(panel, 'plugin-demo');
    await expect.poll(() => panel.eval<boolean>(`!!${header}`)).toBe(true);
    await panel.eval(`(${header}.getAttribute('aria-expanded') === 'false' && ${header}.click(), true)`);
    const section = `${PANEL_INSPECTOR} section.plugin-section`;
    await expect.poll(() => panel.eval<string>(`document.querySelector('${section} .plugin-summary')?.textContent.trim() ?? ''`)).toBe('Not validated yet.');
    expect(await propertyValue(panel, section, 'Errors')).toBeUndefined();
    await panel.eval(`([...document.querySelectorAll(${js(`${section} button`)})].find((b) => b.textContent.trim() === 'Validate now').click(), true)`);
    await expect.poll(() => propertyValue(panel, section, 'Errors')).toBe('1');
    expect(await propertyValue(panel, section, 'name')).toBeTruthy();

    await panel.eval(`([...document.querySelectorAll(${js(`${section} button`)})].find((b) => b.textContent.trim() === 'Show in Validation').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('.panel-bar [role=tab][aria-selected=true]')?.textContent.trim()`)).toBe('Validation');
    const validationRows = (table: string) => panel.eval<string[][]>(`[...document.querySelectorAll('#panel-validation ${table} tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent.trim()))`);
    const validationButton = (label: string) => panel.eval(`([...document.querySelectorAll('#panel-validation .detail-bar button')].find((b) => b.textContent.trim() === ${js(label)}).click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-validation .validation-list tr.selected .validation-name')?.textContent.trim()`)).toBe('plugin-demo.controller');
    await expect.poll(() => validationRows('.validation-list')).toEqual([['plugin-demo.controller', '1', '1']]);
    expect((await validationRows('.validation-fields')).map((row) => row.slice(0, 4))).toEqual([['name', 'input.name-input', 'blur', 'required']]);
    expect(await panel.eval<string>(`[...document.querySelectorAll('#panel-validation .validation-detail .facts dt')].find((dt) => dt.textContent === 'Default trigger')?.nextElementSibling.textContent.trim()`)).toBe('blur');
    expect(await panel.eval<string>(`[...document.querySelectorAll('#panel-validation .validation-detail .facts dt')].find((dt) => dt.textContent === 'Renderers')?.nextElementSibling.textContent.trim()`)).toBe('none: errors are not shown on the page');
    await panel.eval(`(document.querySelector('#panel-validation .section[aria-label="Rules"] .section-header').click(), true)`);
    await expect.poll(() => validationRows('.validation-rules')).toEqual([['name', '1. required', '', '']]);
    expect(await panel.eval<boolean>(`!!document.querySelector('#panel-validation .validation-orphans')`)).toBe(false);
    await validationButton('Reset');
    await expect.poll(() => validationRows('.validation-list')).toEqual([['plugin-demo.controller', '1', '']]);
    // leaving the empty field lists its error without Refresh
    await app.locator('.name-input').focus();
    await app.locator('.name-input').blur();
    await expect.poll(() => validationRows('.validation-list')).toEqual([['plugin-demo.controller', '1', '1']]);
    await validationButton('Reset');
    await expect.poll(() => validationRows('.validation-list')).toEqual([['plugin-demo.controller', '1', '']]);
    await validationButton('Validate');
    await expect.poll(() => validationRows('.validation-errors')).toEqual([['name', expect.any(String), '""', '']]);
    await expect.poll(() => validationRows('.validation-list')).toEqual([['plugin-demo.controller', '1', '1']]);
    await validationButton('Reset');
    await expect.poll(() => validationRows('.validation-errors')).toEqual([]);
    await app.evaluate(() => void ((document.querySelector('router-view') as any).au['router-view'].viewModel.view.bindingContext.name = 'not-an-email'));
    // the binding drops the errors of the field when it writes the new value into it
    await expect(app.locator('.name-input')).toHaveValue('not-an-email');
    await app.evaluate(() => {
      const vm = (document.querySelector('router-view') as any).au['router-view'].viewModel.view.bindingContext;
      // name is @observable: its accessor is on the class
      if (!Object.getOwnPropertyDescriptor(Object.getPrototypeOf(vm), 'name')?.get) throw new Error('name is not @observable');
      vm.password = 'hunter2';
      vm.controller.addError('Not an e-mail.', vm, 'name');
      vm.controller.addError('Too short.', vm, 'password');
    });
    await expect.poll(() => validationRows('.validation-errors')).toEqual([['name', 'Not an e-mail.', '"not-an-email"', ''], ['password', 'Too short.', '[hidden]', '']]);
    panel.close();
  });

  test('v1 fixture plugins: the component of an open dialog is reached by its name in Dialogs and by the picker', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}plugin-demo?plugin`);
    await expect(app.locator('.greeting')).toHaveText('Hello');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('plugin-demo')}`), { timeout: 15000 }).toBe(true);
    await app.getByRole('button', { name: 'Open dialog' }).click();
    // aurelia-dialog lists the dialog only after its open transition ends, and the tree follows without a refresh
    await expect.poll(() => panel.eval<string>(`${ROW('fixture-dialog')}?.getAttribute('aria-label') ?? ''`)).toBe('fixture-dialog, dialog');

    await showTab(panel, 'Plugins');
    await choosePlugin(panel, 'Dialogs');
    const link = `[...document.querySelectorAll('#panel-plugins table.plugin-table td button')].find((b) => b.title === 'Select fixture-dialog in Components')`;
    await expect.poll(() => panel.eval<boolean>(`!!${link}`)).toBe(true);
    await panel.eval(`(${link}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${ROW('fixture-dialog')}.getAttribute('aria-selected')`)).toBe('true');

    await panel.eval(`(document.querySelector('button[aria-keyshortcuts="Alt+P"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('button[aria-keyshortcuts="Alt+P"]').getAttribute('aria-pressed')`)).toBe('true');
    const text = (await app.locator('.fixture-dialog-text').boundingBox())!;
    await app.mouse.move(text.x + 5, text.y + 5);
    await expect(app.locator('au-devtools-overlay')).toHaveAttribute('data-component', 'ux-dialog-body');
    await app.mouse.click(text.x + 5, text.y + 5);
    await expect.poll(() => panel.eval<string>(`${ROW('ux-dialog-body')}?.getAttribute('aria-selected') ?? ''`)).toBe('true');

    await app.getByRole('button', { name: 'Close' }).click();
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('fixture-dialog')}`)).toBe(false);
    panel.close();
  });

  test('v1 fixture plugins: Close dialog and Record in the i18n tab, restored on Stop and when DevTools closes', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}plugin-demo?plugin`);
    await expect(app.locator('.greeting')).toHaveText('Hello');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('plugin-demo')}`), { timeout: 15000 }).toBe(true);
    await showTab(panel, 'Plugins');
    await expect.poll(() => panel.eval<string[]>(PLUGIN_OPTIONS)).toEqual(['V1 Cart', 'Dialogs']);
    const click = (label: string, tab = 'plugins') => panel.eval(`([...document.querySelectorAll('#panel-${tab} button')].find((b) => b.textContent.trim() === ${js(label)}).click(), true)`);
    const ownTr = () => app.evaluate(() => Object.hasOwn((window as any).__fixtureI18n, 'tr'));

    await showTab(panel, 'i18n');
    await panel.eval(`(document.querySelector('#panel-i18n #tab-missing').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-i18n .i18n-missing-empty')?.textContent.trim()`)).toBe('Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys.');
    await click('Record', 'i18n');
    await expect.poll(ownTr).toBe(true);
    await expect.poll(() => panel.eval<boolean>(`document.querySelector('#panel-i18n .i18n-retranslate').disabled`)).toBe(false);
    await click('Re-translate page', 'i18n');
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('#panel-i18n .i18n-missing-table tbody tr')].map((tr) => [...tr.children].slice(0, 4).map((td) => td.textContent.trim()).join(' | '))`)).toContain('demo.nameHint | translation | en | missing');
    await click('Stop', 'i18n');
    await expect.poll(ownTr).toBe(false);
    await showTab(panel, 'Plugins');

    await choosePlugin(panel, 'Dialogs');
    await app.getByRole('button', { name: 'Open dialog' }).click();
    await expect(app.locator('.fixture-dialog-text')).toHaveText('Fixture dialog');
    // aurelia-dialog lists the dialog only after its open transition ends
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins table.plugin-table tbody td')?.textContent.trim()`)).toBe('fixture-dialog');
    expect(await panel.eval<boolean>(`!document.querySelector('#panel-plugins select[aria-label="Close dialog"]')`)).toBe(true);
    await click('Close dialog');
    await expect(app.locator('.fixture-dialog-text')).toHaveCount(0);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins .plugin-summary')?.textContent.trim()`)).toBe('No dialog is open.');

    await showTab(panel, 'i18n');
    await panel.eval(`(document.querySelector('#panel-i18n #tab-missing').click(), true)`);
    await click('Record', 'i18n');
    await expect.poll(ownTr).toBe(true);
    const devtools = (await targets(port)).find((t) => t.url.startsWith('devtools://')) as unknown as { id: string };
    await fetch(`http://127.0.0.1:${port}/json/close/${devtools.id}`);
    await expect.poll(ownTr, { timeout: 10000 }).toBe(false);
  });

  test('Messaging logs a counter publish with the named v1 subscriber', async () => {
    const app = await openV1(context);
    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();
    const panel = await openPanel(port);
    await showTab(panel, 'Messaging');
    await expect.poll(() => visiblePanelText(panel, 'panel-messaging')).not.toContain('Not supported in this version');
    // The tab turns the message log on with its own eval; a click before that is never logged
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog(0).recording)).toBe(true);
    await app.locator('counter button.increment').first().click();
    const message = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed')`;
    await expect.poll(() => panel.eval<boolean>(`!!${message}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${message}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-messaging .messaging-delivered-row')?.textContent ?? ''`)).toContain('onCounterChanged');
    panel.close();
  });

  test('Messaging publishes a JSON payload on a v1 channel', async () => {
    const app = await openV1(context);
    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();
    const panel = await openPanel(port);
    await showTab(panel, 'Messaging');
    await panel.eval(`(document.getElementById('tab-subscribers').click(), true)`);
    const channel = `[...document.querySelectorAll('#panel-messaging [role=treeitem]')].find((r) => r.getAttribute('aria-label')?.split(', ')[0] === 'counter:changed')`;
    await expect.poll(() => panel.eval<boolean>(`!!${channel}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${channel}.querySelector('.node-name').click(), true)`);
    const publish = `document.querySelector('#panel-messaging [aria-label="Publish a message on counter:changed"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${publish}`)).toBe(true);
    await panel.eval(`(${publish}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#messaging-publish-payload')`)).toBe(true);
    await panel.eval(`(() => { const f = document.querySelector('#messaging-publish-payload'); f.value = '{"value": 42}'; f.dispatchEvent(new Event('input')); document.querySelector('.messaging-publish-send').click(); return true; })()`);
    await expect.poll(() => panel.eval<boolean>(`!document.querySelector('#messaging-publish-payload')`)).toBe(true);
    await panel.eval(`(document.getElementById('tab-messages').click(), true)`);
    const message = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed')`;
    await expect.poll(() => panel.eval<string>(`${message}?.querySelector('.messaging-preview').textContent ?? ''`), { timeout: 10000 }).toContain('value: 42');
    await expect(app.locator('message-log')).toContainText('counter:changed 42');
    panel.close();
  });

  test('Messaging names home-page on each refresh signal row, Alt+C selects it, and the read stays under 50 ms', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Messaging');
    await panel.eval(`(document.getElementById('tab-subscribers').click(), true)`);
    const signal = `[...document.querySelectorAll('#panel-messaging [role=treeitem]')].find((r) => r.getAttribute('aria-label')?.split(', ')[0] === 'refresh')`;
    await expect.poll(() => panel.eval<boolean>(`!!${signal}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${signal}.querySelector('.node-name').click(), true)`);
    const rows = `[...document.querySelectorAll('#panel-messaging .messaging-listeners [role="option"]')]`;
    await expect.poll(() => panel.eval<number>(`${rows}.length`)).toBe(2);
    expect((await panel.eval<string[]>(`${rows}.map((r) => r.textContent)`)).every((text) => text.includes('home-page'))).toBe(true);

    await panel.eval(`(${rows}[0].click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-messaging button[aria-keyshortcuts="Alt+C"]')?.getAttribute('aria-disabled')`)).toBe('false');
    // a real key lands nowhere until the panel frame has focus in headless DevTools, so it is pressed once focus is held
    await expect.poll(() => panel.eval<boolean>(`(() => { const tab = document.querySelector('#tab-messaging'); tab.focus(); return document.hasFocus() && document.activeElement === tab; })()`), { timeout: 5000 }).toBe(true);
    await realKey(panel, 'KeyC', 'c', 1);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#tab-components').getAttribute('aria-selected')`)).toBe('true');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components [role="treeitem"][aria-selected="true"]')?.getAttribute('aria-label') ?? ''`)).toMatch(/^home-page/);

    const times = await app.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      return Array.from({ length: 7 }, () => {
        const start = performance.now();
        hook.getMessagingListeners(0, 'signal', 'refresh');
        return performance.now() - start;
      }).sort((a, b) => a - b);
    });
    console.log(`v1 getMessagingListeners ms (sorted): ${times.map((t) => t.toFixed(2)).join(', ')}`);
    expect(times[3]).toBeLessThan(50);
    panel.close();
  });

  test('Definition says plain-note is containerless and shadow-card has open shadow DOM with its native slot, and Template has no tags', async () => {
    await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Components');
    const I = PANEL_INSPECTOR;
    const rows = () => panel.eval<string[]>(`[...document.querySelectorAll('${I} .definition-row:not(.template-file-row)')].map((r) => r.textContent.replace(/\\s+/g, ' ').trim())`);
    await selectRow(panel, 'plain-note');
    await expand(panel, I, 'Definition');
    await expect.poll(rows).toEqual(['Name: plain-note', 'Containerless: Yes']);
    await selectRow(panel, 'shadow-card');
    await expect.poll(rows).toEqual(['Name: shadow-card', 'Shadow DOM: open', 'Native <slot>: Yes']);
    expect(await panel.eval<number>(`document.querySelectorAll('${I} .meta-tag').length`)).toBe(0);
    panel.close();
  });

  test('Elements pane: the counter host, the highlighted div and a repeated user-card', async () => {
    await openV1(context);
    const devtools = await inspectInElements(port, 'counter');
    const sidebar = await connectSidebar(port);
    const I = SIDEBAR_INSPECTOR;
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${I} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('counter');
    await expect.poll(() => propertyValue(sidebar, I, 'label')).toBe('"Main Counter"');
    expect(await propertyValue(sidebar, I, 'value')).toBe('0');
    expect(await inspectorText(sidebar, I)).not.toContain('live updates are not available');
    await expand(sidebar, I, 'Custom attributes');
    await expect.poll(() => sectionText(sidebar, I, 'Custom attributes')).toContain('highlight');
    expect(await sectionText(sidebar, I, 'Custom attributes')).toContain('color');
    await expect.poll(() => sidebar.eval<string[]>(`[...document.querySelectorAll('${I} .console-ref > span')].map((s) => s.textContent.trim())`)).toEqual(['== $au0', 'In the Console: $au0']);

    await inspectInElements(port, '.highlighted');
    await expect.poll(() => inspectorText(sidebar, I), { timeout: 10000 }).toContain('highlight');
    await inspectInElements(port, 'user-card .user-name');
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${I} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
    devtools.close();
    sidebar.close();
  });

  test('Elements pane: nodes of components without a host element, on a page in a layout', async () => {
    const app = await openV1(context);
    await app.goto(`${V1_URL.replace(/\/$/, '')}/framed?layout`);
    await expect(app.locator('.framed-heading')).toBeVisible();
    const devtools = await inspectInElements(port, '.framed-publish');
    const sidebar = await connectSidebar(port);
    const name = () => sidebar.eval<string>(`document.querySelector('${SIDEBAR_INSPECTOR} .component-name')?.textContent.trim()`);
    for (const [selector, component] of [['.framed-publish', 'framed-page'], ['.shell-rename', 'shell-layout'], ['.framed-page user-card .user-name', 'user-card'], ['.framed-heading', 'framed-page']]) {
      await inspectInElements(port, selector);
      await expect.poll(name, { timeout: 10000 }).toBe(component);
    }
    devtools.close();
    sidebar.close();
  });

  const observeMeasures = (app: Page) => app.evaluate(() => {
    const w = window as any;
    w.__auPerf = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceMeasure[]) {
        if ((e.detail as any)?.devtools?.trackGroup === 'Aurelia') w.__auPerf.push({ name: e.name, track: (e.detail as any).devtools.track, duration: e.duration });
      }
    }).observe({ type: 'measure' });
  });
  const measures = (app: Page): Promise<Array<{ name: string; track: string }>> => app.evaluate(() => (window as any).__auPerf.map(({ name, track }: any) => ({ name, track })));
  const durations = (app: Page, track: string): Promise<Record<string, number>> =>
    app.evaluate((track) => Object.fromEntries((window as any).__auPerf.filter((e: any) => e.track === track).map((e: any) => [e.name, e.duration])), track);
  const trackState = (app: Page) => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.configurePerformanceTrack?.() ?? null);

  async function turnTrackOn(panel: Cdp, app: Page) {
    await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
    const track = `[...document.querySelectorAll('#settings-page label')].find((l) => l.textContent.includes('Show Aurelia in the Performance panel'))?.querySelector('input')`;
    await expect.poll(() => panel.eval<boolean>(`!!${track}`)).toBe(true);
    expect(await panel.eval<string>(`document.getElementById('performance-track-help').textContent`)).not.toContain('Aurelia 1:');
    await panel.eval(`(${track}.click(), true)`);
    await expect.poll(() => trackState(app)).toEqual({ enabled: true, version: 1 });
  }

  test('Performance track: a click, a publish and route changes give Events, Messages, Components and Router measures', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await turnTrackOn(panel, app);
    await observeMeasures(app);

    await app.locator('counter button.increment').first().click();
    await expect.poll(() => measures(app)).toEqual(
      expect.arrayContaining([{ name: 'click → increment()', track: 'Events' }, { name: 'counter:changed', track: 'Messages' }]),
    );
    await app.locator('a.nav-user').click();
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    await expect.poll(() => measures(app)).toEqual(expect.arrayContaining([{ name: 'user-detail activate', track: 'Components' }]));
    await app.locator('a.nav-about').click();
    await expect(app).toHaveURL(/\/about$/);
    await expect.poll(() => measures(app)).toEqual(expect.arrayContaining([{ name: 'user-detail deactivate', track: 'Components' }]));
    const all = await stable(() => measures(app));
    expect(new Set(all.map((e) => e.track))).toEqual(new Set(['Events', 'Messages', 'Components', 'Router']));
    expect(all.map((e) => e.name)).toEqual(expect.arrayContaining(['/users/1', '/about']));
    expect(all.filter((e) => e.track === 'Messages' && e.name.startsWith('router:navigation:'))).toEqual([]);
    expect((await durations(app, 'Router'))['/users/1']).toBeGreaterThan(0);
    panel.close();
  });

  test('Performance track: navigation is still measured after a reload', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await turnTrackOn(panel, app);
    await app.reload();
    await expect(app.locator('counter').first()).toBeVisible();
    await expect.poll(() => trackState(app), { timeout: 10000 }).toEqual({ enabled: true, version: 1 });
    await observeMeasures(app);
    await app.locator('a.nav-about').click();
    await expect(app).toHaveURL(/\/about$/);
    await expect.poll(async () => (await measures(app)).map((e) => e.track), { timeout: 3000 }).toContain('Router');
    panel.close();
  });

  test('with nothing chosen in Settings, an addTodo and a counter publish list their app frames; with the setting off the only thing there is Record where they come from', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await showTab(panel, 'Store');
    const storeLabels = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`);
    try {
      await expect.poll(() => storeLabels(), { timeout: 10000 }).toEqual(['@init']);
    } catch (error) {
      const hookStores = await app.evaluate(() => JSON.stringify((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getStoreSnapshot?.() ?? 'no hook')).catch((e) => String(e));
      const tab = await panel.eval<string>(`(() => { const vm = document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel; const s = vm.storeTab; return JSON.stringify({ tab: s && { snapshot: s.snapshot && { status: s.snapshot.status, actions: s.snapshot.actions?.length }, records: s.records?.length, pending: s.pending, error: s.error, visible: s.visible, loadingShown: s.loadingShown }, text: document.getElementById('panel-store')?.innerText.slice(0, 300) }); })()`).catch((e) => String(e));
      console.log(`STORE-FLAKE hook=${hookStores} panel=${tab}`);
      throw error;
    }
    await app.locator('.add-todo-btn').click();
    await expect.poll(() => storeLabels()).toEqual(['addTodo', '@init']);
    // The v1 fixture bundles aurelia-store with the app; its frames fold once the source map is read
    const storeFrames = `[...document.querySelectorAll('#panel-store [role="region"][aria-label="Dispatched from"] ol.stack-trace li .stack-fn')].map((el) => el.textContent)`;
    await expect.poll(() => panel.eval<string[]>(storeFrames)).toEqual(expect.arrayContaining([expect.stringContaining('addTodo')]));

    const payload = `[...document.querySelectorAll('#panel-store [role="region"][aria-label="Payload"] .property-name')].map((el) => el.textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(payload)).toEqual(['params']);

    await showTab(panel, 'Messaging');
    await panel.eval(`(document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.messagingTab.subTab = 'messages', true)`);
    await app.locator('counter button.increment').first().click();
    const message = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed')`;
    await expect.poll(() => panel.eval<boolean>(`!!${message}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${message}.click(), true)`);
    const messageFrame = `document.querySelector('#panel-messaging [role="region"][aria-label="Published from"] ol.stack-trace li .stack-fn')`;
    await expect.poll(() => panel.eval<string>(`${messageFrame}?.textContent ?? ''`)).toContain('increment');
    await expect.poll(() => panel.eval<string>(`${messageFrame}.closest('li').querySelector('.link-btn').textContent`)).toBe(`counter.js:${lineIn('aurelia1-app/src/components/counter.js', "publish('counter:changed'")}`);

    await panel.eval(`(document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.applySetting('recordOrigins', false), true)`);
    await showTab(panel, 'Store');
    await app.locator('.add-todo-btn').click();
    await expect.poll(() => storeLabels()).toEqual(['addTodo', 'addTodo', '@init']);
    await panel.eval(`(document.querySelector('#panel-store [role="option"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-store .origin-note')?.textContent.trim() ?? ''`)).toBe('Record where they come from');
    panel.close();
  });
});
