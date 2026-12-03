import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';
import type { ServiceContainerInfo, ServiceRegistration } from '../../src/shared/types';

async function openApp(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();
  await page.goto('/');
  await waitForAureliaDetection(page);
  return page;
}

const hookCall = <T>(page: Page, method: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

// The production fixture minifies class names; it publishes the names its DI keys really have
const fixtureNames = (page: Page) =>
  page.evaluate(() => (window as any).__fixtureServiceNames) as Promise<{ AuthService: string; ApiClient: string; ScopedCounter: string }>;

const rows = (page: Page, containerId = 'root:0') => hookCall<ServiceRegistration[]>(page, 'listRegistrations', containerId);
const row = async (page: Page, name: string, containerId?: string) => (await rows(page, containerId)).find((r) => r.name === name);

test.describe('Services fixture', () => {
  test('fixture services render', async ({ context }) => {
    const page = await openApp(context);
    await expect(page.locator('service-scope .service-scope')).toBeVisible();
    await expect(page.locator('.login-state')).toHaveText('Logged out');
    await page.locator('.login-btn').click();
    await expect(page.locator('.login-state')).toHaveText('Logged in');
    await page.close();
  });
});

test.describe('Services hook contract on the production fixture', () => {
  test('root registrations, instantiation and state', async ({ context }) => {
    const page = await openApp(context);
    await injectHook(page);
    const names = await fixtureNames(page);

    const before = await rows(page);
    expect(JSON.parse(JSON.stringify(before))).toEqual(before);
    expect(before.find((r) => r.name === names.AuthService)).toMatchObject({ keyKind: 'class', lifetime: 'singleton', origin: 'app', instantiated: false });
    expect(before.find((r) => r.name === names.ApiClient)).toMatchObject({ lifetime: 'transient', origin: 'app' });
    expect(before.find((r) => r.name === 'IAppConfig')).toMatchObject({ keyKind: 'interface', lifetime: 'instance', origin: 'app' });
    expect(before.find((r) => r.name === 'IEventAggregator')).toMatchObject({ origin: 'framework' });
    expect(await hookCall(page, 'getServiceState', 'root:0', names.AuthService)).toEqual({ error: 'not-instantiated' });

    await page.locator('.login-btn').click();
    expect(await row(page, names.AuthService)).toMatchObject({ lifetime: 'singleton', instantiated: true });
    const state = await hookCall<Array<{ name: string; value: unknown }>>(page, 'getServiceState', 'root:0', names.AuthService);
    expect(state.find((p) => p.name === 'loggedIn')?.value).toBe(true);

    expect(await hookCall(page, 'setServiceProperty', 'root:0', names.AuthService, 'loggedIn', false)).toEqual({ ok: true });
    const edited = await hookCall<Array<{ name: string; value: unknown }>>(page, 'getServiceState', 'root:0', names.AuthService);
    expect(edited.find((p) => p.name === 'loggedIn')?.value).toBe(false);
    await page.close();
  });

  test('component containers, Show container lookup and inspector DI data', async ({ context }) => {
    const page = await openApp(context);
    await injectHook(page);
    const names = await fixtureNames(page);

    const containers = await hookCall<ServiceContainerInfo[]>(page, 'listContainers');
    expect(containers[0]).toMatchObject({ containerId: 'root:0', label: 'Root container', parentId: null });
    const scope = containers.find((c) => c.label === 'service-scope')!;
    expect(scope).toMatchObject({ parentId: 'root:0', componentId: scope.containerId });
    expect(scope.ownCount.app).toBe(1);
    expect(containers.map((c) => c.label).sort()).toEqual(['Root container', 'service-scope']);
    expect((await rows(page, scope.containerId)).map((r) => r.name)).toContain(names.ScopedCounter);
    expect(await hookCall(page, 'findContainerId', scope.containerId)).toEqual({ containerId: scope.containerId, own: true });

    const di = await hookCall<{ availableServices: Array<{ name: string; origin: string }> }>(page, 'getEnhancedDISnapshot', 'app');
    expect(di.availableServices.find((s) => s.name === names.AuthService)).toMatchObject({ origin: 'app' });
    expect(di.availableServices.find((s) => s.name === 'IEventAggregator')).toMatchObject({ origin: 'framework' });
    await page.close();
  });
});

const servicesTab = (panel: Page) => panel.locator('#panel-services');
const list = (panel: Page) => servicesTab(panel).getByRole('listbox', { name: /^Registrations in/ });
const option = (panel: Page, name: string) => list(panel).locator(`[role="option"][aria-label^="${name},"]`);
const containerItem = (panel: Page, label: string) =>
  servicesTab(panel).getByRole('tree', { name: 'Containers' }).locator(`[role="treeitem"][aria-label^="${label},"]`);
const chips = (panel: Page) => servicesTab(panel).getByRole('toolbar', { name: 'Service categories' });

async function openServices(context: BrowserContext, extensionId: string, width?: number) {
  const opened = await openBridgedPanel(context, extensionId, { tab: 'services', width });
  return { ...opened, names: await fixtureNames(opened.app) };
}

test.describe('Services tab', () => {
  test('lists the root registrations with App filter defaults and the Framework toggle', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    const tabs = (await panel.getByRole('tablist').first().getByRole('tab').allTextContents()).map((t) => t.trim());
    expect(tabs.slice(2, 5)).toEqual(['Router', 'Services', 'Store']);
    await expect(containerItem(panel, 'Root container')).toHaveAttribute('aria-selected', 'true');
    await expect(list(panel)).toHaveAttribute('aria-label', 'Registrations in Root container');
    await expect(option(panel, names.AuthService)).toHaveAttribute('aria-label', `${names.AuthService}, singleton, app, not instantiated`);
    await expect(option(panel, names.ApiClient)).toHaveAttribute('aria-label', `${names.ApiClient}, transient, app`);
    await expect(option(panel, 'IAppConfig')).toHaveCount(1);
    await expect(option(panel, 'IEventAggregator')).toHaveCount(0);

    const framework = chips(panel).getByRole('button', { name: 'Framework' });
    await framework.click();
    await expect(framework).toHaveAttribute('aria-pressed', 'true');
    await expect(option(panel, 'IEventAggregator')).toHaveCount(1);
    await app.close();
    await panel.close();
  });

  test('a singleton flips to instantiated after first use and shows its state', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    await option(panel, names.AuthService).click();
    await expect(servicesTab(panel)).toContainText('Not instantiated yet');
    expect(await servicesTab(panel).getByRole('button', { name: /instantiate|resolve/i }).count()).toBe(0);

    await clickInPage(app, '.login-btn');
    await expect(option(panel, names.AuthService)).toHaveAttribute('aria-label', `${names.AuthService}, singleton, app, instantiated`, { timeout: 3000 });
    const state = servicesTab(panel).getByRole('region', { name: 'State', exact: true });
    await expect(state.locator('property-list')).toBeVisible();
    await expect(state).toContainText('loggedIn');
    await expect(state).toContainText('true');
    await app.close();
    await panel.close();
  });

  test('Show container from Components selects the service-scope container', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'components' });
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.selectComponentByKey = async (key: string) => {
        const info = await w.__hookCall('getComponentByKey', [key]);
        w.__vm.onElementPicked({ customElementInfo: info, customAttributesInfo: [] });
      };
    });
    await panel.locator('#panel-components [role="treeitem"][aria-label^="service-scope"]').click();
    await panel.locator('#panel-components').getByRole('button', { name: 'Show container' }).click();
    await expect(panel.locator('#tab-services')).toHaveAttribute('aria-selected', 'true');
    await expect(containerItem(panel, 'service-scope')).toHaveAttribute('aria-selected', 'true');
    await expect(containerItem(panel, 'service-scope')).toHaveAttribute('aria-label', 'service-scope, 1 services');
    await app.close();
    await panel.close();
  });

  test('keyboard path from the chips to the state of a used service', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    await clickInPage(app, '.login-btn');
    await expect(option(panel, names.AuthService)).toHaveAttribute('aria-label', /, instantiated$/, { timeout: 3000 });
    await chips(panel).getByRole('button', { name: 'App' }).focus();
    await panel.keyboard.press('ArrowRight');
    await expect(chips(panel).getByRole('button', { name: 'Framework' })).toBeFocused();
    await panel.keyboard.press('Space');
    await expect(chips(panel).getByRole('button', { name: 'Framework' })).toHaveAttribute('aria-pressed', 'true');
    await panel.keyboard.press('Space');
    await expect(chips(panel).getByRole('button', { name: 'Framework' })).toHaveAttribute('aria-pressed', 'false');
    await panel.keyboard.press('Control+f');
    await expect(servicesTab(panel).getByRole('searchbox', { name: 'Filter services' })).toBeFocused();
    await panel.keyboard.type(names.AuthService);
    await expect(list(panel).getByRole('option')).toHaveCount(1);
    await option(panel, names.AuthService).focus();
    await panel.keyboard.press('Enter');
    await expect(servicesTab(panel).getByRole('region', { name: 'State', exact: true })).toBeVisible();
    expect(await servicesTab(panel).locator('.services-detail').evaluate((el) => el.contains(document.activeElement))).toBe(true);
    await app.close();
    await panel.close();
  });

  test('380px pane has no horizontal scroll and keeps the full chip names', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId, 380);
    await expect(option(panel, names.AuthService)).toHaveCount(1);
    const sizes = await servicesTab(panel).locator('.services-tab').evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    await expect(chips(panel).getByRole('button', { name: 'Framework' })).toHaveText(/Fw/);
    await expect(chips(panel).getByRole('button', { name: 'Resources' })).toBeVisible();
    await app.close();
    await panel.close();
  });
});
