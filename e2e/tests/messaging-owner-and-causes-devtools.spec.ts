import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { SELECTED_PANEL, SOURCES_SELECTION, frontend, launchWithDevTools, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

// Round 68 messaging-owner-and-causes: a Received by row names the component that subscribed and opens the
// subscribe line; a Profiler activity started by a recorded click says what caused it

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const ROW = `document.querySelector('#panel-messaging .messaging-delivered-row')`;
const MESSAGE = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed')`;

const FIXTURES = [
  { label: 'Aurelia 2', url: 'http://localhost:4192/', owner: 'about-page', file: /about-page\.ts/ },
  { label: 'Aurelia 1', url: 'http://localhost:4175/', owner: 'message-log', file: /message-log\.js/ },
] as const;

async function openApp(context: BrowserContext, url: string): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator('counter').first()).toBeVisible();
  return app;
}

const clickIncrement = (app: Page) => app.evaluate(() => (document.querySelector('counter .increment') as HTMLElement).click());
const messageLogRecording = (app: Page) => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog().recording as boolean);

test.describe('Messaging owner and causes in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { label, url, owner, file } of FIXTURES) {
    test(`Received by owner in Chrome on ${label}: the row selects ${owner} and opens the subscribe line`, async () => {
      const app = await openApp(context, url);
      const panel: Cdp = await openPanelReady(port, app, ['getMessageLog']);
      // subscribed in attached after the hook is on the page, so the lifecycle owner is known
      await app.locator('a.nav-about').click();
      await expect(app.locator('p.about-page')).toBeVisible();
      await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'messages', true)`);
      await expect.poll(() => messageLogRecording(app), { timeout: 10000 }).toBe(true);
      await clickIncrement(app);
      await expect.poll(() => panel.eval<boolean>(`!!${MESSAGE}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${MESSAGE}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${ROW}?.textContent ?? ''`), { timeout: 10000 }).toContain('onCounterChanged');

      const link = `${ROW}.querySelector('button.link-btn')`;
      expect(await panel.eval<string>(`${link}.textContent.trim()`)).toBe(owner);
      expect(await panel.eval<string>(`${link}.title`)).toBe(`Select ${owner} in Components. Subscribed while ${owner}'s lifecycle ran.`);
      await panel.eval(`(${link}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#tab-components').getAttribute('aria-selected')`)).toBe('true');
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components [role="treeitem"][aria-selected="true"]')?.getAttribute('aria-label') ?? ''`), { timeout: 10000 }).toMatch(new RegExp(`^${owner}`));

      await panel.eval(`(${VM}.activeTab = 'messaging', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ROW}?.querySelector('button.nav-sources')`)).toBe(true);
      await expect.poll(() => panel.eval<string>(`${ROW}.querySelector('button.nav-sources').title`)).toMatch(/^Open onCounterChanged in Sources \(.+:\d+\)$/);
      expect(await panel.eval<string[]>(`[...${ROW}.querySelectorAll('.open-actions button')].map((b) => b.getAttribute('aria-label'))`)).toEqual(['Open onCounterChanged in Sources', 'Open onCounterChanged in editor']);
      await panel.eval(`(${ROW}.querySelector('button.nav-sources').click(), true)`);
      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
      await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION), { timeout: 10000 }).toMatch(file);
      devtools.close();
      panel.close();
    });

    test(`Messaging starts with a wide list on ${label}: at 1280 px the whole preview of counter:changed is in view`, async () => {
      const app = await openApp(context, url);
      const panel: Cdp = await openPanelReady(port, app, ['getMessageLog']);
      await panel.eval(`(document.querySelector('panel-app').style.width = '1280px', ${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'messages', true)`);
      await expect.poll(() => messageLogRecording(app), { timeout: 10000 }).toBe(true);
      await clickIncrement(app);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-messaging .split-separator').getAttribute('aria-valuenow')`)).toBe('60');
      await expect.poll(() => panel.eval<{ text: string; cut: boolean } | null>(`(() => {
        const preview = ${MESSAGE}?.querySelector('.messaging-preview');
        return preview ? { text: preview.textContent.trim(), cut: preview.scrollWidth > preview.clientWidth } : null;
      })()`), { timeout: 10000 }).toEqual({ text: expect.stringMatching(/label: .+value: /), cut: false });
      panel.close();
    });

    test(`Activity cause in Chrome on ${label}: the increment click's activity says Caused by click and links to its Timeline row`, async () => {
      const app = await openApp(context, url);
      const panel: Cdp = await openPanelReady(port, app, ['configureTimeline', 'getProfilingStatus']);
      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
      await panel.eval(`(${VM}.activeTab = 'profiler', document.querySelector('#panel-profiler .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().recording)).toBe(true);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler .record-btn').getAttribute('aria-pressed')`)).toBe('true');
      await clickIncrement(app);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
      await panel.eval(`(document.querySelector('#panel-profiler .record-btn').click(), true)`);
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-profiler [aria-label="Activities"] [role="option"]').length`), { timeout: 10000 }).toBeGreaterThan(0);
      await panel.eval(`(document.querySelector('#panel-profiler [aria-label="Activities"] [role="option"]:not(#profiler-activity-all)').click(), true)`);
      const cause = `document.querySelector('#panel-profiler .profiler-cause')`;
      await expect.poll(() => panel.eval<string>(`${cause}?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`), { timeout: 10000 }).toMatch(/^Caused by click button\.increment/);
      await expect.poll(() => panel.eval<boolean>(`${VM}.timelineTab.items.some((item) => item.row.title === 'click')`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${cause}.querySelector('button.link-btn').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#tab-timeline').getAttribute('aria-selected')`)).toBe('true');
      await expect.poll(() => panel.eval<string>(`${VM}.timelineTab.selected?.row.title ?? ''`), { timeout: 10000 }).toBe('click');
      panel.close();
    });
  }
});
