import { test, expect, type BrowserContext } from '@playwright/test';
import { blockIdePorts, connect, frontend, launchWithDevTools, realKey, targets, type Cdp } from '../helpers/devtools-cdp';

// Real chrome.devtools path: the Elements-pane search reads the Aurelia 2 controller tree through inspectedWindow.eval.

async function openSidebar(port: string): Promise<Cdp> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    const view = UI.InspectorView.InspectorView.instance();
    const id = view.tabbedPane.tabIds().find((tab) => tab === 'elements');
    if (id) await view.showPanel(id);
    return !!id;
  })()`)).toBe(true);
  await expect.poll(() => devtools.eval<string[]>(`(async () => {
    const Elements = await import('./panels/elements/elements.js');
    const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
    const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
    const ids = pane.tabIds().filter((id) => !builtIn.includes(id));
    if (ids.length) pane.selectTab(ids[0]);
    return ids;
  })()`), { timeout: 10000 }).toHaveLength(1);
  devtools.close();
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sidebar.html')))).toBeTruthy();
  const sidebar = await blockIdePorts(await connect(target!.webSocketDebuggerUrl));
  await expect.poll(() => sidebar.eval<boolean>(`!!document.querySelector('component-search input')`), { timeout: 10000 }).toBe(true);
  return sidebar;
}

const search = (text: string) => `(() => {
  const input = document.querySelector('component-search input');
  input.focus();
  input.value = ${JSON.stringify(text)};
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`;

const OPTIONS = `[...document.querySelectorAll('[role=option]')].map((o) => o.textContent.replace(/\\s+/g, ' ').trim())`;

test.describe('Elements-pane search in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('finds, marks and selects containerless and shadow-DOM components', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('shadow-card')).toBeVisible();
    const sidebar = await openSidebar(port);

    await sidebar.eval(search('shadow-ch'));
    await expect.poll(() => sidebar.eval<string[]>(OPTIONS), { timeout: 10000 }).toEqual(['shadow-child shadow DOM']);

    await sidebar.eval(search('plain'));
    await expect.poll(() => sidebar.eval<string[]>(OPTIONS), { timeout: 10000 }).toEqual(['plain-note no host element']);
    await sidebar.eval(`document.querySelector('component-search input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))`);
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('inspector-view .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('plain-note');
    sidebar.close();
  });

  test('searches once typing pauses, and finds Aurelia 1 components from the same tree read', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const sidebar = await openSidebar(port);
    await sidebar.eval(`(() => {
      window.__searches = 0;
      const w = chrome.devtools.inspectedWindow;
      const ev = w.eval.bind(w);
      w.eval = (expr, ...rest) => { if (String(expr).includes('getComponentTreeV2') && String(expr).includes('results')) window.__searches++; return ev(expr, ...rest); };
      return true;
    })()`);
    for (const text of ['u', 'us', 'use', 'user', 'user-', 'user-c']) await sidebar.eval(search(text));

    await expect.poll(() => sidebar.eval<string[]>(OPTIONS), { timeout: 10000 }).toEqual(expect.arrayContaining(['user-card']));
    expect(await sidebar.eval<number>(`window.__searches`)).toBe(1);
    sidebar.close();
  });

  test('Settings replace the pane content and keep the inspected component', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('shadow-card')).toBeVisible();
    const sidebar = await openSidebar(port);
    await sidebar.eval(search('plain-n'));
    await expect.poll(() => sidebar.eval<string[]>(OPTIONS), { timeout: 10000 }).toHaveLength(1);
    await sidebar.eval(`document.querySelector('component-search input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))`);
    const NAME = `document.querySelector('inspector-view .component-name')?.textContent.trim()`;
    await expect.poll(() => sidebar.eval<string>(NAME), { timeout: 10000 }).toBe('plain-note');

    const FOUND = `document.activeElement?.getAttribute('placeholder')`;
    await realKey(sidebar, 'KeyF', 'f', 2, { target: `document.querySelector('button[aria-label=Settings]')`, effect: async () => (await sidebar.eval<string>(FOUND)) === 'Find component' });
    expect(await sidebar.eval<string>(FOUND)).toBe('Find component');

    await sidebar.eval(`(document.querySelector('button[aria-label=Settings]').focus(), true)`);
    await realKey(sidebar, 'Minus', '?', 8);
    await expect.poll(() => sidebar.eval<string>(`document.activeElement?.id`)).toBe('shortcuts-heading');
    expect(await sidebar.eval<number>(`document.querySelectorAll('#settings-page table').length`)).toBeGreaterThan(0);
    expect(await sidebar.eval<boolean>(`document.querySelector('.sidebar-body').hidden`)).toBe(true);

    await realKey(sidebar, 'Escape', 'Escape', 0);
    await expect.poll(() => sidebar.eval<boolean>(`!!document.querySelector('#settings-page')`)).toBe(false);
    expect(await sidebar.eval<string>(NAME)).toBe('plain-note');
    expect(await sidebar.eval<string>(`document.activeElement?.getAttribute('aria-label')`)).toBe('Settings');
    sidebar.close();
  });
});
