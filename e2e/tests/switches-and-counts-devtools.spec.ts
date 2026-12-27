import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady, PANEL_VM, type Cdp } from '../helpers/devtools-cdp';

// A chip that is on has the colours of a pressed button, also under the mouse; counts stand in brackets behind a title or have their word

const LAYERS = `[...document.querySelectorAll('#panel-timeline .timeline-layers .layer-chip')]`;
const FRAMEWORK = `document.querySelector('#panel-services .layer-chip')`;
const MESSAGE = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((row) => row.querySelector('.messaging-message-name').textContent === 'counter:changed')`;
const RECEIVED = `document.querySelector('#panel-messaging .section[aria-label="Received by"] .section-count')`;
const SUBSCRIBERS = `[...document.querySelectorAll('#panel-messaging [role="treeitem"]')].find((row) => row.getAttribute('aria-label').startsWith('counter:changed,'))?.querySelector('.messaging-count')?.textContent.trim() ?? ''`;
const background = (element: string) => `getComputedStyle(${element}).backgroundColor`;
const token = (panel: Cdp, name: string) => panel.eval<string>(`(() => {
  const probe = document.body.appendChild(document.createElement('span'));
  probe.style.background = 'var(${name})';
  const colour = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return colour;
})()`);

test.describe('Switches and counts in real DevTools', () => {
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
    test(`chips look like pressed buttons and Messaging counts with words on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      const panel = await openPanelReady(port, app, ['getMessageLog']);
      const show = async (tab: string) => {
        await panel.eval(`(${PANEL_VM}.activeTab = '${tab}', true)`);
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-${tab}:not([hidden])')`)).toBe(true);
      };
      const [on, hover] = [await token(panel, '--bg-selected'), await token(panel, '--bg-hover')];
      expect(on).not.toBe(hover);

      await show('timeline');
      await expect.poll(() => panel.eval<number>(`${LAYERS}.length`)).toBeGreaterThan(3);
      expect(await panel.eval<string[]>(`[...new Set(${LAYERS}.filter((chip) => chip.getAttribute('aria-pressed') === 'true').map((chip) => ${background('chip')}))]`)).toEqual([on]);

      await show('services');
      await expect.poll(() => panel.eval<boolean>(`!!${FRAMEWORK}`)).toBe(true);
      await panel.eval(`(${FRAMEWORK}.getAttribute('aria-pressed') === 'true' && ${FRAMEWORK}.click(), true)`);
      await expect.poll(() => panel.eval<string | null>(`${FRAMEWORK}.getAttribute('aria-pressed')`)).toBe('false');
      const { x, y } = await panel.eval<{ x: number; y: number }>(`(() => { const box = ${FRAMEWORK}.getBoundingClientRect(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; })()`);
      await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
      await expect.poll(() => panel.eval<string>(background(FRAMEWORK))).toBe(hover);
      await panel.eval(`(${FRAMEWORK}.click(), true)`);
      await expect.poll(() => panel.eval<string>(background(FRAMEWORK))).toBe(on);
      await panel.eval(`(${FRAMEWORK}.click(), true)`);

      await app.locator('a.nav-about').click();
      await expect(app.locator('.about-page, message-log').first()).toBeVisible();
      await show('messaging');
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog(0).recording as boolean), { timeout: 10000 }).toBe(true);
      await app.locator('counter button.increment').first().click();
      await expect.poll(() => panel.eval<boolean>(`!!${MESSAGE}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${MESSAGE}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${RECEIVED}?.textContent.trim() ?? ''`)).toMatch(/^[1-9]\d*$/);
      expect(await panel.eval<string>(`getComputedStyle(${RECEIVED}, '::before').content`)).toContain('(');
      const received = await panel.eval<string>(`${RECEIVED}.textContent.trim()`);
      await panel.eval(`(${PANEL_VM}.messagingTab.subTab = 'subscribers', true)`);
      await expect.poll(() => panel.eval<string>(SUBSCRIBERS), { timeout: 10000 }).toBe(received === '1' ? '1 subscriber' : `${received} subscribers`);
      panel.close();
    });
  }
});
