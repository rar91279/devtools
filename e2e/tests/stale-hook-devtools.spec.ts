import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// Real DevTools: a page that kept an older hook (an extension update while it stayed open) is told to reload.
// The test stamps the installed hook as older; DevTools sees a hook and does not install its own over it.

const LINE = 'The page still runs the old version of Aurelia DevTools. Reload the page.';
const STALE = `[...document.querySelectorAll('state-notice .notice-title')].some((n) => n.textContent.trim() === ${JSON.stringify(LINE)})`;
const PANEL_ROWS = `[...document.querySelectorAll('[role=treeitem] .node-name')].map((n) => n.textContent.trim())`;
const RELOAD = `(() => {
  const notice = [...document.querySelectorAll('state-notice .notice')].find((n) => n.textContent.includes(${JSON.stringify(LINE)}));
  notice.querySelector('button').click();
  return notice.getAttribute('role');
})()`;

test.describe('Older inspector notice in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Aurelia 2: an older hook shows the line until Reload page', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(PANEL_ROWS), { timeout: 15000 }).toContain('app');
    expect(await panel.eval<boolean>(STALE)).toBe(false);

    await app.evaluate(() => { (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.__au_devtools_installed__ = 'older01'; });
    await expect.poll(() => panel.eval<boolean>(STALE), { timeout: 10000 }).toBe(true);
    expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.__au_devtools_installed__)).toBe('older01');

    const reloaded = app.waitForEvent('load');
    expect(await panel.eval<string>(RELOAD)).toBe('status');
    await reloaded;
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.__au_devtools_installed__), { timeout: 15000 }).toMatch(/^[0-9a-f]{8}$/);
    await expect.poll(() => panel.eval<string[]>(PANEL_ROWS), { timeout: 15000 }).toContain('app');
    await expect.poll(() => panel.eval<boolean>(STALE), { timeout: 10000 }).toBe(false);
    panel.close();
  });

  test('Aurelia 1: a fresh page shows no old version line', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('[role=treeitem]').length`), { timeout: 15000 }).toBeGreaterThan(0);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    expect(await panel.eval<boolean>(STALE)).toBe(false);
    panel.close();
  });
});
