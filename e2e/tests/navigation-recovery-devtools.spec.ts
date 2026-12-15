import { test, expect, type BrowserContext } from '@playwright/test';
import { connect, frontend, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// Dead ends with a next step in real DevTools: Select parent reveals in Elements, and the pane's frame link reaches the panel's frame rows.

const js = JSON.stringify;
const PANE_NAME = `document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`;
const NAV_NOTICE = `document.querySelector('sidebar-app inspector-view .notice-error[role=alert]')?.textContent.replace(/\\s+/g, ' ').trim() ?? null`;
const button = (scope: string, text: string) => `[...document.querySelectorAll(${js(`${scope} button`)})].find((b) => b.textContent.trim() === ${js(text)})`;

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

test.describe('Navigation recovery in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Select parent in the Elements pane reveals the nearest ancestor still on the page', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('toggled-panel')).toBeVisible();
    const sidebar = await openSidebar(port);
    await inspect(sidebar, 'toggled-panel');
    await expect.poll(() => sidebar.eval<string>(PANE_NAME), { timeout: 15000 }).toBe('toggled-panel');

    // Not following keeps the pane on the removed component instead of the node DevTools selects next
    await sidebar.eval(`(document.querySelector('sidebar-app').$au['au:resource:custom-element'].viewModel.applySetting('follow', false), true)`);
    await app.locator('.toggle-panel-btn').click();
    await expect(app.locator('toggled-panel')).toHaveCount(0);
    // The pane has no Reveal in Elements; Scroll into view finds the component gone the same way
    await sidebar.eval(`(async () => {
      document.querySelector('sidebar-app inspector-view button[aria-label="More actions"]').click();
      const item = () => [...document.querySelectorAll('sidebar-app [role=menuitem]')].find((i) => i.textContent.trim() === 'Scroll into view');
      for (let i = 0; i < 40 && !item(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
      item().click();
      return true;
    })()`);
    await expect.poll(() => sidebar.eval<string | null>(NAV_NOTICE), { timeout: 10000 }).toContain('This component is no longer on the page.');

    // Following again without a resync, so the pane takes the ancestor Select parent reveals
    await sidebar.eval(`(document.querySelector('sidebar-app').$au['au:resource:custom-element'].viewModel.followChromeSelection = true, true)`);
    await sidebar.eval(`(${button('sidebar-app inspector-view .notice-error', 'Select parent')}.click(), true)`);
    await expect.poll(() => sidebar.eval<string>(PANE_NAME), { timeout: 10000 }).toBe('app');
    expect(await sidebar.eval<string | null>(NAV_NOTICE)).toBeNull();
    sidebar.close();
  });

  test('the pane frame link opens the panel with the first frame row focused and expanded', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4190/frames.html');
    await expect.poll(() => app.frame({ url: 'http://localhost:4190/' })?.locator('counter').count() ?? 0, { timeout: 15000 }).toBeGreaterThan(0);
    const sidebar = await openSidebar(port);
    await inspect(sidebar, 'body');
    const link = button('sidebar-app state-notice .notice-checks', 'Show the frames in the Aurelia panel');
    await expect.poll(() => sidebar.eval<boolean>(`!!${link}`), { timeout: 15000 }).toBe(true);
    await sidebar.eval(`(${link}.click(), true)`);
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('sidebar-app > .sr-only[role=status]')?.textContent.trim()`)).toMatch(/Showing the frames in the Aurelia panel|Click the Aurelia tab at the top of DevTools to see the frames/);

    // Headless DevTools ignores panel.show(), so the test shows the panel; the request waits for its first show
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`document.activeElement?.id ?? ''`), { timeout: 15000 }).toBe('tree-frame@http://localhost:4190/');
    expect(await panel.eval<string | null>(`document.activeElement.getAttribute('aria-expanded')`)).toBe('true');
    sidebar.close();
    panel.close();
  });
});
