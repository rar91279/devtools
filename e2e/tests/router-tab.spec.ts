import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';

const routerTab = (panel: Page) => panel.locator('#panel-router');
const tree = (panel: Page) => routerTab(panel).getByRole('tree', { name: 'Routes' });
const route = (panel: Page, path: string) => tree(panel).locator(`[role="treeitem"][aria-label^="${path},"], [role="treeitem"][aria-label="${path}"]`);
const header = (panel: Page) => routerTab(panel).locator('.router-header');
const historyRows = (panel: Page) => routerTab(panel).getByRole('listitem');

test.describe('Router tab', () => {
  test('1: shows the route tree with the active route and the header', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await expect(route(panel, 'users/:id')).toHaveAttribute('aria-current', 'location');
    await expect(route(panel, 'about')).toHaveCount(1);
    await expect(route(panel, 'about')).not.toHaveAttribute('aria-current', /.*/);
    await expect(route(panel, 'users/:id')).toContainText('user-detail');
    await expect(header(panel)).toContainText('/users/1');
    await expect(routerTab(panel).locator('[role="treeitem"][aria-current]')).toHaveCount(1);
    await app.close();
    await panel.close();
  });

  test('2: page navigation updates the tree, history and the Timeline navigation layer', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await expect(route(panel, 'users/:id')).toHaveAttribute('aria-current', 'location');

    await clickInPage(app, 'a.nav-about');
    await expect(route(panel, 'about')).toHaveAttribute('aria-current', 'location', { timeout: 1000 });
    await expect(header(panel)).toContainText('/about');

    await routerTab(panel).getByRole('tab', { name: /^History/ }).click();
    await expect(historyRows(panel).filter({ hasText: 'start' }).filter({ hasText: 'about' })).toHaveCount(1);
    await expect(historyRows(panel).filter({ hasText: /\bend\b/ }).filter({ hasText: 'about' })).toContainText(/\d+ ms/);

    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/users/fail'));
    const error = historyRows(panel).filter({ hasText: 'error' });
    await expect(error).toHaveCount(1);
    await expect(error).toContainText('User fail could not be loaded');

    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/nope'));
    await expect(historyRows(panel).filter({ hasText: 'cancel' }).filter({ hasText: 'nope' })).toHaveCount(1);

    await panel.evaluate(() => ((window as any).__vm.activeTab = 'timeline'));
    const timeline = panel.locator('#panel-timeline');
    await timeline.getByRole('button', { name: 'Start recording' }).click();
    await expect(timeline.getByRole('button', { name: 'Stop recording' })).toBeVisible();
    await clickInPage(app, 'a.nav-user');
    await expect(timeline.getByRole('option', { name: /navigation-start/ })).toHaveCount(1);
    await expect(timeline.getByRole('option', { name: /navigation-end/ })).toHaveCount(1);
    await app.close();
    await panel.close();
  });

  test('3: route detail and Select in Components', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/2?tab=posts', tab: 'router' });
    await route(panel, 'users/:id').click();
    const region = (name: string) => routerTab(panel).getByRole('region', { name, exact: true });
    await expect(region('Route')).toContainText('users/2');
    await expect(region('Route')).toContainText('user-detail');
    await expect(region('Route')).toContainText('User');
    await expect(region('Params')).toContainText('id');
    await expect(region('Params')).toContainText('"2"');
    await expect(region('Query params')).toContainText('tab');
    await expect(region('Query params')).toContainText('"posts"');
    await expect(region('Data')).toContainText('section');

    await routerTab(panel).getByRole('button', { name: 'Select in Components' }).click();
    await expect(panel.locator('#tab-components')).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('#panel-components [role="treeitem"][aria-selected="true"]')).toHaveAttribute('aria-label', /^user-detail/);
    await app.close();
    await panel.close();
  });

  test('4: the Navigate input navigates the page', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/', tab: 'router' });
    const input = routerTab(panel).getByRole('textbox', { name: 'Navigate to path' });
    await input.fill('/users/2');
    await input.press('Enter');
    await expect(app).toHaveURL(/\/users\/2$/);
    await expect(route(panel, 'users/:id')).toHaveAttribute('aria-current', 'location');

    await input.fill('/users/fail');
    await input.press('Enter');
    await expect(routerTab(panel).getByRole('alert')).toContainText('Navigation to /users/fail failed');
    await input.press('End');
    await input.type('x');
    await expect(routerTab(panel).locator('.navigate-result')).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('5: no-router and unsupported states', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/?noRouter', tab: 'router' });
    await expect(routerTab(panel)).toContainText('No router registered');
    await expect(routerTab(panel).getByRole('tree')).toHaveCount(0);
    await expect(routerTab(panel).getByRole('alert')).toHaveCount(0);

    await panel.evaluate(async () => {
      const vm = (window as any).__vm;
      vm.debugHost.getRouterSnapshot = async () => ({ status: 'unsupported', current: null, tree: null, isNavigating: false });
      const tab = (document.querySelector('router-tab') as any).$au['au:resource:custom-element'].viewModel;
      await tab.refresh();
    });
    await expect(routerTab(panel)).toContainText('Not supported in this version');
    await expect(panel.locator('#tab-router')).toBeAttached();
    await app.close();
    await panel.close();
  });

  for (const theme of ['light', 'dark']) {
    test(`6: narrow 380px layout has no horizontal scroll (${theme})`, async ({ context, extensionId }) => {
      const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', width: 380, tab: 'router' });
      await panel.evaluate((t) => document.documentElement.classList.add(t), theme);
      await expect(route(panel, 'users/:id')).toHaveAttribute('aria-current', 'location');
      const sizes = await routerTab(panel).locator('.router-tab').evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
      expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
      await expect(route(panel, 'users/:id').locator('.node-kind')).toHaveCount(1);
      await expect(route(panel, 'users/:id').locator('.node-kind')).toBeHidden();
      await expect(routerTab(panel).getByRole('button', { name: 'Select in Components' })).toBeVisible();
      await app.close();
      await panel.close();
    });
  }

  test('7: keyboard navigation keeps one tab stop in the route tree', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await expect(route(panel, 'users/:id')).toHaveAttribute('aria-current', 'location');
    const labels = await tree(panel).getByRole('treeitem').evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')));
    const focused = () => panel.evaluate(() => document.activeElement?.getAttribute('aria-label'));
    const tabStops = tree(panel).locator('[role="treeitem"][tabindex="0"]');
    await tabStops.focus();
    const before = await focused();
    await panel.keyboard.press('ArrowDown');
    await expect.poll(focused).not.toBe(before);
    await expect(tabStops).toHaveCount(1);
    await panel.keyboard.press('End');
    await expect.poll(focused).toBe(labels[labels.length - 1]);
    await expect(tabStops).toHaveCount(1);
    await panel.keyboard.press('Home');
    await expect.poll(focused).toBe(labels[0]);
    await expect(tabStops).toHaveCount(1);
    await app.close();
    await panel.close();
  });

  test('8: inactive route, read-only detail, stale selection and Select current route', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await route(panel, 'about').click();
    const select = routerTab(panel).getByRole('button', { name: 'Select in Components' });
    await expect(select).toHaveAttribute('aria-disabled', 'true');
    await expect(select).toHaveAttribute('title', 'Route is not active');

    await route(panel, 'users/:id').click();
    const detail = routerTab(panel).locator('.router-detail');
    const region = (name: string) => detail.getByRole('region', { name, exact: true });
    await expect(region('Params')).toContainText('"1"');
    await expect(detail.locator('input, textarea, select, [contenteditable="true"]')).toHaveCount(0);

    await clickInPage(app, 'a.nav-about');
    await expect(route(panel, 'about')).toHaveAttribute('aria-current', 'location');
    await expect(detail).toContainText('Route is no longer active');
    await expect(region('Params')).toContainText('"1"');
    await routerTab(panel).getByRole('button', { name: 'Select current route' }).click();
    await expect(route(panel, 'about')).toHaveAttribute('aria-selected', 'true');
    await expect(detail).not.toContainText('Route is no longer active');
    await expect(region('Route')).toContainText('about');
    await app.close();
    await panel.close();
  });

  test('9: an empty input disables Go and a cancelled navigation shows a muted line', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/', tab: 'router' });
    const input = routerTab(panel).getByRole('textbox', { name: 'Navigate to path' });
    const go = routerTab(panel).getByRole('button', { name: 'Go', exact: true });
    const line = routerTab(panel).locator('.navigate-result');
    await expect(go).toBeDisabled();
    await input.fill('   ');
    await expect(go).toBeDisabled();
    await input.press('Enter');
    await expect(line).toHaveCount(0);
    await expect(app).toHaveURL(/:4173\/$/);

    await input.fill('/nope');
    await go.click();
    await expect(line).toHaveText('Navigation to /nope was cancelled');
    await expect(line).not.toHaveAttribute('role', 'alert');
    await app.close();
    await panel.close();
  });

  test('10: empty history text and the navigating indicator', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/', tab: 'router' });
    await expect(tree(panel)).toBeVisible();
    await routerTab(panel).getByRole('tab', { name: /^History/ }).click();
    await expect(routerTab(panel)).toContainText('No navigations yet. Navigate in the page or use the Navigate field.');

    await panel.evaluate(async () => {
      const host = (window as any).__vm.debugHost;
      const real = host.getRouterSnapshot;
      host.getRouterSnapshot = async () => ({ ...(await real()), isNavigating: true });
      const tab = (document.querySelector('router-tab') as any).$au['au:resource:custom-element'].viewModel;
      await tab.refresh();
    });
    await expect(header(panel)).toContainText('navigating');
    await expect(header(panel).locator('.navigating-dot')).toHaveAttribute('aria-hidden', 'true');
    await app.close();
    await panel.close();
  });
});
