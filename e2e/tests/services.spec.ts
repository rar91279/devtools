import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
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
export const fixtureNames = (page: Page) =>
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
