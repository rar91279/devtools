import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// The app starts 5 s after load, after the pre-hook stood down (3 s): the hook still finds it,
// and the Store works without time travel.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const NAMES = `[...document.querySelectorAll('#component-tree [role=treeitem] .node-name')].map((n) => n.textContent.trim())`;

test.describe('App that starts late in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('is detected after the pre-hook stood down and its Store has no time travel', async () => {
    test.setTimeout(60000);
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?delayStart=5000');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect(app.locator('user-card').first()).toBeVisible({ timeout: 15000 });
    await expect.poll(() => panel.eval<string[]>(NAMES), { timeout: 20000 }).toContain('user-card');

    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-store')?.textContent ?? ''`), { timeout: 10000 }).toContain('Time travel is off: this store does not keep past states.');
    panel.close();
  });
});
