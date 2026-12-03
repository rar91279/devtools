import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, frontend, launchWithDevTools, realKey, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Real chrome.devtools path: Open in Sources runs inspect() through inspectedWindow.eval, and Ctrl+F
// arrives as a trusted key event inside the extension panel.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const ROUTE = (label: string) => `[...document.querySelectorAll('#panel-router [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${JSON.stringify(label + ',')}))`;

async function openRouterTab(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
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

  test('Open in Sources on a route switches DevTools to Sources', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port);
    await panel.eval(`(${ROUTE('users/:id')}.click(), true)`);
    const open = `document.querySelector('#panel-router .router-detail-toolbar .open-source')`;
    await expect.poll(() => panel.eval<string>(`${open}?.getAttribute('aria-label')`)).toBe('Open user-detail in Sources');
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    devtools.close();
    expect(await panel.eval<number>(`document.querySelectorAll('#panel-router [role="alert"]').length`)).toBe(0);
    panel.close();
  });

  test('Alt+O with focus on the route tree opens the route component in Sources', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port);
    await panel.eval(`(${ROUTE('users/:id')}.click(), ${ROUTE('users/:id')}.focus(), true)`);
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('role')`)).toBe('treeitem');
    await realKey(panel, 'KeyO', 'o', 1);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    devtools.close();
    panel.close();
  });

  test('Open in Sources on a lifecycle hook row switches DevTools to Sources', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port);
    await panel.eval(`(${ROUTE('users/:id')}.click(), true)`);
    const hook = `[...document.querySelectorAll('#panel-router .route-hook .route-open')].find((el) => el.getAttribute('aria-label').endsWith('(lifecycle) in Sources'))`;
    await expect.poll(() => panel.eval<boolean>(`!!${hook}`)).toBe(true);
    await panel.eval(`(${hook}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    devtools.close();
    expect(await panel.eval<number>(`document.querySelectorAll('#panel-router [role="alert"]').length`)).toBe(0);
    panel.close();
  });

  test('Ctrl+F in the Router tab focuses Find route', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await openRouterTab(port);
    await panel.eval(`(document.querySelector('#tab-router').focus(), true)`);
    await realKey(panel, 'KeyF', 'f', 2);
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label')`)).toBe('Find route');
    panel.close();
  });
});
