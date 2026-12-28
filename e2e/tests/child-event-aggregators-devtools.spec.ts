import { test, expect, type BrowserContext, type ConsoleMessage, type Page } from '@playwright/test';
import { SELECTED_PANEL, SOURCES_SELECTION, frontend, launchWithDevTools, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

// service-scope registers its own event aggregator on both fixtures; Messaging lists it and Publish can go through it
const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4174/' },
  { name: 'Aurelia 1', url: 'http://localhost:4175/' },
];

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const ROW = (name: string) =>
  `[...document.querySelectorAll('#panel-messaging [role="treeitem"]')].find((el) => { const l = el.getAttribute('aria-label'); return l === ${JSON.stringify(name)} || l.startsWith(${JSON.stringify(name + ',')}); })`;
const ROWS = (name: string) => `[...document.querySelectorAll('#panel-messaging [role="treeitem"]')].filter((el) => el.getAttribute('aria-label').startsWith(${JSON.stringify(name + ',')})).length`;
const FIRST_LISTENER = `document.querySelector('#panel-messaging .messaging-listeners [role="option"]')`;
const MORE = `document.querySelector('#panel-messaging .messaging-subscriber-detail .detail-actions button[title="More actions"]')`;
const ACTION = (shortcut: string) => `document.querySelector('#panel-messaging .messaging-subscriber-detail .detail-actions button[aria-keyshortcuts="${shortcut}"]')`;
const LIVE = `document.querySelector('.sr-only[role="status"]')?.textContent.trim()`;
const MESSAGE = (text: string) => `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === ${JSON.stringify(text)})`;

async function openApp(context: BrowserContext, url: string): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator('service-scope .scope-ping')).toBeVisible();
  return app;
}

// Set the sub-tab only once the app is detected: the tabs mount again when detection arrives, and the new Messaging tab starts on Messages
async function openSubscribers(port: string, app: Page): Promise<Cdp> {
  const panel = await openPanelReady(port, app, ['getMessagingSnapshot']);
  await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'subscribers', true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${ROW('scope:ping')}`), { timeout: 10000 }).toBe(true);
  return panel;
}

const label = (panel: Cdp, name: string) => panel.eval<string>(`${ROW(name)}?.getAttribute('aria-label') ?? ''`);
const pings = (app: Page) => app.locator('service-scope .scope-pings').textContent();

for (const fixture of FIXTURES) {
  test.describe(`Child event aggregators in real DevTools (${fixture.name})`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('Subscribers lists the service-scope event aggregator; its subscriber logs and opens; Messages names it', async () => {
      const app = await openApp(context, fixture.url);
      const logs: ConsoleMessage[] = [];
      app.on('console', (message) => {
        if (message.text().includes('[Aurelia DevTools]')) logs.push(message);
      });
      const panel = await openSubscribers(port, app);
      expect(await panel.eval<boolean>(`!!${ROW('Channels in service-scope')}`)).toBe(true);
      const counterBefore = await label(panel, 'counter:changed');
      // the published count comes from the message log, which starts recording a moment after the tab shows
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getMessageLog?.(0)?.recording), { timeout: 10000 }).toBe(true);

      await app.locator('service-scope .scope-ping').scrollIntoViewIfNeeded();
      await app.locator('service-scope .scope-ping').click();
      await expect.poll(() => pings(app)).toBe('Pings: 1');
      await expect.poll(() => label(panel, 'scope:ping'), { timeout: 10000 }).toBe('scope:ping, 1 subscriber, 1 published');
      expect(await panel.eval<number>(ROWS('scope:ping'))).toBe(1);
      expect(await label(panel, 'counter:changed')).toBe(counterBefore);

      await panel.eval(`(${ROW('scope:ping')}.click(), true)`);
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-messaging .messaging-listeners [role="option"]').length`)).toBe(1);
      await panel.eval(`(${FIRST_LISTENER}.click(), true)`);
      await panel.eval(`(${MORE}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ACTION('Alt+L')}`)).toBe(true);
      await panel.eval(`(${ACTION('Alt+L')}.click(), true)`);
      await expect.poll(() => logs.length, { timeout: 5000 }).toBeGreaterThan(0);
      const args = logs[0].args();
      expect(await args[args.length - 1].evaluate((value) => typeof value)).toBe('function');

      await expect.poll(() => panel.eval<boolean>(`!!${ACTION('Alt+O')} && ${ACTION('Alt+O')}.getAttribute('aria-disabled') !== 'true'`)).toBe(true);
      await panel.eval(`(${ACTION('Alt+O')}.click(), true)`);
      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
      await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION), { timeout: 10000 }).toMatch(/service-scope/);

      await panel.eval(`(${VM}.messagingTab.subTab = 'messages', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${MESSAGE('scope:ping on service-scope')}`), { timeout: 10000 }).toBe(true);
      expect(await panel.eval<string>(`${MESSAGE('scope:ping on service-scope')}.querySelector('.messaging-delivered').textContent.trim()`)).toBe('1');
      devtools.close();
      panel.close();
    });

    test('Publish on the service-scope event aggregator reaches its subscriber and not the root', async () => {
      const app = await openApp(context, fixture.url);
      const panel = await openSubscribers(port, app);
      const counterBefore = await label(panel, 'counter:changed');
      await panel.eval(`(${ROW('scope:ping')}.click(), true)`);
      await panel.eval(`([...document.querySelectorAll('#panel-messaging .messaging-subscriber-detail .detail-actions button')].find((b) => b.textContent.trim() === 'Publish…').click(), true)`);
      await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('#messaging-publish-on option')].map((o) => o.textContent.trim())`)).toEqual(['Root event aggregator', 'service-scope event aggregator']);
      expect(await panel.eval<number>(`document.querySelector('#messaging-publish-on').selectedIndex`)).toBe(0);
      await panel.eval(`(() => { const s = document.querySelector('#messaging-publish-on'); s.selectedIndex = 1; s.dispatchEvent(new Event('change')); return true; })()`);
      await panel.eval(`(document.querySelector('.messaging-publish-send').click(), true)`);
      await expect.poll(() => pings(app)).toBe('Pings: 1');
      await expect.poll(() => panel.eval<string>(LIVE)).toBe('Published on scope:ping (service-scope event aggregator)');
      await expect.poll(() => label(panel, 'scope:ping'), { timeout: 10000 }).toBe('scope:ping, 1 subscriber, 1 published');
      expect(await panel.eval<number>(ROWS('scope:ping'))).toBe(1);
      expect(await label(panel, 'counter:changed')).toBe(counterBefore);
      await panel.eval(`(${VM}.messagingTab.subTab = 'messages', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${MESSAGE('scope:ping on service-scope')}`), { timeout: 10000 }).toBe(true);
      panel.close();
    });
  });
}
