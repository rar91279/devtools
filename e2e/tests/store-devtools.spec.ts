import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Unlike the bridged specs, this drives the real chrome.devtools path: devtools.ts injects the hook and
// toggles streaming, and pushed batches travel through the content script and runtime messaging.

const showAureliaPanel = (port: string) => showPanel(port, 'Aurelia', '/panel.html');

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const labels = (panel: Cdp) =>
  panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`);

test.describe('Store tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('records live dispatches, also after the page reloads', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('.store-count')).toHaveText('0');
    const panel = await showAureliaPanel(port);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel)).toEqual(['@init']);

    await app.locator('.store-add-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['addItem', '@init']);

    await app.reload();
    await expect(app.locator('.store-count')).toHaveText('0');
    await expect.poll(() => labels(panel), { timeout: 10000 }).toEqual(['@init']);
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['increment', '@init']);
    panel.close();
  });
});
