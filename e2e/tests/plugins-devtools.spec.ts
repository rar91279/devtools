import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// The v2 fixture with ?plugins in the real DevTools panel: the Plugins tab lists the plugins after detection, without any plugin event.

const TABS = `[...document.querySelectorAll('.panel-bar [role=tab]')].map((t) => t.textContent.trim())`;
const OPTIONS = `[...document.querySelectorAll('#panel-plugins [role=option] .timeline-title')].map((o) => o.textContent.trim())`;

test.describe('Plugins tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('lists the page plugin and the built-ins after detection', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4173/forms?plugins');
    await expect(app.locator('.forms-page')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(TABS), { timeout: 15000 }).toEqual(['Components', 'Timeline', 'Profiler', 'Memory', 'Router', 'Services', 'Store', 'Messaging', 'Plugins']);
    await panel.eval(`([...document.querySelectorAll('.panel-bar [role=tab]')].at(-1).click(), true)`);
    await expect.poll(() => panel.eval<string[]>(OPTIONS)).toEqual(['Cart', 'i18n', 'Dialogs']);
    panel.close();
  });
});
