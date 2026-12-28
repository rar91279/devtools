import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { DRAWER_VISIBLE, SELECTED_PANEL, expectAppSource, frontend, launchWithDevTools, openPanelReady, realKey, type Cdp } from '../helpers/devtools-cdp';

// Real chrome.devtools path: Open in Sources runs inspect() through inspectedWindow.eval, and Ctrl+F
// arrives as a trusted key event inside the extension panel.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const ROUTE = (label: string) => `[...document.querySelectorAll('#panel-router [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${JSON.stringify(label + ',')}))`;

// Waits for detection first: the tabs mount again when it arrives, which drops a focus or a choice made before
async function openRouterTab(port: string, app: Page): Promise<Cdp> {
  const panel = await openPanelReady(port, app, ['getRouterSnapshot']);
  await panel.eval(`(${VM}.activeTab = 'router', true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${ROUTE('users/:id')}`), { timeout: 10000 }).toBe(true);
  return panel;
}

test.describe('Router tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Open in Sources on a route opens user-detail.ts in Sources', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port, app);
    await panel.eval(`(${ROUTE('users/:id')}.click(), true)`);
    const open = `document.querySelector('#panel-router .detail-bar .nav-sources')`;
    await expect.poll(() => panel.eval<string>(`${open}?.getAttribute('aria-label')`)).toBe('Open user-detail in Sources');
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /user-detail.ts /);
    devtools.close();
    expect(await panel.eval<number>(`document.querySelectorAll('#panel-router [role="alert"]').length`)).toBe(0);
    panel.close();
  });

  test('Alt+O with focus on the route tree opens the route component in Sources', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port, app);
    await panel.eval(`(${ROUTE('users/:id')}.click(), ${ROUTE('users/:id')}.focus(), true)`);
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('role')`)).toBe('treeitem');
    await realKey(panel, 'KeyO', 'o', 1, { target: ROUTE('users/:id') });

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    devtools.close();
    panel.close();
  });

  test('Open in Sources on a lifecycle hook row switches DevTools to Sources', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port, app);
    await panel.eval(`(${ROUTE('users/:id')}.click(), true)`);
    const hook = `[...document.querySelectorAll('#panel-router .route-hook .nav-sources')].find((el) => el.getAttribute('aria-label').endsWith('(lifecycle) in Sources'))`;
    await expect.poll(() => panel.eval<boolean>(`!!${hook}`)).toBe(true);
    await panel.eval(`(${hook}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    devtools.close();
    expect(await panel.eval<number>(`document.querySelectorAll('#panel-router [role="alert"]').length`)).toBe(0);
    panel.close();
  });

  test('Open in Sources on the loading hook opens user-detail.ts while the Profiler records', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('p.home-page')).toBeVisible();
    const panel = await openRouterTab(port, app);
    await panel.eval(`(${VM}.activeTab = 'profiler', true)`);
    const record = `document.querySelector('#panel-profiler .record-btn')`;
    await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
    await panel.eval(`(${record}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('true');
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().recording)).toBe(true);

    await panel.eval(`(${VM}.activeTab = 'router', true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${ROUTE('users/:id')}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${ROUTE('users/:id')}.click(), true)`);
    const hook = `[...document.querySelectorAll('#panel-router .route-hook .nav-sources')].find((el) => /^Open loading of (?!.*\\(lifecycle\\))/.test(el.getAttribute('aria-label')))`;
    await expect.poll(() => panel.eval<boolean>(`!!${hook}`)).toBe(true);
    await panel.eval(`(${hook}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /user-detail.ts /);
    devtools.close();
    expect(await panel.eval<number>(`document.querySelectorAll('#panel-router [role="alert"]').length`)).toBe(0);
    panel.close();
  });

  test('Open in Sources on the loading() row of the Profiler waterfall opens user-detail.ts', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('p.home-page')).toBeVisible();
    const panel = await openRouterTab(port, app);
    await panel.eval(`(${VM}.activeTab = 'profiler', true)`);
    const record = `document.querySelector('#panel-profiler .record-btn')`;
    await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
    await panel.eval(`(${record}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('true');
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
    await expect(app.locator('p.user-name')).not.toBeEmpty();
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
    await panel.eval(`(${record}.click(), true)`);

    const row = (name: string) => `[...document.querySelectorAll('#panel-profiler [role="tree"] [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${JSON.stringify(name)}))`;
    await expect.poll(() => panel.eval<number>(`Number(${row('GET /users/1.json')}?.getAttribute('aria-level')) - Number(${row('user-detail loading()')}?.getAttribute('aria-level'))`), { timeout: 10000 }).toBe(1);
    await panel.eval(`(${row('user-detail loading()')}.click(), true)`);
    const open = `document.querySelector('#panel-profiler button[aria-label="Open user-detail.loading() in Sources"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${open}`)).toBe(true);
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /user-detail.ts /);
    devtools.close();
    panel.close();
  });

  test('Alt+Enter on a route fills Navigate like a double-click, without navigating', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port, app);
    const navigate = `document.querySelector('#panel-router input[aria-label="Navigate to path"]')`;
    await panel.eval(`(${ROUTE('about')}.focus(), true)`);
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-keyshortcuts')`)).toBe('Alt+Enter');
    await panel.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 1, code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
    await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 1, code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
    await expect.poll(() => panel.eval<string>(`${navigate}.value`)).toBe('/about');
    expect(await panel.eval<string>(`document.activeElement?.getAttribute('aria-label')`)).toBe('Navigate to path');
    expect(await panel.eval<string>(`${ROUTE('about')}.getAttribute('aria-selected')`)).toBe('true');

    await panel.eval(`(${navigate}.value = '', ${navigate}.dispatchEvent(new Event('input')), true)`);
    await panel.eval(`(${ROUTE('about')}.click(), ${ROUTE('about')}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), true)`);
    await expect.poll(() => panel.eval<string>(`${navigate}.value`)).toBe('/about');
    await expect(app).toHaveURL(/\/users\/1$/);
    panel.close();
  });

  test('moving the tab to another app empties the Navigate field', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port, app);
    const navigate = `document.querySelector('#panel-router input[aria-label="Navigate to path"]')`;
    await panel.eval(`(${ROUTE('about')}.click(), ${navigate}.value = '/users/2', ${navigate}.dispatchEvent(new Event('input')), true)`);
    expect(await panel.eval<string>(`${navigate}.value`)).toBe('/users/2');

    await app.goto('http://localhost:4175/');
    await expect(app.locator('counter').first()).toBeVisible();
    await expect.poll(() => panel.eval<string>(`${navigate}?.value ?? 'no field'`), { timeout: 10000 }).toBe('');
    panel.close();
  });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`Esc in the empty Navigate field goes to the routes and leaves the drawer closed on ${name}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      const panel = await openRouterTab(port, app);
      const devtools = await frontend(port);
      expect(await devtools.eval<boolean>(DRAWER_VISIBLE)).toBe(false);
      await realKey(panel, 'Escape', 'Escape', 0, { target: `document.querySelector('#panel-router input[aria-label="Navigate to path"]')` });
      await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('role') ?? ''`)).toBe('treeitem');
      await panel.eval('new Promise((r) => setTimeout(() => r(true), 300))');
      expect(await devtools.eval<boolean>(DRAWER_VISIBLE)).toBe(false);
      devtools.close();
      panel.close();
    });
  }

  test('Ctrl+F in the Router tab focuses Find route', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port, app);
    const findFocused = () => panel.eval<boolean>(`document.activeElement?.getAttribute('aria-label') === 'Find route'`);
    await realKey(panel, 'KeyF', 'f', 2, { target: `document.querySelector('#tab-router')`, effect: findFocused });
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label')`)).toBe('Find route');
    panel.close();
  });

  test('typing a redirecting URL records a page load in Router History and Timeline', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('p.home-page')).toBeVisible();
    const panel = await openRouterTab(port, app);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .record-btn').getAttribute('aria-pressed')`)).toBe('true');

    await app.goto(`${baseURL}/old-users`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const history = `[...document.querySelectorAll('#panel-history [role="option"]')].map((row) => row.textContent.replace(/\\s+/g, ' ').trim())`;
    await expect.poll(() => panel.eval<string[]>(history), { timeout: 10000 }).toContainEqual(expect.stringMatching(/\/users\/1 Page loaded · redirected from \/old-users$/));
    const titles = `[...document.querySelectorAll('#panel-timeline .timeline-title')].map((el) => el.textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(titles), { timeout: 10000 }).toContain('Page loaded at /old-users → /users/1');
    panel.close();
  });

  for (const { version, url, asked, by } of [
    { version: 2, url: '/?fault=6', asked: '/invoices?fault=6', by: 'canLoad of invoice-list' },
    { version: 1, url: 'http://localhost:4175/?fault=6', asked: '/invoices', by: 'a guard' },
  ]) {
    test(`Aurelia ${version}: Routes says that a guard redirected and leads to its History row`, async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(new URL(url, baseURL).href);
      await expect(app.locator('body')).toContainText('No open orders');
      const panel = await openPanelReady(port, app, ['getRouterSnapshot']);
      await panel.eval(`(${VM}.activeTab = 'router', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ROUTE('invoices')}`), { timeout: 10000 }).toBe(true);
      const line = `document.querySelector('#panel-router .last-navigation')?.textContent ?? ''`;
      expect(await panel.eval<string>(line)).toBe('');
      const sentence = `${asked} redirected to orders by ${by}`;
      await app.locator('a.invoices').click();
      await expect.poll(() => panel.eval<string>(line), { timeout: 10000 }).toBe(sentence);

      await panel.eval(`(document.querySelector('#panel-router .last-navigation button').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`document.activeElement?.matches('.router-history-row[aria-selected="true"]') ?? false`)).toBe(true);
      expect(await panel.eval<string>(`document.querySelector('#panel-router .navigation-outcome').textContent`)).toBe(sentence);
      panel.close();
    });
  }

  test('an in-app navigation to a redirecting route is marked in Timeline and Router History', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('p.home-page')).toBeVisible();
    const panel = await openRouterTab(port, app);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .record-btn').getAttribute('aria-pressed')`)).toBe('true');

    await app.locator('a.nav-about').click();
    await expect(app.locator('.about-page')).toBeVisible();
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/old-users'));
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const titles = `[...document.querySelectorAll('#panel-timeline .timeline-title')].map((el) => el.textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(titles), { timeout: 10000 }).toContain('Navigated to /users/1 (redirected from /old-users)');
    expect((await panel.eval<string[]>(titles)).filter((t) => t.startsWith('Navigated to'))).toEqual(['Navigated to /users/1 (redirected from /old-users)', 'Navigated to /about']);
    const history = `[...document.querySelectorAll('#panel-history [role="option"]')].map((row) => row.textContent.replace(/\\s+/g, ' ').trim())`;
    await expect.poll(() => panel.eval<string[]>(history), { timeout: 10000 }).toContainEqual(expect.stringMatching(/users\/1 [\d,]+ ms · redirected from \/old-users · by link or code$/));
    panel.close();
  });
});
