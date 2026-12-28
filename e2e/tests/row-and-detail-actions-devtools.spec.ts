import { test, expect, type BrowserContext, type ConsoleMessage } from '@playwright/test';
import { launchWithDevTools, openPanelReady, realKey } from '../helpers/devtools-cdp';

// Icons on a row show on hover and on focus without moving its text; the actions of a message stand in one menu, and Alt+L logs it while the menu is closed;
// the menu of a detail with a long title opens inside its pane

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const MESSAGE = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed')`;
const ROW = `document.querySelector('#panel-messaging .messaging-delivered-row')`;
const SOURCES = `${ROW}.querySelector('.nav-sources')`;
const EVENT = `[...document.querySelectorAll('#panel-timeline .timeline-list [role="option"]')].find((el) => el.querySelector('.timeline-title')?.textContent.startsWith('click'))`;
const ACTIONS = `[...document.querySelectorAll('#panel-messaging .messaging-message-detail .detail-actions button')].map((b) => b.textContent.trim() || b.title)`;

test.describe('Row and detail actions in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`a Received by row shows its icons on hover and focus on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      const logs: ConsoleMessage[] = [];
      app.on('console', (message) => message.text().includes('[Aurelia DevTools]') && logs.push(message));
      // In a low window the stacked detail is lower than its own sticky head, which then covers the row under the pointer
      await app.setViewportSize({ width: 1400, height: 1100 });
      // The hook holds payloads weakly, and the browser can free one before the test logs it
      await app.addInitScript(() => {
        const held: object[] = [];
        window.WeakRef = class<T extends object> extends WeakRef<T> {
          constructor(target: T) {
            super(target);
            held.push(target);
          }
        } as typeof WeakRef;
      });
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['getMessageLog']);
      await app.locator('a.nav-about').click();
      await expect(app.locator('p.about-page')).toBeVisible();
      await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'messages', true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog().recording as boolean), { timeout: 10000 }).toBe(true);
      await app.evaluate(() => (document.querySelector('counter .increment') as HTMLElement).click());
      await expect.poll(() => panel.eval<boolean>(`!!${MESSAGE}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${MESSAGE}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ROW}?.querySelector('.nav-sources')`), { timeout: 10000 }).toBe(true);

      expect(await panel.eval<string[]>(ACTIONS)).toEqual(['More actions']);
      await panel.eval(`(document.querySelector('#panel-messaging .messaging-message-detail .detail-actions button[title="More actions"]').click(), true)`);
      await expect.poll(() => panel.eval<string[]>(ACTIONS)).toEqual(['More actions', 'Log to console', 'Copy as JSON', 'Exclude this message']);
      await panel.eval(`(document.querySelector('#panel-messaging .messaging-message-detail .detail-actions button[title="More actions"]').click(), true)`);

      const opacity = () => panel.eval<string>(`getComputedStyle(${SOURCES}).opacity`);
      const places = () => panel.eval<number[]>(`[...${ROW}.children].map((el) => Math.round(el.getBoundingClientRect().left))`);
      const point = (element: string) => panel.eval<{ x: number; y: number }>(`(() => { const e = ${element}; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return { x: r.left + 4, y: r.top + r.height / 2 }; })()`);
      const move = async (element: string) => panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...(await point(element)) });
      await move('document.querySelector("#tab-messaging")');
      await expect.poll(opacity).toBe('0');
      const before = await places();
      // Again on each try: the row can still move after its point was read
      await expect.poll(async () => (await move(ROW), opacity())).toBe('1');
      expect(await places()).toEqual(before);
      await move('document.querySelector("#tab-messaging")');
      await expect.poll(opacity).toBe('0');
      await panel.eval(`(${SOURCES}.focus(), true)`);
      await expect.poll(opacity).toBe('1');
      expect(await panel.eval<number>(`Math.round(${ROW}.getBoundingClientRect().right - ${ROW}.querySelector('.nav-editor').getBoundingClientRect().right)`)).toBeLessThanOrEqual(12);
      // Last, as it opens the console drawer, which makes the panel lower
      await realKey(panel, 'KeyL', 'l', 1, { target: 'document.querySelector("#tab-messaging")', effect: async () => logs.length > 0 });
      await expect.poll(() => logs.length).toBeGreaterThan(0);
      expect(logs[0].text()).toContain('counter:changed payload');
      panel.close();
    });

    test(`the menu of a Timeline event with a long title opens inside the pane on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['configureTimeline']);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const recording = () => app.evaluate(() => !!(window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn')`)).toBe(true);
      if (!(await recording())) await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(recording).toBe(true);
      await app.locator('counter .increment').first().click();
      await expect.poll(() => panel.eval<boolean>(`!!${EVENT}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${EVENT}.click(), true)`);
      const more = `document.querySelector('#panel-timeline .timeline-exclude button[aria-haspopup="menu"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${more}`)).toBe(true);
      await panel.eval(`(document.querySelector('#panel-timeline .detail-name').textContent = 'a long title '.repeat(60), ${more}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .timeline-exclude .more-menu')`)).toBe(true);
      const box = (selector: string) => panel.eval<{ left: number; right: number; top: number; bottom: number }>(`document.querySelector('#panel-timeline ${selector}').getBoundingClientRect().toJSON()`);
      const [pane, name, actions, menu] = [await box('.timeline-detail'), await box('.detail-name'), await box('.detail-actions'), await box('.timeline-exclude .more-menu')];
      expect(actions.top).toBeGreaterThanOrEqual(name.bottom);
      expect(menu.left).toBeGreaterThanOrEqual(pane.left);
      expect(menu.right).toBeLessThanOrEqual(pane.right);
      panel.close();
    });
  }
});
