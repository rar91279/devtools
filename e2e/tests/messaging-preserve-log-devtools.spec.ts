import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Preserve log keeps the Messaging log across a reload under a divider, in the real DevTools panel, on both fixtures.

const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4174/' },
  { name: 'Aurelia 1', url: 'http://localhost:4175/' },
];

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const TAB = `document.querySelector('#panel-messaging')`;
const PING = 'scope:ping on service-scope';
const KEEP = `${TAB}.querySelector('input[aria-label="Preserve log"]')`;
const rows = (panel: Cdp) =>
  panel.eval<string[]>(`[...${TAB}.querySelectorAll('.messaging-window > *')].map((el) => el.classList.contains('messaging-divider') ? 'divider' : el.querySelector('.messaging-message-name')?.textContent.trim() ?? '').filter((text) => text === 'divider' || text === ${JSON.stringify(PING)})`);

async function openApp(context: BrowserContext, url: string): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator('service-scope .scope-ping')).toBeVisible();
  return app;
}

async function openMessages(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'messages', true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${KEEP}`), { timeout: 10000 }).toBe(true);
  return panel;
}

for (const fixture of FIXTURES) {
  test.describe(`Messaging Preserve log in real DevTools (${fixture.name})`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('a reload keeps the earlier message under a "Page reloaded at" divider and adds the new one on top', async () => {
      const app = await openApp(context, fixture.url);
      const panel = await openMessages(port);
      expect(await panel.eval<boolean>(`(${KEEP}.checked || ${KEEP}.click(), ${KEEP}.checked)`)).toBe(true);
      await app.locator('service-scope .scope-ping').click();
      await expect.poll(() => rows(panel), { timeout: 10000 }).toEqual([PING]);

      await app.reload();
      await expect(app.locator('service-scope .scope-ping')).toBeVisible();
      // The new page's hook records messages only once the panel turned its log on again
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getMessageLog?.(0)?.recording), { timeout: 10000 }).toBe(true);
      await app.locator('service-scope .scope-ping').click();
      await expect.poll(() => rows(panel), { timeout: 10000 }).toEqual([PING, 'divider', PING]);
      expect(await panel.eval<string>(`${TAB}.querySelector('.messaging-divider').textContent.trim()`)).toMatch(/^Page reloaded at \d\d:\d\d:\d\d$/);
      panel.close();
    });

    test('without Preserve log a reload empties the log', async () => {
      const app = await openApp(context, fixture.url);
      const panel = await openMessages(port);
      expect(await panel.eval<boolean>(`(${KEEP}.checked && ${KEEP}.click(), ${KEEP}.checked)`)).toBe(false);
      await app.locator('service-scope .scope-ping').click();
      await expect.poll(() => rows(panel), { timeout: 10000 }).toEqual([PING]);

      await app.reload();
      await expect(app.locator('service-scope .scope-ping')).toBeVisible();
      await expect.poll(() => rows(panel), { timeout: 10000 }).toEqual([]);
      panel.close();
    });
  });
}
