import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

// Services State in real DevTools: the 2 s poll and the read after a write keep the rows, so an open field or menu stays (round 51 item 5)

const js = JSON.stringify;
const S = '#panel-services section[aria-label="State"]';
const row = (name: string) => `[...document.querySelectorAll(${js(`${S} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const FOCUSED = `(document.activeElement?.getAttribute('aria-label') ?? '')`;
const STATUS = `document.querySelector('panel-app [role=status]').textContent.trim()`;

async function pressKey(cdp: Cdp, key: 'Enter' | 'Escape') {
  const base = { code: key, key, windowsVirtualKeyCode: key === 'Enter' ? 13 : 27 };
  await cdp.send('Input.dispatchKeyEvent', { type: key === 'Enter' ? 'keyDown' : 'rawKeyDown', ...base, ...(key === 'Enter' ? { text: '\r' } : {}) });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

// The Aurelia 2 fixture build minifies class names and publishes the real ones
const authName = (app: Page) => app.evaluate(() => ((window as any).__fixtureServiceNames?.AuthService ?? 'AuthService') as string);

const serviceState = async (app: Page) =>
  app.evaluate((name) => Object.fromEntries((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getServiceState('root:0', name).map((p: { name: string; value: unknown }) => [p.name, p.value])), await authName(app));

async function openAuthState(context: BrowserContext, port: string, url: string): Promise<{ app: Page; panel: Cdp }> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await app.locator('.login-btn').click();
  const panel = await openPanelReady(port, app, ['setServiceProperty', 'getServiceState']);
  const name = await authName(app);
  await app.evaluate((service) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setServiceProperty('root:0', service, 'user', 'Ana'), name);
  await panel.eval(`(document.getElementById('tab-services').click(), true)`);
  const option = `document.querySelector('#panel-services [role=option][aria-label^="${name},"]')`;
  await expect.poll(() => panel.eval<boolean>(`!!${option}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${option}.click(), true)`);
  await expect.poll(() => panel.eval<string>(`${row('user')}?.querySelector('.property-value')?.textContent.trim() ?? ''`), { timeout: 10000 }).toBe('"Ana"');
  return { app, panel };
}

for (const [label, url] of [['Aurelia 1', 'http://localhost:4175/'], ['Aurelia 2', 'http://localhost:4192/']]) {
  test.describe(`Services State edits in real DevTools, ${label}`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('edit a value, press Enter and at once edit the next one', async () => {
      const { app, panel } = await openAuthState(context, port, url);
      await panel.eval(`(${row('loggedIn')}.querySelector('.property-value').click(), true)`);
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('Edit loggedIn');
      await panel.eval(`(document.activeElement.value = 'false', true)`);
      await pressKey(panel, 'Enter');
      await panel.eval(`(${row('user')}.querySelector('.property-value').click(), true)`);
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('Edit user');
      // a check that the first edit's late answer does not take the focus back: give it time to arrive
      await app.waitForTimeout(800);
      expect(await panel.eval<string>(FOCUSED)).toBe('Edit user');
      await panel.send('Input.insertText', { text: 'Bo' });
      await pressKey(panel, 'Enter');
      await expect.poll(() => serviceState(app)).toMatchObject({ loggedIn: false, user: 'Bo' });
      panel.close();
    });

    test('logs the created service with Alt+L and from the menu, and keeps the container tree as high as its rows', async () => {
      const { app, panel } = await openAuthState(context, port, url);
      const logs: string[] = [];
      app.on('console', (message) => logs.push(message.text()));
      const logged = () => logs.filter((text) => text.includes('Services › ')).length;
      await panel.eval(`(document.activeElement?.blur(), window.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', code: 'KeyL', altKey: true, bubbles: true, cancelable: true })), true)`);
      await expect.poll(logged).toBe(1);
      await expect.poll(() => panel.eval<string>(STATUS)).toMatch(/^Logged .+ to console$/);
      await panel.eval(`(document.querySelector('#panel-services .services-detail .more-actions > button').click(), true)`);
      const item = `document.querySelector('#panel-services .services-detail .more-menu [role=menuitem]')`;
      await expect.poll(() => panel.eval<string>(`${item}?.textContent.trim() ?? ''`)).toBe('Log to console');
      await panel.eval(`(${item}.click(), true)`);
      await expect.poll(logged).toBe(2);

      const heights = await panel.eval<{ start: number; rows: number; pane: number }>(`(() => {
        const start = document.querySelector('#panel-services .services-tree').parentElement;
        const px = (el) => el.getBoundingClientRect().height;
        return { start: px(start), rows: px(start.querySelector('.tree-body')), pane: px(start.parentElement) };
      })()`);
      expect(Math.abs(heights.start - Math.max(Math.min(heights.rows, heights.pane * 0.35), Math.min(heights.rows, 60)))).toBeLessThanOrEqual(1);
      panel.close();
    });

    test('a filter that matches nothing says so and Clear filter lists the services again with focus in the filter', async () => {
      const { panel } = await openAuthState(context, port, url);
      const OPTIONS = `document.querySelectorAll('#panel-services [role=option]').length`;
      const before = await panel.eval<number>(OPTIONS);
      const filter = `document.querySelector('#panel-services input[aria-label="Filter services"]')`;
      const line = `[...document.querySelectorAll('#panel-services .empty')].find((e) => e.textContent.includes('No services match'))`;
      await panel.eval(`(${filter}.value = 'zzz', ${filter}.dispatchEvent(new Event('input')), true)`);
      await expect.poll(() => panel.eval<string>(`${line}?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`)).toBe('No services match "zzz". Clear filter');
      await panel.eval(`([...${line}.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Clear filter').click(), true)`);
      await expect.poll(() => panel.eval<number>(OPTIONS)).toBe(before);
      expect(await panel.eval<[string, boolean]>(`[${filter}.value, document.activeElement === ${filter}]`)).toEqual(['', true]);
      panel.close();
    });

    test('Counts follow the text filter in Chrome: zzz leaves only the selected container, with 0 services, and the message sits under the header', async () => {
      const { panel } = await openAuthState(context, port, url);
      const COUNTS = `[...document.querySelectorAll('#panel-services [role=treeitem]')].map((el) => el.getAttribute('aria-label').replace(/^.*, /, ''))`;
      expect((await panel.eval<string[]>(COUNTS)).length).toBeGreaterThan(2);
      const filter = `document.querySelector('#panel-services input[aria-label="Filter services"]')`;
      await panel.eval(`(${filter}.value = 'zzz', ${filter}.dispatchEvent(new Event('input')), true)`);
      await expect.poll(async () => [...new Set(await panel.eval<string[]>(COUNTS))]).toEqual(['0 services']);
      expect(await panel.eval<number>(`document.querySelectorAll('#panel-services [role=treeitem][aria-selected="true"]').length`)).toBe(1);
      const next = `document.querySelector('#panel-services .services-list-pane > .empty:first-child, #panel-services .services-list-pane > .services-notice:first-child + .empty')`;
      expect(await panel.eval<string>(`${next}.textContent.replace(/\\s+/g, ' ').trim()`)).toBe('No services match "zzz". Clear filter');
      panel.close();
    });

    test('an open field and an open More actions menu stay over a poll', async () => {
      const { panel } = await openAuthState(context, port, url);
      await panel.eval(`(${row('user')}.querySelector('.property-value').click(), true)`);
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('Edit user');
      await new Promise((resolve) => setTimeout(resolve, 2500));
      expect(await panel.eval<string>(FOCUSED)).toBe('Edit user');
      await pressKey(panel, 'Escape');
      await panel.eval(`(${row('user')}.querySelector('button[aria-label="More actions for user"]').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(`${S} [role=menu]`)})`)).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 2500));
      const logItem = `[...document.querySelectorAll(${js(`${S} [role=menu] [role=menuitem]`)})].find((i) => i.textContent.trim() === 'Log to console')`;
      expect(await panel.eval<boolean>(`!!${logItem}`)).toBe(true);
      await panel.eval(`(${logItem}.click(), true)`);
      await expect.poll(() => panel.eval<string>(STATUS)).toBe('Logged user to console');
      panel.close();
    });
  });
}
