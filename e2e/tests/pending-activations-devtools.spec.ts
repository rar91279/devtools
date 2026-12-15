import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// Real DevTools path: only the real devtools page turns streaming on, and with it the hook's pending tracking

const SLOW_BADGE = `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'slow-panel')?.querySelector('.node-kind.pending')?.textContent.trim() ?? ''`;

test.describe('Pending activations in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('a slow binding() gets an activating badge that goes away when it finishes', async () => {
    const app: Page = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4190/');
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('[role=treeitem]')`), { timeout: 10000 }).toBe(true);

    await app.click('.show-slow-btn');
    await expect.poll(() => panel.eval<string>(SLOW_BADGE), { timeout: 5000 }).toMatch(/^activating \d+\.\d s$/);
    await app.click('.finish-loading-btn');
    await expect.poll(() => panel.eval<string>(SLOW_BADGE)).toBe('');
    await expect(app.locator('.slow-panel')).toHaveText('Slow panel loaded');
    panel.close();
  });
});
