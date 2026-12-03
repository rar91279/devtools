import { test, expect, type BrowserContext, type ConsoleMessage, type Page } from '@playwright/test';
import { connect, frontend, launchWithDevTools, realKey, SELECTED_PANEL, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// The Aurelia 1 fixture (e2e/fixtures/aurelia1-app, aurelia-script 1.5.2) in real DevTools: devtools.ts injects the hook
// and every call goes through inspectedWindow.eval, so the v1 branches run exactly as a user sees them.

const V1_URL = 'http://localhost:4175/';
const js = JSON.stringify;
const ROW = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const VISIBLE_ROWS = `[...document.querySelectorAll('[role=treeitem]')].filter((r) => r.checkVisibility()).map((r) => r.querySelector('.node-name').textContent.trim())`;
const PANEL_INSPECTOR = '#panel-components inspector-view';
const SIDEBAR_INSPECTOR = 'sidebar-app inspector-view';

const propertyRow = (scope: string, name: string) =>
  `[...document.querySelectorAll(${js(`${scope} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const propertyValue = (cdp: Cdp, scope: string, name: string) => cdp.eval<string | undefined>(`${propertyRow(scope, name)}?.querySelector('.property-value')?.textContent.trim()`);
const inspectorText = (cdp: Cdp, scope: string) => cdp.eval<string>(`document.querySelector(${js(scope)})?.innerText ?? ''`);
const sectionHeader = (scope: string, title: string) =>
  `[...document.querySelectorAll(${js(`${scope} .section-header`)})].find((h) => h.querySelector('.section-title')?.textContent.trim() === ${js(title)})`;
const expand = (cdp: Cdp, scope: string, title: string) =>
  cdp.eval(`(() => { const h = ${sectionHeader(scope, title)}; if (h.getAttribute('aria-expanded') === 'false') h.click(); return true; })()`);
const sectionText = (cdp: Cdp, scope: string, title: string) => cdp.eval<string>(`${sectionHeader(scope, title)}?.closest('section')?.innerText ?? ''`);
const showTab = (panel: Cdp, tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${js(tab)}).click(), true)`);
const visiblePanelText = (panel: Cdp, id: string) => panel.eval<string>(`document.getElementById(${js(id)})?.innerText ?? ''`);

async function openV1(context: BrowserContext): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(V1_URL);
  await expect(app.locator('counter-card')).toBeVisible();
  return app;
}

async function openPanel(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!${ROW('counter-card')}`), { timeout: 15000 }).toBe(true);
  return panel;
}

async function selectRow(panel: Cdp, name: string) {
  await panel.eval(`(${ROW(name)}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`${ROW(name)}.getAttribute('aria-selected')`)).toBe('true');
  await expect.poll(() => panel.eval<string>(`document.querySelector('${PANEL_INSPECTOR} .component-name')?.textContent.trim()`)).toBe(name);
}

// Selects a node the way a click in the Elements tree does, and shows the extension's Elements pane
async function inspectInElements(port: string, selector: string): Promise<Cdp> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const SDK = await import('./core/sdk/sdk.js');
    const Common = await import('./core/common/common.js');
    const model = SDK.TargetManager.TargetManager.instance().models(SDK.DOMModel.DOMModel)[0];
    const doc = await model.requestDocument();
    const id = await model.querySelector(doc.id, ${js(selector)});
    if (!id) return false;
    await Common.Revealer.reveal(model.nodeForId(id));
    return true;
  })()`)).toBe(true);
  await expect.poll(() => devtools.eval<number>(`(async () => {
    const Elements = await import('./panels/elements/elements.js');
    const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
    const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
    const ids = pane.tabIds().filter((id) => !builtIn.includes(id));
    if (ids.length) pane.selectTab(ids[0]);
    return ids.length;
  })()`), { timeout: 10000 }).toBe(1);
  return devtools;
}

async function connectSidebar(port: string): Promise<Cdp> {
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sidebar.html')))).toBeTruthy();
  const sidebar = await connect(target!.webSocketDebuggerUrl);
  await expect.poll(() => sidebar.eval<boolean>(`!!document.querySelector('sidebar-app')?.$au`), { timeout: 10000 }).toBe(true);
  return sidebar;
}

function aureliaLogs(app: Page) {
  const messages: ConsoleMessage[] = [];
  app.on('console', (message) => {
    if (message.text().includes('[Aurelia]')) messages.push(message);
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

  test('panel shell and Components tree: v1 label, rows without badges, search, route swap and reload', async () => {
    const app = await openV1(context);
    const errors: string[] = [];
    app.on('pageerror', (e) => errors.push(e.message));
    const panel = await openPanel(port);

    expect(await panel.eval<string>(`document.querySelector('panel-app').innerText`)).toContain('Aurelia 1');
    expect(await panel.eval<boolean>(`!!document.querySelector('panel-app [role=alert]')`)).toBe(false);
    const names = await panel.eval<string[]>(VISIBLE_ROWS);
    expect(names).toEqual(expect.arrayContaining(['counter-card', 'item-list', 'highlight']));
    expect(names).not.toContain('plain-note');
    const labels = await panel.eval<string[]>(`[...document.querySelectorAll('[role=treeitem]')].map((r) => r.getAttribute('aria-label'))`);
    expect(labels.filter((l) => /containerless|shadow|template controller/.test(l))).toEqual([]);
    expect(await panel.eval<string>(`${ROW('highlight')}.getAttribute('aria-label')`)).toContain('attribute');

    await panel.eval(`(() => { const s = document.querySelector('#panel-components .tree-search'); s.value = 'counter'; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS)).not.toContain('item-list');
    expect(await panel.eval<string[]>(VISIBLE_ROWS)).toContain('counter-card');
    await panel.eval(`(() => { const s = document.querySelector('#panel-components .tree-search'); s.value = ''; s.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);

    await app.locator('a.nav-about').click();
    await expect(app.locator('message-log')).toBeVisible();
    await panel.eval(`(document.querySelector('button[aria-label="Refresh component tree"]')?.click(), true)`);
    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS), { timeout: 10000 }).toEqual(expect.arrayContaining(['counter-card', 'message-log']));
    expect(await panel.eval<string[]>(VISIBLE_ROWS)).not.toContain('item-list');

    await app.reload();
    await expect(app.locator('message-log')).toBeVisible();
    await expect.poll(() => panel.eval<string[]>(VISIBLE_ROWS), { timeout: 15000 }).toEqual(expect.arrayContaining(['counter-card', 'message-log']));
    expect(await panel.eval<string>(`document.querySelector('panel-app').innerText`)).toContain('Aurelia 1');
    expect(errors).toEqual([]);
    panel.close();
  });

  test('the Components tree shows the app root', async () => {
    test.fail(true, 'defect: the v1 tree has no app row; route-href and router-view are the top-level rows');
    await openV1(context);
    const panel = await openPanel(port);
    expect(await panel.eval<string>(`document.querySelector('[role=treeitem][aria-level="1"] .node-name')?.textContent.trim()`)).toBe('app');
    panel.close();
  });

  test('inspector: bindables, properties, polling, inline edit and the v1 unavailable states', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await selectRow(panel, 'counter-card');
    const I = PANEL_INSPECTOR;

    await expect.poll(() => propertyValue(panel, I, 'label')).toBe('"Main counter"');
    expect(await propertyValue(panel, I, 'step')).toBe('"1"');
    expect(await propertyValue(panel, I, 'count')).toBe('0');
    const text = await inspectorText(panel, I);
    expect(text).toContain('Live updates unavailable; refreshing every 500ms.');

    await app.locator('counter-card button.increment').click();
    await expect.poll(() => propertyValue(panel, I, 'count'), { timeout: 1500 }).toBe('1');

    await panel.eval(`(${propertyRow(I, 'count')}.querySelector('.property-value').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${I} .property-editor')`)).toBe(true);
    await panel.eval(`(() => { const input = document.querySelector('${I} .property-editor'); input.value = '7'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
    await expect(app.locator('counter-card .counter-value')).toHaveText('7');
    await expect(app.locator('counter-card .big')).toHaveText('Big');
    await expect.poll(() => propertyValue(panel, I, 'count'), { timeout: 1500 }).toBe('7');

    expect(await panel.eval<string>(`${propertyRow(I, 'count')}.querySelector('.watch-toggle').getAttribute('title')`)).toBe('Not available for Aurelia 1');
    expect(await panel.eval<string>(`${propertyRow(I, 'count')}.querySelector('.watch-toggle').getAttribute('aria-disabled')`)).toBe('true');
    await expand(panel, I, 'Dependencies');
    await expect.poll(() => sectionText(panel, I, 'Dependencies')).toContain('EventAggregator');
    await expand(panel, I, 'Reactivity');
    await expect.poll(() => sectionText(panel, I, 'Reactivity')).toContain('Not available for Aurelia 1.');
    const open = `document.querySelector('${I} button[aria-label="Open component class in Sources panel"]')`;
    expect(await panel.eval<string[]>(`[${open}.getAttribute('aria-disabled'), ${open}.getAttribute('title')]`))
      .toEqual(['true', 'Open in Sources is not available for Aurelia 1']);
    expect(await panel.eval<boolean>(`!!document.querySelector('${I} button[aria-label="Show container"]')`)).toBe(false);

    await selectRow(panel, 'item-list');
    await expand(panel, I, 'Dependencies');
    await expect.poll(() => sectionText(panel, I, 'Dependencies')).toContain('Not available for Aurelia 1.');

    await selectRow(panel, 'counter-card');
    await panel.eval(`(document.querySelector('${I} button[aria-label="Reveal in Elements panel"]').click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('elements');
    await expect.poll(() => devtools.eval<string>(`(async () => {
      const UI = await import('./ui/legacy/legacy.js');
      const SDK = await import('./core/sdk/sdk.js');
      return UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode)?.localName();
    })()`)).toBe('counter-card');
    devtools.close();
    panel.close();
  });

  test('panel inspector lists the custom attribute on the selected element', async () => {
    test.fail(true, 'defect: selecting counter-card in the panel tree shows no Custom attributes section (highlight is missing)');
    await openV1(context);
    const panel = await openPanel(port);
    await selectRow(panel, 'counter-card');
    await expect.poll(() => panel.eval<boolean>(`!!${sectionHeader(PANEL_INSPECTOR, 'Custom attributes')}`), { timeout: 3000 }).toBe(true);
    panel.close();
  });

  test('console references and Log to console use the v1 view-model', async () => {
    const app = await openV1(context);
    const logs = aureliaLogs(app);
    const panel = await openPanel(port);

    await selectRow(panel, 'counter-card');
    await expect.poll(() => app.evaluate(() => (window as any).$au0?.constructor?.name)).toBe('CounterCard');
    await selectRow(panel, 'item-list');
    await expect.poll(() => app.evaluate(() => (window as any).$au0?.constructor?.name)).toBe('ItemList');
    expect(await app.evaluate(() => (window as any).$au1?.constructor?.name)).toBe('CounterCard');

    await selectRow(panel, 'counter-card');
    await app.locator('counter-card button.increment').click();
    await expect.poll(() => propertyValue(panel, PANEL_INSPECTOR, 'count'), { timeout: 1500 }).toBe('1');
    await panel.eval(`(${propertyRow(PANEL_INSPECTOR, 'count')}.querySelector('.log-action').click(), true)`);
    await expect.poll(() => logs.length).toBe(1);
    expect(logs[0].text()).toContain('[Aurelia]%c <counter-card>.count');
    expect(await logs[0].args().at(-1)!.jsonValue()).toBe(1);
    panel.close();
  });

  test('hover outlines the host, the picker selects counter-card, containerless gets no overlay', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    const overlay = app.locator('au-devtools-overlay');

    const box = await panel.eval<{ x: number; y: number }>(`(() => { const r = ${ROW('counter-card')}.querySelector('.node-name').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y });
    await expect(overlay).toHaveAttribute('data-component', 'counter-card');
    const outline = (await overlay.boundingBox())!;
    const host = await app.locator('counter-card').evaluate((el) => el.getBoundingClientRect().toJSON());
    for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(outline[key] - host[key])).toBeLessThanOrEqual(1);
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 1, y: 1 });

    await selectRow(panel, 'item-list');
    await panel.eval(`(document.querySelector('button[aria-keyshortcuts="Alt+P"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('button[aria-keyshortcuts="Alt+P"]').getAttribute('aria-pressed')`)).toBe('true');
    const note = (await app.locator('.plain-note').boundingBox())!;
    await app.mouse.move(note.x + note.width / 2, note.y + note.height / 2);
    await app.waitForTimeout(200);
    expect(await overlay.getAttribute('data-component')).not.toBe('plain-note');
    const button = (await app.locator('counter-card .counter-label').boundingBox())!;
    await app.mouse.move(button.x + 2, button.y + 2);
    await app.mouse.click(button.x + 2, button.y + 2);
    await expect.poll(() => panel.eval<string>(`${ROW('counter-card')}.getAttribute('aria-selected')`)).toBe('true');
    panel.close();
  });

  test('Timeline records only Navigation; Router, Services, Store and Messaging say not supported; Flash is disabled', async () => {
    const app = await openV1(context);
    const errors: string[] = [];
    app.on('pageerror', (e) => errors.push(e.message));
    const panel = await openPanel(port);

    await showTab(panel, 'Timeline');
    const chips = await panel.eval<Array<[string, string | null, string | null]>>(`[...document.querySelectorAll('.timeline-layers .layer-chip')].map((c) => [c.textContent.trim(), c.getAttribute('aria-disabled'), c.getAttribute('title')])`);
    for (const name of ['Events', 'Event bus', 'Lifecycle']) expect(chips).toContainEqual([name, 'true', 'Not supported in Aurelia 1']);
    expect(chips.find((c) => c[0] === 'Navigation')![1]).not.toBe('true');
    expect(await visiblePanelText(panel, 'panel-timeline')).toContain('Aurelia 1: only Navigation is recorded.');

    await panel.eval(`(document.querySelector('#panel-timeline button[aria-label="Start recording"]').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    await app.locator('counter-card button.increment').click();
    await app.locator('a.nav-about').click();
    await expect(app).toHaveURL(/\/about$/);
    const options = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-timeline [role=option]')].map((o) => o.textContent.replace(/\\s+/g, ' ').trim())`);
    await expect.poll(async () => (await options()).join('\n'), { timeout: 5000 }).toContain('pushState');
    await app.goBack();
    await expect.poll(async () => (await options()).join('\n'), { timeout: 5000 }).toContain('popstate');
    expect((await options()).every((o) => /pushState|replaceState|popstate/.test(o))).toBe(true);

    await showTab(panel, 'Router');
    await expect.poll(() => visiblePanelText(panel, 'panel-router')).toContain('Not supported in this version');
    expect(await visiblePanelText(panel, 'panel-router')).toContain('Navigation is still recorded in Timeline > Navigation.');
    await showTab(panel, 'Services');
    await expect.poll(() => visiblePanelText(panel, 'panel-services')).toContain('Not supported in this version');
    expect(await panel.eval<boolean>(`!!document.querySelector('#panel-services [role=tree]')`)).toBe(false);
    await showTab(panel, 'Store');
    await expect.poll(() => visiblePanelText(panel, 'panel-store')).toContain('Not supported in this version');
    expect(await visiblePanelText(panel, 'panel-store')).not.toContain('No store found');
    await app.locator('counter-card button.increment').click();
    await showTab(panel, 'Messaging');
    await expect.poll(() => visiblePanelText(panel, 'panel-messaging')).toContain('Not supported in this version');

    await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
    const flash = `[...document.querySelectorAll('[role=dialog] label')].find((l) => l.textContent.includes('Flash components on update'))`;
    await expect.poll(() => panel.eval<string>(`${flash}?.querySelector('input').getAttribute('aria-disabled')`)).toBe('true');
    expect(await panel.eval<string>(`document.getElementById('update-highlight-help').textContent.trim()`)).toBe('Not available for Aurelia 1.');
    await panel.eval(`(${flash}.querySelector('input').click(), true)`);
    await panel.eval(`(document.querySelector('[role=tab]').focus(), true)`);
    await realKey(panel, 'KeyU', 'u');
    await expect.poll(() => panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent.trim()`)).toBe('Not available for Aurelia 1');
    expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.updateHighlight')`)).not.toBe('true');
    expect(await panel.eval<boolean>(`${flash}.querySelector('input').checked`)).toBe(false);
    expect(errors).toEqual([]);
    panel.close();
  });

  test('Elements pane: the counter-card host, the highlighted div and a repeated li', async () => {
    await openV1(context);
    const devtools = await inspectInElements(port, 'counter-card');
    const sidebar = await connectSidebar(port);
    const I = SIDEBAR_INSPECTOR;
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${I} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('counter-card');
    await expect.poll(() => propertyValue(sidebar, I, 'label')).toBe('"Main counter"');
    expect(await propertyValue(sidebar, I, 'count')).toBe('0');
    expect(await inspectorText(sidebar, I)).toContain('Live updates unavailable; refreshing every 500ms.');
    await expand(sidebar, I, 'Custom attributes');
    await expect.poll(() => sectionText(sidebar, I, 'Custom attributes')).toContain('highlight');
    expect(await sectionText(sidebar, I, 'Custom attributes')).toContain('color');
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${I} .console-ref')?.textContent.trim()`)).toBe('== $au0 in the Console');

    await inspectInElements(port, '.highlighted');
    await expect.poll(() => inspectorText(sidebar, I), { timeout: 10000 }).toContain('highlight');
    await inspectInElements(port, 'item-list li');
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${I} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('item-list');
    devtools.close();
    sidebar.close();
  });

  const observeMeasures = (app: Page) => app.evaluate(() => {
    const w = window as any;
    w.__auPerf = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceMeasure[]) {
        if ((e.detail as any)?.devtools?.trackGroup === 'Aurelia') w.__auPerf.push({ name: e.name, track: (e.detail as any).devtools.track });
      }
    }).observe({ type: 'measure' });
  });
  const measures = (app: Page): Promise<Array<{ name: string; track: string }>> => app.evaluate(() => (window as any).__auPerf);
  const trackState = (app: Page) => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.configurePerformanceTrack?.() ?? null);

  async function turnTrackOn(panel: Cdp, app: Page) {
    await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
    const track = `[...document.querySelectorAll('[role=dialog] label')].find((l) => l.textContent.includes('Show Aurelia in the Performance panel'))?.querySelector('input')`;
    await expect.poll(() => panel.eval<boolean>(`!!${track}`)).toBe(true);
    expect(await panel.eval<string>(`document.getElementById('performance-track-help').textContent`)).toContain('Aurelia 1: only navigation is shown.');
    await panel.eval(`(${track}.click(), true)`);
    await expect.poll(() => trackState(app)).toEqual({ enabled: true, version: 1 });
  }

  test('Performance track: the Aurelia 1 note, and a route change gives Router measures only', async () => {
    const app = await openV1(context);
    const panel = await openPanel(port);
    await turnTrackOn(panel, app);
    await observeMeasures(app);

    await app.locator('counter-card button.increment').click();
    await app.waitForTimeout(300);
    expect(await measures(app)).toEqual([]);
    await app.locator('a.nav-about').click();
    await expect(app).toHaveURL(/\/about$/);
    await expect.poll(async () => (await measures(app)).map((e) => e.track)).toContain('Router');
    await app.locator('counter-card button.increment').click();
    await app.waitForTimeout(300);
    expect(new Set((await measures(app)).map((e) => e.track))).toEqual(new Set(['Router']));
    expect((await measures(app)).map((e) => e.name)).toContain('/about');
    panel.close();
  });

  test('Performance track: navigation is still measured after a reload', async () => {
    test.fail(true, 'defect: after a reload the v1 history patch is not installed, so no Router measures are emitted');
    const app = await openV1(context);
    const panel = await openPanel(port);
    await turnTrackOn(panel, app);
    await app.reload();
    await expect(app.locator('counter-card')).toBeVisible();
    await expect.poll(() => trackState(app), { timeout: 10000 }).toEqual({ enabled: true, version: 1 });
    await observeMeasures(app);
    await app.locator('a.nav-about').click();
    await expect(app).toHaveURL(/\/about$/);
    await expect.poll(async () => (await measures(app)).map((e) => e.track), { timeout: 3000 }).toContain('Router');
    panel.close();
  });
});
