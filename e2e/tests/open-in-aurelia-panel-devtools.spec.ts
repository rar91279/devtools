import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, connect, connectSidebar, inspectInElements, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// The Elements pane's Open in Aurelia panel link in real DevTools, on both fixtures

const PANE = 'sidebar-app inspector-view';
const LINK = `document.querySelector('sidebar-app .open-panel-link')`;
const HEADER = `document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`;
const SELECTED_ROW = `document.querySelector('#panel-components [role=treeitem][aria-selected=true]')?.id`;
const CARD_ROWS = `[...document.querySelectorAll('#panel-components [role=treeitem]')].filter((r) => r.querySelector('.node-name').textContent.trim() === 'user-card').map((r) => r.id)`;

async function panelPage(port: string): Promise<Cdp | null> {
  const target = (await targets(port)).find((t) => t.url.endsWith('/panel.html'));
  return target ? connect(target.webSocketDebuggerUrl) : null;
}

test.describe('Open in Aurelia panel in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4173/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`selects the second user-card in the Aurelia panel on ${name}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      const elements = await inspectInElements(port, 'user-card ~ user-card');
      const sidebar = await connectSidebar(port);
      await expect.poll(() => sidebar.eval<string>(`document.querySelector('${PANE} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
      await expect.poll(() => sidebar.eval<string>(`${LINK}?.textContent.trim()`)).toBe('Open in Aurelia panel');

      await sidebar.eval(`(${LINK}.click(), true)`);
      // Headless DevTools answers panel.show() but keeps Elements selected; the devtools page keeps the request for the panel's first show
      await app.waitForTimeout(500);
      const switched = (await elements.eval<string>(SELECTED_PANEL)).endsWith('Aurelia');
      test.info().annotations.push({ type: 'path', description: switched ? 'DevTools switched to the Aurelia panel' : 'Headless DevTools kept Elements; the test showed the panel' });
      expect(await sidebar.eval<string>(`${LINK}.textContent.trim()`)).toBe('Open in Aurelia panel');
      const panel = switched ? (await panelPage(port))! : await showPanel(port, 'Aurelia', '/panel.html');

      await expect.poll(() => panel.eval<string>(HEADER), { timeout: 15000 }).toBe('user-card');
      await expect.poll(() => panel.eval<string[]>(CARD_ROWS)).toHaveLength(2);
      const cards = await panel.eval<string[]>(CARD_ROWS);
      await expect.poll(() => panel.eval<string>(SELECTED_ROW)).toBe(cards[1]);
      panel.close();
      elements.close();
      sidebar.close();
    });
  }
});
