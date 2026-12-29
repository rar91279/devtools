import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Exclude rules in real DevTools: a rule added from Timeline Details keeps new rows out, also after a reload,
// and a rule added from the Messaging message detail keeps new messages of that channel out of the log

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const TIMELINE = `${VM}.timelineTab`;
const ROWS = (title: string) => `${TIMELINE}.items.filter((item) => item.row.title === ${js(title)}).length`;
const CHIPS = (scope: string) => `[...document.querySelectorAll('${scope} [aria-label="Not recorded"] [role=listitem]')].map((c) => c.textContent.replace('×', '').trim())`;
const MESSAGES = (name: string) => `[...document.querySelectorAll('#panel-messages .messaging-log [role=option]')].filter((el) => el.querySelector('.messaging-message-name').textContent === ${js(name)})`;
const BUTTON = (scope: string, text: string) => `[...document.querySelectorAll('${scope} button')].find((b) => b.textContent.trim() === ${js(text)})`;

const hook = (page: Page, read: string) => page.evaluate((expr) => (0, eval)(expr), `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__${read}`);
const increment = (page: Page) => page.locator('counter .increment').first().click();

async function openPanel(page: Page, port: string, url: string): Promise<Cdp> {
  await page.goto(url);
  await expect(page.locator('counter').first()).toBeVisible();
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${TIMELINE}`), { timeout: 15000 }).toBe(true);
  await panel.eval(`localStorage.removeItem('au-devtools.excludeRules'), true`);
  return panel;
}

async function record(panel: Cdp, page: Page): Promise<void> {
  await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn')`)).toBe(true);
  if (!(await hook(page, '?.configureTimeline?.()?.recording'))) await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
  await expect.poll(() => hook(page, '?.configureTimeline?.()?.recording')).toBe(true);
}

test.describe('Exclude rules in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`New rows excluded and rules after a reload on ${name}`, async () => {
      test.setTimeout(60000);
      const page = context.pages()[0] ?? (await context.newPage());
      const panel = await openPanel(page, port, url);
      await record(panel, page);
      await increment(page);
      await expect.poll(() => panel.eval<number>(ROWS('click')), { timeout: 10000 }).toBe(1);
      await panel.eval(`(${TIMELINE}.select(${TIMELINE}.items.find((item) => item.row.title === 'click')), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .timeline-exclude button[aria-haspopup="menu"]')`)).toBe(true);
      await panel.eval(`(document.querySelector('#panel-timeline .timeline-exclude button[aria-haspopup="menu"]').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${BUTTON('#panel-timeline .timeline-exclude', 'Exclude this event')}`)).toBe(true);
      await panel.eval(`(${BUTTON('#panel-timeline .timeline-exclude', 'Exclude this event')}.click(), true)`);
      await expect.poll(() => panel.eval<string[]>(CHIPS('#panel-timeline'))).toEqual(['click']);

      const buses = await panel.eval<number>(ROWS('counter:changed'));
      await expect.poll(async () => {
        await increment(page);
        return panel.eval<number>(ROWS('counter:changed'));
      }, { timeout: 10000 }).toBeGreaterThan(buses);
      expect(await panel.eval<number>(ROWS('click'))).toBe(1);

      await page.reload();
      await expect(page.locator('counter').first()).toBeVisible();
      // the panel resumes its recording by itself; a click on Record here would stop it
      await expect.poll(() => hook(page, '?.configureTimeline?.()?.recording'), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${TIMELINE}.clear(), true)`);
      await expect.poll(() => panel.eval<number>(`${ROWS('click')} + ${ROWS('counter:changed')}`)).toBe(0);
      await expect.poll(async () => {
        await increment(page);
        return panel.eval<number>(ROWS('counter:changed'));
      }, { timeout: 10000 }).toBeGreaterThan(0);
      expect(await panel.eval<number>(ROWS('click'))).toBe(0);
      expect(await panel.eval<string[]>(CHIPS('#panel-timeline'))).toEqual(['click']);
      panel.close();
    });

    test(`Exclude from the message detail on ${name}`, async () => {
      test.setTimeout(60000);
      const page = context.pages()[0] ?? (await context.newPage());
      const panel = await openPanel(page, port, url);
      await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'messages', true)`);
      await expect.poll(() => hook(page, '?.getMessageLog?.(0)?.recording')).toBe(true);
      await increment(page);
      await expect.poll(() => panel.eval<number>(`${MESSAGES('counter:changed')}.length`), { timeout: 10000 }).toBe(1);
      await panel.eval(`(${MESSAGES('counter:changed')}[0].click(), true)`);
      const more = `document.querySelector('#panel-messaging .messaging-message-detail .detail-actions button[aria-label="More actions"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${more}`)).toBe(true);
      await panel.eval(`(${more}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${BUTTON('#panel-messaging .messaging-message-detail .detail-actions', 'Exclude this message')}`)).toBe(true);
      await panel.eval(`(${BUTTON('#panel-messaging .messaging-message-detail .detail-actions', 'Exclude this message')}.click(), true)`);
      await expect.poll(() => panel.eval<string[]>(CHIPS('#panel-messages'))).toEqual(['counter:changed']);

      await expect.poll(async () => {
        await increment(page);
        await page.evaluate(() => (window as any).__fixtureEa.publish('e2e:after', 1));
        return panel.eval<number>(`${MESSAGES('e2e:after')}.length`);
      }, { timeout: 10000 }).toBeGreaterThan(0);
      expect(await panel.eval<number>(`${MESSAGES('counter:changed')}.length`)).toBe(1);
      panel.close();
    });
  }
});
