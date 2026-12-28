import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';
import { misplaced, sectionIndents } from '../helpers/indent';

const routerTab = (panel: Page) => panel.locator('#panel-router');
const tree = (panel: Page) => routerTab(panel).getByRole('tree', { name: 'Routes' });
const route = (panel: Page, path: string) => tree(panel).locator(`[role="treeitem"][aria-label^="${path},"], [role="treeitem"][aria-label="${path}"]`);
const header = (panel: Page) => routerTab(panel).locator('.navigate-bar');
const historyRows = (panel: Page) => routerTab(panel).getByRole('listbox', { name: 'Navigation history' }).getByRole('option');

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
    await expect(historyRows(panel).filter({ hasText: 'about' })).toHaveCount(1);
    await expect(historyRows(panel).filter({ hasText: 'about' })).toContainText(/[\d,]+ ms · by link or code/);
    await expect(routerTab(panel).locator('.router-history-columns')).not.toContainText(/Kind|Id/);
    await expect(routerTab(panel).locator('.router-header')).toHaveCount(0);
    await historyRows(panel).filter({ hasText: 'Page loaded' }).click();
    await expect(routerTab(panel).locator('.detail-bar .detail-name')).toHaveText('users/:id');

    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/users/fail'));
    const error = historyRows(panel).filter({ hasText: 'failed:' });
    await expect(error).toHaveCount(1);
    await expect(error).toContainText('failed: User fail could not be loaded');

    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/nope'));
    await expect(historyRows(panel).filter({ hasText: 'cancelled: no route matches' }).filter({ hasText: 'nope' })).toHaveCount(1);
    await expect(historyRows(panel).filter({ hasText: 'users/fail' }).filter({ hasText: 'no route matches' })).toHaveCount(0);

    await panel.evaluate(() => ((window as any).__vm.activeTab = 'timeline'));
    const timeline = panel.locator('#panel-timeline');
    await timeline.getByRole('button', { name: 'Record', exact: true }).click();
    await expect(timeline.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();
    await clickInPage(app, 'a.nav-user');
    await expect(timeline.getByRole('option', { name: /Navigated to \/users\/1/ })).toHaveCount(1);
    await expect(timeline.getByRole('option', { name: /Navigating to \/users\/1/ })).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('2b: a failed navigation is one row that explains itself, without the values of the open page', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    const detail = routerTab(panel).locator('.router-detail');
    const line = detail.locator('.navigation-outcome');
    const load = (path: string) => app.evaluate((to) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad(to), path);
    await routerTab(panel).getByRole('tab', { name: /^History/ }).click();
    await expect(historyRows(panel)).toHaveCount(1);
    await load('/users/fail');
    // the failure, and the router's own way back to users/1 above it
    await expect(historyRows(panel)).toHaveCount(3);
    await expect(historyRows(panel).nth(0)).toContainText('users/1');
    await expect(historyRows(panel).nth(1)).toContainText('failed: User fail could not be loaded');

    await historyRows(panel).nth(1).click();
    await expect(line).toHaveText('/users/fail failed: User fail could not be loaded');
    await expect(detail.locator('.detail-name')).toHaveText('users/:id');
    await expect(detail).not.toContainText('users/1');
    await expect(detail.getByRole('region', { name: 'Params' })).toHaveCount(0);
    await expect(detail.getByRole('region', { name: 'Hooks' })).toHaveCount(1);

    await load('/about');
    await expect(historyRows(panel).nth(0)).toContainText('about');
    await expect(historyRows(panel).nth(2)).toBeFocused();
    await expect(historyRows(panel).nth(2)).toHaveAttribute('aria-selected', 'true');

    await historyRows(panel).nth(0).click();
    await expect(line).toHaveCount(0);
    await load('/users/2');
    await expect(historyRows(panel).nth(0)).toContainText('users/2');
    await app.goBack();
    await expect(historyRows(panel).nth(0)).toContainText('by back or forward');
    await load('/users/1');
    await expect(historyRows(panel).nth(0)).toContainText('users/1');
    await historyRows(panel).nth(0).click();
    await expect(detail.getByRole('region', { name: 'Params' })).toContainText('1');
    await app.close();
    await panel.close();
  });

  test('2d: History opens on the redirected navigation, with its reason in full and only failures in red', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/', tab: 'router' });
    const load = (path: string) => app.evaluate((to) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad(to), path);
    const history = routerTab(panel).getByRole('tab', { name: /^History/ });
    const selected = historyRows(panel).and(panel.locator('[aria-selected="true"]'));
    const color = (row: ReturnType<typeof historyRows>, cell: string) => row.locator(cell).evaluate((el) => getComputedStyle(el).color);
    await load('/users/guest');
    await expect(route(panel, 'about')).toHaveAttribute('aria-current', 'location');

    await history.click();
    await expect(selected).toHaveCount(1);
    await expect(selected.locator('.router-path')).toHaveText('/users/guest');
    await expect(routerTab(panel).locator('.navigation-outcome')).toHaveText('/users/guest redirected to about by a guard');
    await expect(historyRows(panel).last().locator('.router-path')).toHaveText('/');
    const cut = (cell: string) => selected.locator(cell).evaluate((el) => el.scrollWidth > el.clientWidth + 1);
    expect([await cut('.router-path'), await cut('.history-extra')]).toEqual([false, false]);
    const left = (row: string) => routerTab(panel).locator(row).first().locator('.history-extra').evaluate((el) => el.getBoundingClientRect().left);
    expect(Math.abs((await left('.router-history-columns')) - (await left('.router-history-row')))).toBeLessThanOrEqual(1);

    await load('/users/fail');
    const failed = historyRows(panel).filter({ hasText: 'failed:' });
    await expect(failed).toHaveCount(1);
    await expect(selected.locator('.router-path')).toHaveText('/users/guest');
    expect(await color(failed, '.history-extra')).toBe(await color(failed, '.router-path'));
    expect(await color(failed, '.history-extra')).not.toBe(await color(selected, '.history-extra'));

    // nobody chose the row, so Routes still follows the open page
    await routerTab(panel).getByRole('tab', { name: 'Routes' }).click();
    await expect(route(panel, 'about')).toHaveAttribute('aria-selected', 'true');
    await load('/users/1');
    await expect(route(panel, 'users/:id')).toHaveAttribute('aria-selected', 'true');
    await app.close();
    await panel.close();
  });

  test('2e: the line of a failed navigation stays on Routes after the router went back to the old route', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await expect(route(panel, 'users/:id')).toHaveAttribute('aria-current', 'location');
    const load = (path: string) => app.evaluate((to) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad(to), path);
    const newest = () => panel.evaluate(() => {
      const { history } = (window as any).__vm.routerTab;
      return [history.length, history[0]?.kind, history[0]?.path];
    });
    const line = routerTab(panel).locator('.last-navigation');
    const [before] = await newest();
    await load('/users/fail');
    await expect.poll(newest).toEqual([before + 2, 'end', '/users/1']);
    await expect(line).toHaveText('/users/fail failed: User fail could not be loaded');
    await load('/nope');
    await expect.poll(newest).toEqual([before + 4, 'end', '/users/1']);
    await expect(line).toHaveText('/nope cancelled: no route matches');
    await load('/about');
    await expect(route(panel, 'about')).toHaveAttribute('aria-current', 'location');
    await expect(line).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('2c: Use in Navigate selects the parameter, so typing replaces it', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/', tab: 'router' });
    await route(panel, 'users/:id').click();
    await routerTab(panel).getByRole('button', { name: 'Use in Navigate' }).click();
    const input = routerTab(panel).getByRole('textbox', { name: 'Navigate to path' });
    await expect(input).toHaveValue('/users/:id');
    await expect(input).toBeFocused();
    await panel.keyboard.type('2');
    await expect(input).toHaveValue('/users/2');
    await panel.keyboard.press('Enter');
    await expect(app).toHaveURL(/\/users\/2$/);
    await app.close();
    await panel.close();
  });

  test('2f: Navigate goes to a route without a parameter at once', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await route(panel, 'users/:id').click();
    await expect(routerTab(panel).getByRole('button', { name: 'Use in Navigate' })).toBeVisible();
    await route(panel, 'about').click();
    await expect(routerTab(panel).getByRole('button', { name: 'Use in Navigate' })).toHaveCount(0);
    const navigate = routerTab(panel).getByRole('button', { name: 'Navigate', exact: true });
    await expect(navigate).toHaveAttribute('title', 'Go to /about in the page');
    await expect(app).toHaveURL(/\/users\/1$/);
    await navigate.click();
    await expect(app).toHaveURL(/\/about$/);
    await expect(route(panel, 'about')).toHaveAttribute('aria-current', 'location');
    await expect(routerTab(panel).getByRole('textbox', { name: 'Navigate to path' })).toHaveValue('/about');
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
    await expect(region('Params')).toContainText('2');
    await expect(region('Params')).not.toContainText('"');
    await expect(region('Query params')).toContainText('tab');
    await expect(region('Query params')).toContainText('posts');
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
    await expect(routerTab(panel).getByRole('alert')).toHaveCount(0);
    await expect(routerTab(panel).locator('.navigate-result')).toHaveText('Matches users/:id · id = failx');
    await app.close();
    await panel.close();
  });

  test('4b: typing a path shows the matching route without navigating', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/about', tab: 'router' });
    const historyLength = await app.evaluate(() => history.length);
    const input = routerTab(panel).getByRole('textbox', { name: 'Navigate to path' });
    await input.fill('/users/2?tab=info');
    const result = routerTab(panel).locator('#router-navigate-result');
    await expect(result).toHaveText('Matches users/:id · id = 2 · query tab = info');
    await expect(route(panel, 'about')).toHaveAttribute('aria-selected', 'true');
    await input.fill('/old-users');
    await expect(result).toHaveText('Redirects to /users/1');
    await input.fill('/foo');
    await expect(result).toHaveText('No route matches /foo');
    await input.fill('');
    await expect(result).toHaveCount(0);
    await expect(app).toHaveURL(/\/about$/);
    expect(await app.evaluate(() => history.length)).toBe(historyLength);
    await app.close();
    await panel.close();
  });

  test('4c: the check names the child route of an open parent and asks to open a closed one', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/reports/q1', tab: 'router' });
    await expect(app.locator('p.report-quarter')).toHaveText('Quarter q1');
    await expect(route(panel, 'reports/:quarter')).toHaveAttribute('aria-current', 'location');
    const input = routerTab(panel).getByRole('textbox', { name: 'Navigate to path' });
    const result = routerTab(panel).locator('#router-navigate-result');
    await input.fill('/reports/q2');
    await expect(result).toHaveText('Matches reports/:quarter · quarter = q2');
    await expect(app).toHaveURL(/\/reports\/q1$/);
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/about'));
    await expect(app.locator('.about-page')).toBeVisible();
    await expect(route(panel, 'about')).toHaveAttribute('aria-current', 'location');
    await input.fill('');
    await input.fill('/reports/q2');
    await expect(result).toHaveText('Matches reports · open reports to check q2');
    await app.close();
    await panel.close();
  });

  test('5: no Router tab without a router', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/?noRouter', tab: 'router' });
    // The bridge sets the detected state directly, so it reads the optional tabs the way detection does
    await panel.evaluate(() => (window as any).__vm.refreshOptionalTabs());
    const tablist = panel.getByRole('tablist', { name: 'Aurelia panel' });
    await expect(tablist.getByRole('tab', { selected: true })).toHaveText('Overview');
    const ids = await panel.evaluate(() => (window as any).__vm.barTabs.map((tab: { id: string }) => tab.id));
    expect(ids).not.toContain('router');
    expect(ids).toContain('store');
    await app.close();
    await panel.close();
  });

  test('5b: unsupported router state', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'router' });
    await panel.evaluate(async () => {
      const vm = (window as any).__vm;
      await vm.refreshOptionalTabs();
      vm.debugHost.getRouterSnapshot = async () => ({ status: 'unsupported', current: null, tree: null, isNavigating: false });
      const tab = (document.querySelector('router-tab') as any).$au['au:resource:custom-element'].viewModel;
      await tab.refresh();
    });
    await expect(routerTab(panel)).toContainText('This router is not supported');
    await expect(routerTab(panel)).toContainText('The Router tab reads @aurelia/router. Components, Timeline and the other tabs work as usual.');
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
    await expect(region('Params')).toContainText('1');
    await expect(detail.locator('input, textarea, select, [contenteditable="true"]')).toHaveCount(0);

    await clickInPage(app, 'a.nav-about');
    await expect(route(panel, 'about')).toHaveAttribute('aria-current', 'location');
    await expect(detail).toContainText('Route is no longer active');
    await expect(region('Params')).toContainText('1');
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
    await expect(app).toHaveURL(/:4192\/$/);

    await input.fill('/nope');
    await go.click();
    await expect(line).toHaveText('Navigation to /nope was cancelled: no route matches');
    await expect(line).not.toHaveAttribute('role', 'alert');

    await routerTab(panel).getByRole('tab', { name: /^History/ }).click();
    for (const [path, words] of [
      ['users/locked', 'cancelled: canLoad or canUnload returned false'],
      ['users/guest', 'redirected to about by a guard'],
    ]) {
      await input.fill(`/${path}`);
      await go.click();
      await expect(line).toHaveText(`Navigation to /${path} was ${words}`);
      await expect(historyRows(panel).filter({ hasText: path }).locator('.history-extra')).toHaveText(words);
    }
    await expect(app).toHaveURL(/\/about$/);
    await app.close();
    await panel.close();
  });

  test('10: empty history text and the navigating indicator', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/', tab: 'router' });
    await expect(tree(panel)).toBeVisible();
    await routerTab(panel).getByRole('tab', { name: /^History/ }).click();
    await expect(routerTab(panel).locator('.router-history-row')).toHaveCount(1);
    await expect(routerTab(panel).locator('.router-history-row')).toContainText('Page loaded');
    await routerTab(panel).getByRole('button', { name: 'Clear history' }).click();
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

  test('11: Find route filters the tree and counts matches', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    const search = routerTab(panel).getByRole('searchbox', { name: 'Find route' });
    await search.fill('user');
    await expect(route(panel, 'users/:id')).toBeVisible();
    await expect(route(panel, 'about')).toBeHidden();
    await expect(routerTab(panel).locator('.tree-search .search-count')).toHaveText(/^\d+ match(es)?$/);
    await route(panel, 'users/:id').click();
    await search.fill('xyz');
    await expect(routerTab(panel)).toContainText('No routes match "xyz".');
    await expect(routerTab(panel).getByRole('button', { name: 'Next match' })).toHaveAttribute('aria-disabled', 'true');
    await expect(routerTab(panel).getByRole('button', { name: 'Previous match' })).toHaveAttribute('aria-disabled', 'true');
    await expect(routerTab(panel).locator('.detail-bar .detail-name')).toHaveText('users/:id');
    await routerTab(panel).getByRole('button', { name: 'Clear search' }).click();
    await expect(search).toHaveValue('');
    await expect(route(panel, 'about')).toBeVisible();

    await search.fill('user');
    await search.press('Escape');
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
    await search.press('Escape');
    await expect(tree(panel).locator('[role="treeitem"][tabindex="0"]')).toBeFocused();
    await app.close();
    await panel.close();
  });

  test('12: Enter cycles the matches and wraps without navigating the page', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    const search = routerTab(panel).getByRole('searchbox', { name: 'Find route' });
    await search.fill('user');
    const count = routerTab(panel).locator('.tree-search .search-count');
    await expect(count).toHaveText(/^\d+ matches$/);
    const total = Number((await count.textContent())!.split(' ')[0]);
    expect(total).toBeGreaterThanOrEqual(2);
    const selected = () => tree(panel).locator('[role="treeitem"][aria-selected="true"]').getAttribute('aria-label');
    const seen: Array<string | null> = [];
    for (let i = 0; i <= total; i++) {
      await search.press('Enter');
      await expect(count).toHaveText(new RegExp(`^${(i % total) + 1} of ${total}$`));
      seen.push(await selected());
    }
    expect(new Set(seen.slice(0, total)).size).toBe(total);
    expect(seen[total]).toBe(seen[0]);
    await expect(search).toBeFocused();
    await expect(app).toHaveURL(/\/users\/1$/);
    await app.close();
    await panel.close();
  });

  test('13: nested routes always show their full path and there is no Show full paths checkbox', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await expect(routerTab(panel).getByRole('checkbox', { name: 'Show full paths' })).toHaveCount(0);
    await expect(route(panel, 'users/:id')).toHaveCount(1);
    // The fixture's routes are one level deep, so a nested child is added to the snapshot to see the joined path
    await panel.evaluate(async () => {
      const host = (window as any).__vm.debugHost;
      const real = host.getRouterSnapshot.bind(host);
      host.getRouterSnapshot = async () => {
        const snap = await real();
        const parent = snap.tree?.children.find((c: any) => c.path === 'users/:id');
        parent?.children.push({ ...parent, id: `${parent.id}/posts`, componentId: undefined, path: 'posts', active: false, children: [] });
        return snap;
      };
      const tab = (document.querySelector('router-tab') as any).$au['au:resource:custom-element'].viewModel;
      await tab.refresh();
    });
    await expect(route(panel, 'users/:id/posts')).toHaveCount(1);
    await expect(routerTab(panel).getByRole('region', { name: 'Route' })).toContainText('user-detail');
    await expect(routerTab(panel).getByRole('region', { name: 'Route' })).not.toContainText(/aui-\d/);
    await app.close();
    await panel.close();
  });

  // @aurelia/router rc.2 resolves a lazy factory while configuring, so the fixture's reports route already knows its component
  test('14: the lazy reports route keeps its lazy badge before and after a visit', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await expect(route(panel, 'reports')).toHaveAttribute('aria-label', /lazy/);
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/reports'));
    await expect(route(panel, 'reports')).toHaveAttribute('aria-current', 'location');
    await expect(route(panel, 'reports')).toHaveAttribute('aria-label', /^reports, lazy, report-page/);
    await app.close();
    await panel.close();
  });

  test('15: the redirect route, Config and Hooks of users/:id', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    const region = (name: string) => routerTab(panel).locator('.router-detail').getByRole('region', { name, exact: true });
    await expect(route(panel, 'old-users')).toHaveAttribute('aria-label', /redirects to users\/1/);
    await route(panel, 'users/:id').click();
    await expect(region('Hooks')).toBeVisible();
    await expect(region('Config')).toHaveCount(0);
    await expect(region('Hooks').locator('.route-hook').filter({ hasText: 'canLoad' })).toContainText('user-detail');
    await expect(region('Hooks').locator('.route-hook').filter({ hasText: '(lifecycle)' })).toHaveCount(1);
    expect(misplaced(await panel.evaluate(sectionIndents('#panel-router')))).toEqual([]);

    await route(panel, 'old-users').click();
    await expect(region('Config')).toContainText('redirectTo');
    await expect(region('Config')).toContainText('users/1');
    await expect(region('Config')).not.toContainText('viewport');
    await expect(region('Route').locator('.property-name', { hasText: 'Component' })).toHaveCount(0);
    await expect(region('Hooks')).toContainText('Redirect routes have no component');
    await panel.evaluate(() => {
      (window as any).__opened = 0;
      (window as any).__vm.debugHost.openRouteSource = async () => ((window as any).__opened++, true);
    });
    const open = routerTab(panel).locator('.detail-bar .nav-sources');
    await expect(open).toHaveAttribute('aria-disabled', 'true');
    await expect(open).toHaveAttribute('title', 'Redirect routes have no component');
    await open.click({ force: true });
    await panel.keyboard.press('Alt+o');
    expect(await panel.evaluate(() => (window as any).__opened)).toBe(0);
    await app.close();
    await panel.close();
  });

  test('16: a single click on a route only selects it', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await panel.evaluate(() => {
      const host = (window as any).__vm.debugHost;
      (window as any).__opened = 0;
      host.openRouteSource = async () => ((window as any).__opened++, true);
    });
    await route(panel, 'about').click();
    await expect(route(panel, 'about')).toHaveAttribute('aria-selected', 'true');
    await expect(app).toHaveURL(/\/users\/1$/);
    const navigate = routerTab(panel).getByRole('textbox', { name: 'Navigate to path' });
    await expect(navigate).toHaveValue('');
    await route(panel, 'about').dblclick();
    await expect(navigate).toHaveValue(/about$/);
    await expect(app).toHaveURL(/\/users\/1$/);
    expect(await panel.evaluate(() => (window as any).__opened)).toBe(0);

    await route(panel, 'users/:id').click();
    await route(panel, 'users/:id').press('Shift+Enter');
    await expect(navigate).toHaveValue(/about$/);
    await routerTab(panel).getByRole('button', { name: 'Use in Navigate' }).click();
    await expect(navigate).toHaveValue('/users/1');
    await expect(navigate).toBeFocused();
    await expect(app).toHaveURL(/\/users\/1$/);
    await app.close();
    await panel.close();
  });

  test('17: Ctrl+F on the Router tab button focuses Find route', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', tab: 'router' });
    await expect(route(panel, 'users/:id')).toHaveAttribute('aria-current', 'location');
    await panel.bringToFront();
    await routerTab(panel).getByRole('tab', { name: /^History/ }).click();
    await panel.locator('#tab-router').focus();
    await panel.keyboard.press('Control+f');
    await expect(routerTab(panel).getByRole('searchbox', { name: 'Find route' })).toBeFocused();
    await app.close();
    await panel.close();
  });

  test('18: 380px keeps the search controls and the lazy badge without horizontal scroll', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', width: 380, tab: 'router' });
    await expect(route(panel, 'users/:id')).toHaveAttribute('aria-current', 'location');
    const sizes = await routerTab(panel).locator('.router-tab').evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    await expect(routerTab(panel).getByRole('searchbox', { name: 'Find route' })).toBeVisible();
    await expect(routerTab(panel).getByRole('button', { name: 'Previous match' })).toHaveCount(0);
    await routerTab(panel).getByRole('searchbox', { name: 'Find route' }).fill('r');
    await expect(routerTab(panel).getByRole('button', { name: 'Previous match' })).toBeVisible();
    await expect(routerTab(panel).getByRole('button', { name: 'Next match' })).toBeVisible();
    await expect(route(panel, 'reports').locator('.route-lazy')).toBeVisible();
    await expect(route(panel, 'reports').locator('.route-component')).toBeHidden();
    await app.close();
    await panel.close();
  });

  test('18b: at 300px the search row and the Navigate row fit', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/users/1', width: 300, tab: 'router' });
    await expect(route(panel, 'users/:id')).toHaveAttribute('aria-current', 'location');
    await routerTab(panel).getByRole('searchbox', { name: 'Find route' }).fill('user');
    await expect(routerTab(panel).getByRole('button', { name: 'Next match' })).toBeVisible();
    for (const toolbar of ['.tree-search .search-row', '.navigate-bar']) {
      const sizes = await routerTab(panel).locator(toolbar).evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
      expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    }
    await expect(routerTab(panel).getByRole('button', { name: 'Go', exact: true })).toBeVisible();
    await app.close();
    await panel.close();
  });

  test('18c: at 1280px the current path shows in full', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/about', width: 1280, tab: 'router' });
    const current = routerTab(panel).locator('.router-current');
    await expect(current).toHaveText('/about');
    const sizes = await current.evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    await app.close();
    await panel.close();
  });

  test('18d: the "/" page-load History row selects the home route', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/', tab: 'router' });
    await clickInPage(app, 'a.nav-about');
    await expect(route(panel, 'about')).toHaveAttribute('aria-current', 'location', { timeout: 1000 });
    await routerTab(panel).getByRole('tab', { name: /^History/ }).click();
    await historyRows(panel).filter({ hasText: 'Page loaded' }).click();
    await expect(routerTab(panel).locator('.detail-bar .detail-name')).not.toHaveText('about');
    await expect(panel.getByText('No route matches this navigation now.')).toHaveCount(0);
    await app.close();
    await panel.close();
  });
});
