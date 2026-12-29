import { test, expect, type BrowserContext } from '@playwright/test';
import { connect, frontend, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// Real DevTools: the notices come back after the tab navigates to a page without Aurelia, and the Elements pane says
// which component it shows for the selected element, or that the element is outside any component.

const js = JSON.stringify;
const NOTICE_TITLE = `document.querySelector('state-notice .notice-title')?.textContent.trim() ?? null`;
const OUTSIDE = `document.querySelector('sidebar-app .outside-notice')?.textContent.replace(/\\s+/g, ' ').trim() ?? null`;
const PANE_NAME = `document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim() ?? null`;
const CONTEXT_NOTE = `document.querySelector('sidebar-app inspector-view .context-note')?.textContent.replace(/\\s+/g, ' ').trim() ?? null`;
const PANEL_ROWS = `[...document.querySelectorAll('[role=treeitem] .node-name')].map((n) => n.textContent.trim())`;
const PICK = `!!document.querySelector('button[aria-keyshortcuts="Alt+P"]')`;
const OPEN_TEMPLATE = `(() => {
  const internals = document.querySelector('sidebar-app inspector-view [data-section="internals"]');
  if (internals?.getAttribute('aria-expanded') === 'false') internals.click();
  const template = document.querySelector('sidebar-app inspector-view .section-header[data-section="template"]');
  if (template && template.getAttribute('aria-expanded') !== 'true') template.click();
  return template?.getAttribute('aria-expanded') ?? '';
})()`;

async function openSidebar(port: string): Promise<Cdp> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    const view = UI.InspectorView.InspectorView.instance();
    const id = view.tabbedPane.tabIds().find((tab) => tab === 'elements');
    if (id) await view.showPanel(id);
    return !!id;
  })()`)).toBe(true);
  await expect.poll(() => devtools.eval<number>(`(async () => {
    const Elements = await import('./panels/elements/elements.js');
    const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
    const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
    const ids = pane.tabIds().filter((id) => !builtIn.includes(id));
    if (ids.length) pane.selectTab(ids[0]);
    return ids.length;
  })()`), { timeout: 10000 }).toBe(1);
  devtools.close();
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sidebar.html')))).toBeTruthy();
  return connect(target!.webSocketDebuggerUrl);
}

const inspect = (sidebar: Cdp, selector: string) =>
  sidebar.eval(`new Promise((r) => chrome.devtools.inspectedWindow.eval(${js(`inspect(document.querySelector(${js(selector)}))`)}, () => r(true)))`);

test.describe('Detection states in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('the panel and the pane show the not-found notice after navigating away and the app again after coming back', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('counter').first()).toBeVisible();
    let panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(PANEL_ROWS), { timeout: 15000 }).toContain('app');
    const sidebar = await openSidebar(port);
    await expect.poll(() => sidebar.eval<boolean>(PICK), { timeout: 10000 }).toBe(true);
    expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__)).toBe(2);
    expect(await app.evaluate(() => '__AURELIA_DEVTOOLS_VERSION__' in window)).toBe(false);

    await app.goto(`${baseURL}/non-aurelia.html`);
    await expect.poll(() => sidebar.eval<string | null>(NOTICE_TITLE), { timeout: 5000 }).toBe('No Aurelia app on this page yet');
    // A hidden panel stops polling; showing it picks up the new state
    panel.close();
    panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string | null>(NOTICE_TITLE), { timeout: 5000 }).toBe('No Aurelia app on this page yet');
    expect(await panel.eval<boolean>(PICK)).toBe(false);
    expect(await sidebar.eval<boolean>(PICK)).toBe(false);

    await app.goto(baseURL!);
    await expect.poll(() => panel.eval<string[]>(PANEL_ROWS), { timeout: 15000 }).toContain('app');
    expect(await panel.eval<string | null>(NOTICE_TITLE)).toBeNull();
    expect(await panel.eval<string | null>(`document.querySelector('[role="tab"][aria-selected="true"]')?.id ?? null`)).toBe('tab-components');
    sidebar.close();
    panel.close();
  });

  // The Aurelia 1 fixture hosts its app on <body>, so <html> is the element outside any component there
  for (const [label, url, outside] of [['Aurelia 2', 'http://localhost:4192/', 'body'], ['Aurelia 1', 'http://localhost:4175/', 'html']]) {
    test(`${label}: the pane names the containing component and clears for <${outside}>`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const sidebar = await openSidebar(port);

      await inspect(sidebar, 'user-card .user-avatar');
      await expect.poll(() => sidebar.eval<string | null>(PANE_NAME), { timeout: 15000 }).toBe('user-card');
      expect(await sidebar.eval<string | null>(CONTEXT_NOTE)).toBe('Showing user-card, the component that contains div.user-avatar. Its bindings: ${initials}.');

      await inspect(sidebar, 'counter .increment');
      await expect.poll(() => sidebar.eval<string | null>(CONTEXT_NOTE), { timeout: 10000 }).toBe('Showing counter, the component that contains button.increment. Its bindings: click.trigger="increment()".');
      await expect.poll(() => sidebar.eval<string>(OPEN_TEMPLATE), { timeout: 10000 }).toBe('true');
      await expect.poll(() => sidebar.eval<string[]>(`[...document.querySelectorAll('sidebar-app inspector-view .binding-row.on-selection .binding-target')].map((el) => el.textContent.trim() + ' | ' + el.title)`), { timeout: 10000 }).toEqual(['click | Binds button.increment, the selected element']);
      expect(await sidebar.eval<string[]>(`[...document.querySelectorAll('sidebar-app inspector-view .binding-row.on-selection')].map((row) => [row.querySelector('.binding-head').getAttribute('aria-description'), getComputedStyle(row).boxShadow.includes('inset'), getComputedStyle(row).backgroundColor].join(' | '))`)).toEqual(['Binds button.increment, the selected element | true | rgba(0, 0, 0, 0)']);

      await inspect(sidebar, 'user-card');
      await expect.poll(() => sidebar.eval<string | null>(CONTEXT_NOTE), { timeout: 10000 }).toBeNull();
      expect(await sidebar.eval<string | null>(PANE_NAME)).toBe('user-card');

      await inspect(sidebar, outside);
      await expect.poll(() => sidebar.eval<string | null>(OUTSIDE), { timeout: 10000 }).toBe(`<${outside}> is not inside an Aurelia component. Select an element inside the app, or pick one on the page.`);
      expect(await sidebar.eval<string>(`getComputedStyle(document.querySelector('sidebar-app inspector-view')).display`)).toBe('none');
      expect(await sidebar.eval<string>(`document.querySelector('sidebar-app').innerText`)).not.toMatch(/\btree\b/);
      sidebar.close();
    });
  }

  test('Aurelia 1: the pane names the bindings of elements in the default content of a slot and directly in the template', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/panels?slots');
    await expect(app.locator('.panel-default .info-more')).toBeVisible();
    const sidebar = await openSidebar(port);
    for (const [selector, note] of [
      ['.panel-default .info-more', 'Showing info-panel, the component that contains button.info-more. Its bindings: click.trigger="more()".'],
      ['.panel-default .info-hint', 'Showing info-panel, the component that contains i.info-hint. Its bindings: ${hint}.'],
      ['.panel-default .info-panel', 'Showing info-panel, the component that contains div.info-panel.'],
    ]) {
      await inspect(sidebar, selector);
      await expect.poll(() => sidebar.eval<string | null>(CONTEXT_NOTE), { timeout: 15000 }).toBe(note);
    }
    sidebar.close();
  });
});
