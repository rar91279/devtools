import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, realKey, showPanel, targets } from '../helpers/devtools-cdp';

// Real DevTools path: Alt+U goes through the panel's own key handling and inspectedWindow.eval, and only the
// real DevTools page holds the lifetime port whose close turns flashing off in the page.

const flashNames = (app: Page): Promise<string[]> =>
  app.evaluate(() => ((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getUpdateFlashes?.() ?? []).map((f: { name: string }) => f.name));
const clickIncrement = (app: Page) => app.evaluate(() => (document.querySelector('counter button.increment') as HTMLButtonElement).click());

test.describe('Update highlighting in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Alt+U in the panel turns flashing on and closing DevTools turns it off', async () => {
    const app: Page = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4173/');
    await expect(app.locator('counter').first()).toBeVisible();

    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 10000 }).toBe(true);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('[role=tab]')`)).toBe(true);
    await panel.eval(`(document.querySelector('[role=tab]').focus(), true)`);
    await realKey(panel, 'KeyU', 'u');
    await expect.poll(() => panel.eval<string | null>(`localStorage.getItem('au-devtools.updateHighlight')`)).toBe('true');
    await expect.poll(() => panel.eval<string>(`document.querySelector('[role=status]')?.textContent.trim() ?? ''`)).toBe('Update highlighting on');

    await expect.poll(async () => {
      await clickIncrement(app);
      return flashNames(app);
    }, { timeout: 10000 }).toContain('counter');
    panel.close();

    const devtools = (await targets(port)).find((t) => t.url.startsWith('devtools://')) as unknown as { id: string };
    await fetch(`http://127.0.0.1:${port}/json/close/${devtools.id}`);
    await expect.poll(async () => {
      await app.waitForTimeout(700);
      await clickIncrement(app);
      await app.waitForTimeout(100);
      return flashNames(app);
    }, { timeout: 10000 }).toEqual([]);
  });
});
