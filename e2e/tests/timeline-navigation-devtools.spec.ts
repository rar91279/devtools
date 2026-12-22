import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, realKey, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Navigation rows in real DevTools: each row once, named by path, the Navigated row naming the routed component.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const ROWS = `[...document.querySelectorAll('#panel-timeline [role=option]')].map((o) => [o.querySelector('.timeline-title').textContent.trim(), o.querySelector('.timeline-component').textContent.trim()])`;

test.describe('Timeline navigation rows in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('records one page load row and one row per link click, with the routed component', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/old-users`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel: Cdp = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);

    await app.locator('a.nav-about').click();
    await expect(app.locator('.about-page')).toBeVisible();
    await app.locator('a.nav-user').click();
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    await app.locator('a.nav-home').click();
    await expect(app.locator('p.home-page')).toBeVisible();

    const rows = () => panel.eval<Array<[string, string]>>(ROWS);
    await expect.poll(async () => (await rows()).filter(([title]) => title.startsWith('Navigated to')).length, { timeout: 10000 }).toBe(3);
    const all = await rows();
    expect(all.filter(([title]) => title.startsWith('Page loaded at'))).toEqual([['Page loaded at /old-users → /users/1', '']]);
    expect(all.filter(([title]) => title.startsWith('Navigating to'))).toEqual([]);
    expect(all.filter(([title]) => title.startsWith('Navigated to'))).toEqual([['Navigated to /', 'home-page'], ['Navigated to /users/1', 'user-detail'], ['Navigated to /about', 'about-page']]);
    expect(await panel.eval<string>(`[...document.querySelectorAll('#panel-timeline [role=toolbar][aria-label="Layers"] button')].find((b) => b.textContent.includes('Navigation')).textContent.replace(/\\s+/g, ' ').trim()`)).toMatch(/Navigation 4$/);

    const index = all.findIndex(([title]) => title === 'Navigated to /');
    await panel.eval(`(document.querySelectorAll('#panel-timeline [role=option]')[${index}].click(), true)`);
    await panel.eval(`(document.querySelector('#panel-timeline .timeline-detail .timeline-component-link').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
    panel.close();
  });

  test('the routed component link selects the new component right after the navigation', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel: Cdp = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);

    await app.locator('a.nav-user').click();
    const row = `[...document.querySelectorAll('#panel-timeline [role=option]')].find((o) => o.querySelector('.timeline-title').textContent.trim() === 'Navigated to /users/1')`;
    await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${row}.click(), true)`);
    const link = `document.querySelector('#panel-timeline .timeline-detail .timeline-component-link')`;
    await expect.poll(() => panel.eval<boolean>(`!!${link}`)).toBe(true);
    await panel.eval(`(${link}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components [role=treeitem][aria-selected="true"] .node-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-detail');
    panel.close();
  });

  test('Ctrl+F focuses Filter events and Ctrl+E records, before the DevTools keyboard forwarder', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('p.home-page')).toBeVisible();
    const panel: Cdp = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
    const record = `document.querySelector('#panel-timeline .record-btn')`;
    const filterFocused = () => panel.eval<boolean>(`document.activeElement?.getAttribute('aria-label') === 'Filter events'`);
    await realKey(panel, 'KeyF', 'f', 2, { target: record, effect: filterFocused });
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label')`)).toBe('Filter events');
    await realKey(panel, 'KeyE', 'e', 2, { target: record });
    await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('true');
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    panel.close();
  });
});
