import type { BrowserContext, Locator, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';
import { misplaced, sectionIndents } from '../helpers/indent';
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

  test('every DI mode has a readable name and its lifetime', async ({ context }) => {
    const page = await openApp(context);
    await injectHook(page);
    const names = await page.evaluate(() => (window as any).__fixtureServiceNames) as Record<string, string>;
    const app = (await rows(page)).filter((r) => r.origin === 'app');
    const lifetimes = Object.fromEntries(app.map((r) => [r.name, r.aliasOf ? `alias → ${r.aliasOf}` : r.count !== undefined ? `array (${r.count})` : r.lifetime]));
    // JIT registrations (classes resolved by type) may add more rows; these are the registrations the fixture makes
    expect(lifetimes).toEqual(expect.objectContaining({
      [names.AuthService]: 'singleton',
      [names.ApiClient]: 'transient',
      [names.SessionStore]: 'singleton',
      [names.RequestId]: 'transient',
      IAppConfig: 'instance',
      IClock: 'callback',
      IFeatureFlags: 'callback',
      ISettings: 'alias → IAppConfig',
      IGreeter: 'array (2)',
      BuildInfo: 'instance',
    }));

    // Framework rows (IModuleLoader's unnamed interface, attribute pattern classes) are not app; ScopedCounter is a JIT registration
    const fixtureRows = [...Object.values(names), 'IAppConfig', 'IClock', 'IFeatureFlags', 'ISettings', 'IGreeter', 'BuildInfo'];
    expect(app.map((r) => r.name).filter((name) => !fixtureRows.includes(name))).toEqual([]);
    expect(app.find((r) => r.name === names.AuthService)?.minified).toBe(names.AuthService.length <= 2 ? true : undefined);
    expect((await rows(page)).some((r) => r.name === '(anonymous)')).toBe(false);

    const containers = await hookCall<ServiceContainerInfo[]>(page, 'listContainers');
    const diModes = containers.find((c) => c.label === 'di-modes')!;
    expect((await rows(page, diModes.containerId)).find((r) => r.name === 'IScopedLogger')).toMatchObject({ lifetime: 'instance', instantiated: true, origin: 'app' });
    expect(await hookCall(page, 'getServiceState', diModes.containerId, 'IScopedLogger')).toEqual([expect.objectContaining({ name: 'lines' })]);
    await page.close();
  });

  test('component containers, Show in Services lookup and inspector DI data', async ({ context }) => {
    const page = await openApp(context);
    await injectHook(page);
    const names = await fixtureNames(page);

    const containers = await hookCall<ServiceContainerInfo[]>(page, 'listContainers');
    expect(containers[0]).toMatchObject({ containerId: 'root:0', label: 'Root container', parentId: null });
    const scope = containers.find((c) => c.label === 'service-scope')!;
    expect(scope).toMatchObject({ parentId: 'root:0', componentId: scope.containerId });
    expect(scope.ownNames.app).toEqual([names.ScopedCounter]);
    expect(containers.map((c) => c.label).sort()).toEqual(['Root container', 'di-modes', 'service-scope', 'static-badge']);
    expect((await rows(page, scope.containerId)).map((r) => r.name)).toContain(names.ScopedCounter);
    expect(await hookCall(page, 'findContainerId', scope.containerId)).toEqual({ containerId: scope.containerId, own: true });

    const di = await hookCall<{ availableServices: Array<{ name: string; origin: string; minified?: true }> }>(page, 'getEnhancedDISnapshot', 'app');
    expect(di.availableServices.find((s) => s.name === names.AuthService)).toMatchObject({ origin: 'app' });
    expect(di.availableServices.find((s) => s.name === 'IEventAggregator')).toMatchObject({ origin: 'framework' });
    expect(di.availableServices.find((s) => s.name === names.AuthService)?.minified).toBe(names.AuthService.length <= 2 ? true : undefined);
    expect(di.availableServices.find((s) => s.name === 'IEventAggregator')?.minified).toBeUndefined();
    await page.close();
  });
});

const servicesTab = (panel: Page) => panel.locator('#panel-services');
async function showComponentInServices(panel: Page) {
  await panel.locator('#panel-components').getByRole('button', { name: 'More actions', exact: true }).click();
  await panel.locator('#panel-components').getByRole('menuitem', { name: 'Show in Services' }).click();
}
async function openDependencies(components: Locator) {
  const internals = components.locator('[data-section="internals"]');
  if ((await internals.getAttribute('aria-expanded')) !== 'true') await internals.click();
  const deps = components.locator('[data-section="dependencies"]');
  if ((await deps.getAttribute('aria-expanded')) !== 'true') await deps.click();
}
const list = (panel: Page) => servicesTab(panel).getByRole('listbox', { name: /^Registrations in/ });
// Minified class names (two characters or fewer) carry ", minified" after the name
const ariaName = (name: string) => (name.length <= 2 ? `${name}, minified` : name);
const option = (panel: Page, name: string) => list(panel).locator(`[role="option"][aria-label^="${name},"]`);
const containerItem = (panel: Page, label: string) =>
  servicesTab(panel).getByRole('tree', { name: 'Containers' }).locator(`[role="treeitem"][aria-label^="${label},"]`);
const chips = (panel: Page) => servicesTab(panel).locator('.services-start search-row');

async function openServices(context: BrowserContext, extensionId: string, width?: number) {
  const opened = await openBridgedPanel(context, extensionId, { tab: 'services', width });
  return { ...opened, names: await fixtureNames(opened.app) };
}

test.describe('Services tab', () => {
  test('lists the root registrations with App filter defaults and the Framework toggle', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    const tabs = (await panel.getByRole('tablist').first().getByRole('tab').allTextContents()).map((t) => t.trim());
    expect(tabs.slice(1, 4)).toEqual(['Components', 'Services', 'Resources']);
    await expect(containerItem(panel, 'Root container')).toHaveAttribute('aria-selected', 'true');
    await expect(list(panel)).toHaveAttribute('aria-label', 'Registrations in Root container');
    await expect(option(panel, names.AuthService)).toHaveAttribute('aria-label', `${ariaName(names.AuthService)}, singleton, app, not created yet`);
    await expect(option(panel, names.ApiClient)).toHaveAttribute('aria-label', `${ariaName(names.ApiClient)}, transient, app`);
    await expect(option(panel, 'IAppConfig')).toHaveCount(1);
    await expect(option(panel, 'IGreeter')).toHaveAttribute('aria-label', 'IGreeter, array (2), app');
    await expect(option(panel, 'ISettings').locator('.services-lifetime')).toHaveText('alias → IAppConfig');
    await expect(option(panel, 'IEventAggregator')).toHaveCount(0);

    for (const name of ['IAppConfig', 'BuildInfo']) {
      await option(panel, name).click();
      for (const where of ['Sources', 'editor']) {
        const button = panel.locator(`#panel-services button[aria-label="Open ${name} in ${where}"]`);
        await expect(button).toHaveAttribute('aria-disabled', 'true');
        await expect(button).toHaveAttribute('title', `${name} is registered as a value, so there is no class to open.`);
      }
    }
    await option(panel, names.AuthService).click();
    await expect(panel.locator(`#panel-services button[aria-label="Open ${names.AuthService} in Sources"]`)).not.toHaveAttribute('aria-disabled', 'true');

    const framework = chips(panel).getByRole('button', { name: 'Framework' });
    await framework.click();
    await expect(framework).toHaveAttribute('aria-pressed', 'true');
    await expect(option(panel, 'IEventAggregator')).toHaveCount(1);
    await app.close();
    await panel.close();
  });

  test('a singleton flips to created after first use and shows its state', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    await option(panel, names.AuthService).click();
    await expect(servicesTab(panel)).toContainText('Not created yet');
    expect(await servicesTab(panel).getByRole('button', { name: /instantiate|resolve/i }).count()).toBe(0);

    await clickInPage(app, '.login-btn');
    await expect(option(panel, names.AuthService)).toHaveAttribute('aria-label', `${ariaName(names.AuthService)}, singleton, app, created`, { timeout: 3000 });
    const state = servicesTab(panel).getByRole('region', { name: 'State', exact: true });
    await expect(state.locator('property-list')).toBeVisible();
    await expect(state).toContainText('loggedIn');
    await expect(state).toContainText('true');
    expect(misplaced(await panel.evaluate(sectionIndents('#panel-services')))).toEqual([]);
    const toolbar = servicesTab(panel).locator('.detail-bar');
    await expect(toolbar.locator('.detail-state')).toHaveText(/^singleton · created · class(, minified)? · in Root container$/);
    await expect(servicesTab(panel).getByRole('region', { name: 'Registration', exact: true })).toHaveCount(0);
    await expect(toolbar.locator('.detail-state')).toHaveCSS('border-top-width', '0px');
    const edges = await toolbar.evaluate((bar) => {
      const style = getComputedStyle(bar);
      return {
        actionsRight: bar.querySelector('.detail-actions')!.getBoundingClientRect().right,
        contentRight: bar.getBoundingClientRect().right - parseFloat(style.paddingRight) - parseFloat(style.borderRightWidth),
      };
    });
    expect(Math.abs(edges.actionsRight - edges.contentRight)).toBeLessThanOrEqual(2);
    await app.close();
    await panel.close();
  });

  test('Show in Services from Components selects the service-scope container', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'components' });
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.selectComponentByKey = async (key: string) => {
        const info = await w.__hookCall('getComponentByKey', [key]);
        w.__vm.onElementPicked({ customElementInfo: info, customAttributesInfo: [] });
      };
    });
    await panel.locator('#panel-components [role="treeitem"][aria-label^="service-scope"]').click();
    await showComponentInServices(panel);
    await expect(panel.locator('#tab-services')).toHaveAttribute('aria-selected', 'true');
    await expect(containerItem(panel, 'service-scope')).toHaveAttribute('aria-selected', 'true');
    await expect(containerItem(panel, 'service-scope')).toHaveAttribute('aria-label', 'service-scope, 1 service');
    await app.close();
    await panel.close();
  });

  test('keyboard path from the chip to the state of a used service', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    await clickInPage(app, '.login-btn');
    await expect(option(panel, names.AuthService)).toHaveAttribute('aria-label', /, created$/, { timeout: 3000 });
    await chips(panel).getByRole('button', { name: 'Use regular expression' }).focus();
    await panel.keyboard.press('Tab');
    await expect(chips(panel).getByRole('button', { name: /^(Expand|Collapse) all$/ })).toBeFocused();
    await panel.keyboard.press('Tab');
    await expect(chips(panel).getByRole('button', { name: 'Framework' })).toBeFocused();
    await panel.keyboard.press('Space');
    await expect(chips(panel).getByRole('button', { name: 'Framework' })).toHaveAttribute('aria-pressed', 'true');
    await panel.keyboard.press('Space');
    await expect(chips(panel).getByRole('button', { name: 'Framework' })).toHaveAttribute('aria-pressed', 'false');
    await panel.keyboard.press('Control+f');
    await expect(servicesTab(panel).getByRole('searchbox', { name: 'Filter services' })).toBeFocused();
    await panel.keyboard.type(names.AuthService);
    // Minified two-letter class names can also match other rows, so only the AuthService row is asserted
    await expect(option(panel, names.AuthService)).toHaveCount(1);
    // wait for the debounced filter; a minified name such as "In" also matches BuildInfo, which sorts first
    await expect.poll(() => servicesTab(panel).getByRole('option').evaluateAll((rows, name) => rows.every((row) => (row.getAttribute('title') ?? '').toLowerCase().includes(name.toLowerCase())), names.AuthService)).toBe(true);
    await option(panel, names.AuthService).focus();
    await panel.keyboard.press('Enter');
    await expect(servicesTab(panel).getByRole('region', { name: 'State', exact: true })).toBeVisible();
    await expect(servicesTab(panel).locator('.services-detail')).toBeFocused();
    await app.close();
    await panel.close();
  });

  test('380px pane has no horizontal scroll and keeps the full chip name', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId, 380);
    await expect(option(panel, names.AuthService)).toHaveCount(1);
    const sizes = await servicesTab(panel).locator('.services-tab').evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    await expect(chips(panel).getByRole('button', { name: 'Framework' })).toHaveText('Framework');
    await expect(chips(panel).locator('.layer-chip')).toHaveText(['Framework']);
    const alias = option(panel, 'ISettings');
    await expect(alias.locator('.services-lifetime')).toHaveAttribute('title', 'alias → IAppConfig');
    const heights = await alias.evaluate((row) => ({ row: row.getBoundingClientRect().height, lifetime: row.querySelector('.services-lifetime')!.getBoundingClientRect().height }));
    expect(heights.lifetime).toBeLessThanOrEqual(heights.row);
    await app.close();
    await panel.close();
  });
});

async function bridgeComponentSelection(panel: Page) {
  await panel.evaluate(() => {
    const w = window as any;
    w.__vm.debugHost.getEnhancedDISnapshot = (key: string) => w.__hookCall('getEnhancedDISnapshot', [key]);
    w.__vm.debugHost.selectComponentByKey = async (key: string) => {
      const info = await w.__hookCall('getComponentByKey', [key]);
      w.__vm.onElementPicked({ customElementInfo: info, customAttributesInfo: [] });
    };
  });
}

test.describe('Services tab acceptance details', () => {
  const status = (panel: Page) => panel.locator('footer[aria-label="Status"] .status-item');
  const filter = (panel: Page) => servicesTab(panel).getByRole('searchbox', { name: 'Filter services' });
  const liveRegion = (panel: Page) => panel.locator('panel-app [role="status"][aria-live="polite"]').first();

  test('the component container lists its app registration with the default filters', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    await containerItem(panel, 'service-scope').click();
    await expect(list(panel)).toHaveAttribute('aria-label', 'Registrations in service-scope');
    await expect(option(panel, names.ScopedCounter)).toHaveAttribute('aria-label', new RegExp(`^${ariaName(names.ScopedCounter)}, singleton, app`));
    await panel.locator('footer[aria-label="Status"]').getByRole('button', { name: 'Refresh services' }).click();
    await expect(containerItem(panel, 'service-scope')).toHaveAttribute('aria-selected', 'true');
    await app.close();
    await panel.close();
  });

  test('no resource rows, text filter, no-match and all-off messages', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    const resourceOptions = list(panel).locator('[role="option"][aria-label^="au:resource:"]');
    await expect(option(panel, names.AuthService)).toHaveCount(1);
    const columns = servicesTab(panel).locator('.services-columns > span');
    await expect(columns).toHaveText(['Service', 'Registration', 'Created']);
    await expect(containerItem(panel, 'Root container')).toHaveAttribute('aria-label', /^Root container, \d+ services?$/);
    const framework = chips(panel).getByRole('button', { name: 'Framework' });
    await framework.click();
    await expect(columns).toHaveText(['Service', 'Registration', 'Origin', 'Created']);
    await expect(option(panel, 'IEventAggregator')).toHaveCount(1);
    await expect(resourceOptions).toHaveCount(0);
    await framework.click();

    await expect(option(panel, names.AuthService)).toHaveCount(1);
    await expect(status(panel)).toHaveText([/^\d+ services?$/]);
    await expect(servicesTab(panel).getByRole('button', { name: 'Framework', exact: true })).toHaveAttribute('title', /^Show registrations made by Aurelia \(\d+ hidden\)$/);
    await filter(panel).fill('zzz-no-such-service');
    await expect(servicesTab(panel)).toContainText('No services match "zzz-no-such-service".');
    await filter(panel).press('Escape');
    await expect(filter(panel)).toHaveValue('');
    await expect(option(panel, names.ApiClient)).toHaveCount(1);

    await expect(chips(panel).getByRole('button', { name: 'App' })).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('transient detail has no State section', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    await option(panel, names.ApiClient).click();
    await expect(servicesTab(panel).locator('.services-detail')).toContainText('A new instance is created on every resolve.');
    await expect(servicesTab(panel).getByRole('region', { name: 'State', exact: true })).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('instantiation is announced and State edits reach the page instance', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    await option(panel, names.AuthService).click();
    await clickInPage(app, '.login-btn');
    await expect(liveRegion(panel)).toHaveText(`${names.AuthService} created`, { timeout: 3000 });

    const state = servicesTab(panel).getByRole('region', { name: 'State', exact: true });
    const loggedIn = state.locator('.property-row', { has: panel.locator('.property-name', { hasText: /^loggedIn$/ }) });
    await loggedIn.locator('.property-value').dblclick();
    const editor = state.getByRole('textbox', { name: 'Edit loggedIn' });
    await editor.fill('false');
    await editor.press('Enter');
    await expect.poll(async () => {
      const props = await hookCall<Array<{ name: string; value: unknown }>>(app, 'getServiceState', 'root:0', names.AuthService);
      return props.find((p) => p.name === 'loggedIn')?.value;
    }).toBe(false);
    await expect(loggedIn.locator('.property-value')).toHaveText('false');
    await app.close();
    await panel.close();
  });

  test('Show in Services on a component without own registrations falls back to the root', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'components' });
    await bridgeComponentSelection(panel);
    await panel.locator('#panel-components [role="treeitem"][aria-label^="counter"]').first().click();
    await showComponentInServices(panel);
    await expect(panel.locator('#tab-services')).toHaveAttribute('aria-selected', 'true');
    await expect(containerItem(panel, 'Root container')).toHaveAttribute('aria-selected', 'true');
    await expect(liveRegion(panel)).toHaveText('counter has no own registrations, showing Root container');
    await app.close();
    await panel.close();
  });

  test('Show in Services on an injected dependency selects its registration in the container that answers it', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'components' });
    const names = await fixtureNames(app);
    await bridgeComponentSelection(panel);
    const components = panel.locator('#panel-components');
    await components.locator('[role="treeitem"][aria-label^="service-scope"]').click();
    await openDependencies(components);
    const nameLink = components.getByRole('button', { name: `Show ${names.ScopedCounter} in Services` });
    await expect(nameLink).toHaveText(names.ScopedCounter);
    await expect(components.locator('.dep-show')).toHaveCount(0);
    await nameLink.click();
    await expect(panel.locator('#tab-services')).toHaveAttribute('aria-selected', 'true');
    await expect(containerItem(panel, 'Root container')).toHaveAttribute('aria-selected', 'true');
    await expect(option(panel, names.ScopedCounter)).toHaveAttribute('aria-selected', 'true');
    await expect(option(panel, names.ScopedCounter)).toBeFocused();
    await app.close();
    await panel.close();
  });

  test('an aliased service shows one name, the other key as aliases in the title, and Show in Services selects the shown name', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'components' });
    await bridgeComponentSelection(panel);
    const components = panel.locator('#panel-components');
    await components.locator('[role="treeitem"][aria-label^="di-modes"]').click();
    await openDependencies(components);
    const row = components.locator('.dep-row').filter({ has: panel.locator('.dep-field', { hasText: 'settings' }) });
    const nameLink = row.getByRole('button', { name: 'Show ISettings in Services' });
    await expect(nameLink).toHaveText('ISettings');
    await expect(row).not.toContainText('IAppConfig');
    await expect(row).toHaveAttribute('title', /aliases: IAppConfig/);
    await nameLink.click();
    await expect(panel.locator('#tab-services')).toHaveAttribute('aria-selected', 'true');
    await expect(option(panel, 'ISettings')).toHaveAttribute('aria-selected', 'true');
    await app.close();
    await panel.close();
  });

  test('the inspector lists no available services and reaches Services through More actions', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'components' });
    await bridgeComponentSelection(panel);
    const components = panel.locator('#panel-components');
    await components.locator('[role="treeitem"][aria-label^="app"]').first().click();
    await openDependencies(components);
    await expect(components.locator('[data-section="dependencies"]')).toHaveText(/Dependency injection/);
    await expect(components.getByText('Available services')).toHaveCount(0);
    await expect(components.locator('.section-body .text-btn', { hasText: 'Show in Services' })).toHaveCount(0);
    await showComponentInServices(panel);
    await expect(panel.locator('#tab-services')).toHaveAttribute('aria-selected', 'true');
    await expect(containerItem(panel, 'Root container')).toHaveAttribute('aria-selected', 'true');
    await app.close();
    await panel.close();
  });
});

test.describe('Services names in more than one container', () => {
  const notice = (panel: Page) => servicesTab(panel).locator('.services-notice');

  test('marks ScopedCounter, names it in the notice and lists Registered in; Framework adds the event aggregator', async ({ context, extensionId }) => {
    const { app, panel, names } = await openServices(context, extensionId);
    const scoped = option(panel, names.ScopedCounter);
    await expect(scoped.locator('.services-spread')).toHaveText('in 2 containers');
    await expect(scoped).toHaveAttribute('aria-label', /in 2 containers, also registered in service-scope$/);
    await expect(list(panel).locator('.services-spread')).toHaveCount(1);
    await expect(notice(panel)).toHaveCount(0);
    await servicesTab(panel).getByRole('searchbox', { name: 'Filter services' }).fill('zzz');
    await expect(notice(panel).locator('p')).toHaveCount(1);
    await expect(notice(panel)).toHaveText(`1 service registered in more than one container: ${names.ScopedCounter}`);

    await notice(panel).getByRole('button', { name: names.ScopedCounter }).click();
    await expect(containerItem(panel, 'Root container')).toHaveAttribute('aria-selected', 'true');
    await expect(scoped).toHaveAttribute('aria-selected', 'true');
    const registeredIn = servicesTab(panel).getByRole('group', { name: 'Registered in' });
    await expect(registeredIn.getByRole('button')).toHaveText(['Root container · singleton · created', 'service-scope · singleton · not created yet']);
    await expect(registeredIn.locator('.services-registered-in-note')).toHaveText(
      'One instance, in Root container. service-scope registered it too, but nothing resolved it there yet; the first resolve there creates a second instance.'
    );
    await registeredIn.getByRole('button', { name: /^service-scope/ }).click();
    await expect(containerItem(panel, 'service-scope')).toHaveAttribute('aria-selected', 'true');
    await expect(scoped).toHaveAttribute('aria-selected', 'true');

    await chips(panel).getByRole('button', { name: 'Framework' }).click();
    await containerItem(panel, 'Root container').click();
    await expect(notice(panel)).toHaveCount(0);
    await expect(option(panel, 'IEventAggregator').locator('.services-spread')).toHaveText('in 3 containers');
    await expect(option(panel, 'IEventAggregator').locator('.services-spread')).toHaveCSS('color', await servicesTab(panel).locator('.services-lifetime').first().evaluate((el) => getComputedStyle(el).color));
    await expect(option(panel, 'INode').locator('.services-spread')).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('the inspector answers ScopedCounter of service-scope from Root container', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'components' });
    const names = await fixtureNames(app);
    await bridgeComponentSelection(panel);
    const components = panel.locator('#panel-components');
    await components.locator('[role="treeitem"][aria-label^="service-scope"]').click();
    await openDependencies(components);
    const dep = components.locator('.dep-row').filter({ has: panel.locator(`button[aria-label="Show ${names.ScopedCounter} in Services"]`) });
    await expect(dep.locator('.dep-facts')).toHaveText(/singleton · Root container$/);
    await expect(dep.locator('.dep-shadow')).toHaveText('in 2 containers');
    await expect(dep).toHaveAttribute('title', 'from Root container · singleton; also registered in service-scope (not used)');
    await expect(dep.locator('.dep-from, .dep-preview')).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('Low and narrow: at 299 px a service row shows below the container tree, before anything is selected and at End', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'services' });
    const list = servicesTab(panel).locator('.services-options');
    await expect(list.getByRole('option').first()).toBeAttached();
    const separator = servicesTab(panel).getByRole('separator', { name: 'Resize service lists' });
    const height = () => list.evaluate(async (el) => {
      for (let frame = 0; frame < 3; frame++) await new Promise(requestAnimationFrame);
      return Math.round(el.getBoundingClientRect().height);
    });
    for (const low of [400, 500]) {
      await panel.setViewportSize({ width: 299, height: low });
      await expect(separator).toHaveAttribute('aria-orientation', 'horizontal');
      for (const [key, state] of [['Enter', 'default'], ['End', 'End']]) {
        const size = `299 x ${low}, ${state}`;
        await separator.press(key);
        await expect.poll(height, { message: size }).toBeGreaterThanOrEqual(20);
        test.info().annotations.push({ type: 'services-options height', description: `${size}: ${await height()} px` });
      }
    }
    await app.close();
    await panel.close();
  });

  test('Narrow pane: at 300 px every Injected services row is one row high, no kind word shows and the ScopedCounter shadow count is hidden', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'components' });
    const names = await fixtureNames(app);
    await bridgeComponentSelection(panel);
    const components = panel.locator('#panel-components');
    await components.locator('[role="treeitem"][aria-label^="service-scope"]').click();
    await openDependencies(components);
    await panel.setViewportSize({ width: 300, height: 720 });
    const rows = components.locator('.dep-row');
    await expect(rows.first()).toBeVisible();
    const heights = await rows.evaluateAll((els) => els.map((el) => [el.getBoundingClientRect().height, parseFloat(getComputedStyle(el).height)]));
    for (const [height, row] of heights) expect(height).toBeLessThanOrEqual(row + 1);
    await expect(components.locator('.dep-kind:visible')).toHaveCount(0);
    const dep = rows.filter({ has: panel.locator(`button[aria-label="Show ${names.ScopedCounter} in Services"]`) });
    await expect(dep).toBeVisible();
    await expect(dep.locator('.dep-shadow')).toBeHidden();
    await expect(dep).toHaveAttribute('title', /also registered in/);
    await app.close();
    await panel.close();
  });
});
