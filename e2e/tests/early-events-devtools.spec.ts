import { test, expect, type BrowserContext } from '@playwright/test';
import { connect, frontend, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// Real chrome.devtools path: the Elements pane's early events note opens the Aurelia panel on the Timeline tab.

async function openSidebar(port: string): Promise<Cdp> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    const view = UI.InspectorView.InspectorView.instance();
    if (view.tabbedPane.tabIds().includes('elements')) await view.showPanel('elements');
    return view.tabbedPane.selectedTabId === 'elements';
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
  return connect(target!.webSocketDebuggerUrl);
}

const LINK = `[...document.querySelectorAll('a')].find((a) => a.textContent.trim() === 'Show in Timeline')`;

test.describe('Early events in real DevTools', () => {
  let context: BrowserContext;

  test.afterEach(async () => {
    await context.close();
  });

  test('Show in Timeline opens the Aurelia panel on the Timeline tab', async () => {
    let port: string;
    ({ context, port } = await launchWithDevTools());
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4173/');
    await expect(app.locator('counter').first()).toBeVisible();
    const sidebar = await openSidebar(port);
    await expect.poll(() => sidebar.eval<string>(`${LINK}?.parentElement.textContent.trim() ?? ''`), { timeout: 10000 }).toMatch(/^\d+ events? happened before DevTools opened(; \d+ older ones were not kept)?\. Show in Timeline$/);
    await sidebar.eval(`(${LINK}.click(), true)`);
    // Headless DevTools answers panel.show() with shown: true but keeps the Elements panel selected, so the test shows the
    // panel itself; the pane saved the Timeline as the panel's tab before sending the message
    await expect.poll(() => sidebar.eval<string | null>(`localStorage.getItem('au-devtools.panel.tab')`)).toBe('timeline');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string | null>(`document.querySelector('[role="tab"][aria-selected="true"]')?.id ?? null`), { timeout: 10000 }).toBe('tab-timeline');
    sidebar.close();
    panel.close();
  });
});
