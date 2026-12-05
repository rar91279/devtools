import { test, expect, type BrowserContext } from '@playwright/test';
import { connect, frontend, launchWithDevTools, realKey, targets, type Cdp } from '../helpers/devtools-cdp';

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
  const sidebar = await connect(target!.webSocketDebuggerUrl);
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
    await expect.poll(() => sidebar.eval<string[]>(OPTIONS), { timeout: 10000 }).toEqual(['el shadow-child #shadow']);

    await sidebar.eval(search('plain'));
    await expect.poll(() => sidebar.eval<string[]>(OPTIONS), { timeout: 10000 }).toEqual(['el plain-note containerless']);
    await sidebar.eval(`document.querySelector('component-search input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))`);
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('inspector-view .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('plain-note');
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

    await sidebar.eval(`(document.querySelector('button[aria-label=Settings]').focus(), true)`);
    await realKey(sidebar, 'Minus', '?', 8);
    await expect.poll(() => sidebar.eval<string>(`document.activeElement?.id`)).toBe('settings-shortcuts');
    const GROUPS = `[...document.querySelectorAll('#settings-page legend, #settings-page h3')].map((el) => el.textContent.trim())`;
    expect(await sidebar.eval<string[]>(GROUPS)).toEqual(['General', 'Editor', 'Keyboard shortcuts']);
    expect(await sidebar.eval<boolean>(`document.querySelector('.sidebar-body').hidden`)).toBe(true);

    await realKey(sidebar, 'Escape', 'Escape', 0);
    await expect.poll(() => sidebar.eval<boolean>(`!!document.querySelector('#settings-page')`)).toBe(false);
    expect(await sidebar.eval<string>(NAME)).toBe('plain-note');
    expect(await sidebar.eval<string>(`document.activeElement?.getAttribute('aria-label')`)).toBe('Settings');
    sidebar.close();
  });
});
