import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { waitForRow } from '../helpers/row-wait';
import { SELECTED_PANEL, connect, connectSidebar, inspectInElements, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// The Elements pane's Open in Aurelia panel link in real DevTools, on both fixtures.
// Chrome runs ExtensionPanel.show() only inside a DevTools-dispatched user action, never from a runtime message,
// so the pane cannot switch tabs: it selects the component in the panel and says so visibly.

const PANE = 'sidebar-app inspector-view';
const LINK = `document.querySelector('sidebar-app .open-panel-link')`;
const NOTE = `document.querySelector('sidebar-app .open-panel-note')`;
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

  async function open(url: string): Promise<Page> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('user-card').nth(1)).toBeVisible();
    return app;
  }

  async function activateLinkOnSecondCard(): Promise<{ elements: Cdp; sidebar: Cdp }> {
    const elements = await inspectInElements(port, 'user-card ~ user-card');
    const sidebar = await connectSidebar(port);
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${PANE} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
    await expect.poll(() => sidebar.eval<string>(`${LINK}?.textContent.trim()`)).toBe('Open in Aurelia panel');
    expect(await sidebar.eval<string[]>(`[...document.querySelectorAll('${PANE} .header-actions button')].map((b) => b.getAttribute('aria-label'))`)).toEqual(['Open in sources', 'Open in editor']);
    await sidebar.eval(`(${LINK}.click(), true)`);
    return { elements, sidebar };
  }

  async function expectSecondCardSelected(panel: Cdp) {
    await expect.poll(() => panel.eval<string>(HEADER), { timeout: 15000 }).toBe('user-card');
    await expect.poll(() => panel.eval<string[]>(CARD_ROWS)).toHaveLength(2);
    const cards = await panel.eval<string[]>(CARD_ROWS);
    await expect.poll(() => panel.eval<string>(SELECTED_ROW)).toBe(cards[1]);
  }

  for (const [name, url] of [['Aurelia 1', 'http://localhost:4175/'], ['Aurelia 2', 'http://localhost:4192/']]) {
    test(`selects the second user-card in the Aurelia panel on ${name}`, async () => {
      await open(url);
      const { elements, sidebar } = await activateLinkOnSecondCard();
      await expect.poll(() => sidebar.eval<string>(`${NOTE}?.textContent.trim() ?? ''`), { timeout: 5000 }).not.toBe('');
      const switched = (await elements.eval<string>(SELECTED_PANEL)).endsWith('Aurelia');
      test.info().annotations.push({ type: 'path', description: switched ? 'DevTools switched to the Aurelia panel' : 'DevTools kept Elements; the test showed the panel' });
      const panel = switched ? (await panelPage(port))! : await showPanel(port, 'Aurelia', '/panel.html');
      await expectSecondCardSelected(panel);
      panel.close();
      elements.close();
      sidebar.close();
    });

    test(`says visibly that the panel was not shown on ${name}`, async () => {
      await open(url);
      const { elements, sidebar } = await activateLinkOnSecondCard();
      await expect.poll(() => sidebar.eval<string>(`${LINK}.textContent.trim()`), { timeout: 5000 }).toBe('Switch to the Aurelia tab');
      expect(await elements.eval<string>(SELECTED_PANEL)).toBe('elements');
      expect(await sidebar.eval<string>(`${NOTE}.textContent.trim()`)).toBe('Selected user-card in the Aurelia panel. Click the Aurelia tab at the top of DevTools to see it.');
      expect(await sidebar.eval<boolean>(`(() => { const r = ${NOTE}.getBoundingClientRect(); return r.height > 0 && r.width > 0 && !${NOTE}.closest('.sr-only'); })()`)).toBe(true);
      elements.close();
      sidebar.close();
    });

    test(`selects the second user-card in a panel loaded before on ${name}`, async () => {
      await open(url);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForRow(panel, 'user-card');
      await panel.eval(`([...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'user-card').querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<string>(HEADER)).toBe('user-card');
      const { elements, sidebar } = await activateLinkOnSecondCard();
      await expect.poll(() => sidebar.eval<string>(`${LINK}.textContent.trim()`), { timeout: 5000 }).toBe('Switch to the Aurelia tab');
      (await showPanel(port, 'Aurelia', '/panel.html')).close();
      await expectSecondCardSelected(panel);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await expectSecondCardSelected(panel);
      panel.close();
      elements.close();
      sidebar.close();
    });
  }
});
