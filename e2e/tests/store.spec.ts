import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';
import type { StoreSnapshot } from '../../src/shared/types';

async function openFixture(context: BrowserContext, url = '/'): Promise<Page> {
  const page = await context.newPage();
  await page.goto(url);
  await waitForAureliaDetection(page);
  return page;
}

const hookCall = (page: Page, method: string, ...args: unknown[]): Promise<any> =>
  page.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

const snapshot = (page: Page, name?: string): Promise<StoreSnapshot> => hookCall(page, 'getStoreSnapshot', ...(name ? [name] : []));

const types = (snap: StoreSnapshot) => snap.actions.map((a) => (a.action as { type: string }).type);

const click = (page: Page, selector: string) => page.evaluate((s) => (document.querySelector(s) as HTMLElement).click(), selector);

test.describe('Store fixture', () => {
  test('fixture store renders and dispatches', async ({ context }) => {
    const page = await openFixture(context);
    await expect(page.locator('.store-count')).toHaveText('0');
    await click(page, '.store-increment-btn');
    await click(page, '.store-add-btn');
    await expect(page.locator('.store-count')).toHaveText('1');
    await expect(page.locator('.store-items li')).toHaveCount(1);
    await page.close();
  });
});

test.describe('Store hook contract', () => {
  async function openWithHook(context: BrowserContext, url = '/') {
    const page = await openFixture(context, url);
    await injectHook(page);
    return page;
  }

  async function dispatchTwo(page: Page) {
    await click(page, '.store-increment-btn');
    await click(page, '.store-add-btn');
    await expect(page.locator('.store-items li')).toHaveCount(1);
  }

  test('lists default store', async ({ context }) => {
    const page = await openWithHook(context);
    const snap = await snapshot(page);
    expect(snap.status).toBe('ok');
    expect(snap.stores).toContainEqual({ name: 'default', source: 'state' });
    expect(snap.timeTravel).toBe(true);
    expect(types(snap)).toEqual(['@init']);
    await page.close();
  });

  test('logs two actions with state and timestamp', async ({ context }) => {
    const page = await openWithHook(context);
    await snapshot(page);
    await dispatchTwo(page);
    const snap = await snapshot(page);
    expect(types(snap)).toEqual(['@init', 'increment', 'addItem']);
    expect(snap.actions.map((a) => a.index)).toEqual([0, 1, 2]);
    expect(snap.actions[1].t).toBeLessThanOrEqual(snap.actions[2].t);
    expect(snap.actions[1].state).toEqual({ count: 1, items: [] });
    expect(snap.actions[2].state).toEqual({ count: 1, items: ['item'] });
    await page.close();
  });

  test('jump restores the page DOM', async ({ context }) => {
    const page = await openWithHook(context);
    await snapshot(page);
    await dispatchTwo(page);
    expect(await hookCall(page, 'storeJumpTo', 'default', 1)).toEqual({ ok: true });
    await expect(page.locator('.store-count')).toHaveText('1');
    await expect(page.locator('.store-items li')).toHaveCount(0);
    const snap = await snapshot(page);
    expect(snap.currentIndex).toBe(1);
    expect(snap.actions).toHaveLength(3);
    await page.close();
  });

  test('reset restores the initial DOM', async ({ context }) => {
    const page = await openWithHook(context);
    await snapshot(page);
    await dispatchTwo(page);
    expect(await hookCall(page, 'storeReset', 'default')).toEqual({ ok: true });
    await expect(page.locator('.store-count')).toHaveText('0');
    await expect(page.locator('.store-items li')).toHaveCount(0);
    expect((await snapshot(page)).currentIndex).toBe(0);
    await page.close();
  });

  test('@attached when actions ran before injection', async ({ context }) => {
    const page = await openFixture(context);
    await click(page, '.store-increment-btn');
    await expect(page.locator('.store-count')).toHaveText('1');
    await injectHook(page);
    const snap = await snapshot(page);
    expect(types(snap)).toEqual(['@init', '@attached']);
    expect(snap.currentIndex).toBe(1);
    await page.close();
  });

  test('page without store returns status none', async ({ context }) => {
    const page = await openWithHook(context, '/?nostore');
    const snap = await snapshot(page);
    expect(snap).toMatchObject({ status: 'none', stores: [] });
    await page.close();
  });
});

test.describe('Store tab', () => {
  const storeTab = (panel: Page) => panel.locator('#panel-store');
  const log = (panel: Page) => storeTab(panel).getByRole('listbox', { name: 'Actions for store default' });

  test('lists the store, its live actions and the state tree', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(storeTab(panel)).toContainText('Store: default');
    await expect(log(panel).getByRole('option')).toHaveCount(1);
    await clickInPage(app, '.store-increment-btn');
    await expect(log(panel).getByRole('option')).toHaveCount(2);
    await clickInPage(app, '.store-add-btn');
    await expect(log(panel).getByRole('option')).toHaveCount(3);
    await expect(log(panel).getByRole('option').nth(2)).toHaveAttribute('aria-current', 'true');
    await storeTab(panel).getByRole('button', { name: 'Toggle items' }).click();
    await expect(storeTab(panel).locator('.property-row')).toContainText(['items', '0']);
    await app.close();
    await panel.close();
  });

  test('jumps to a row and resets the page', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(log(panel).getByRole('option')).toHaveCount(1);
    await clickInPage(app, '.store-increment-btn');
    await clickInPage(app, '.store-add-btn');
    await expect(log(panel).getByRole('option')).toHaveCount(3);
    await log(panel).getByRole('option').nth(1).click();
    await storeTab(panel).getByRole('button', { name: 'Jump to state' }).click();
    await expect(app.locator('.store-count')).toHaveText('1');
    await expect(app.locator('.store-items li')).toHaveCount(0);
    await expect(log(panel).getByRole('option').nth(1)).toHaveAttribute('aria-current', 'true');
    await storeTab(panel).getByRole('button', { name: 'Reset' }).click();
    await expect(app.locator('.store-count')).toHaveText('0');
    await expect(log(panel).getByRole('option').nth(0)).toHaveAttribute('aria-current', 'true');
    await app.close();
    await panel.close();
  });

  test('shows No store found without @aurelia/state', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/?nostore', tab: 'store' });
    await expect(storeTab(panel)).toContainText('No store found');
    await app.close();
    await panel.close();
  });

  test('stacks the panes at 600px without horizontal scroll', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { width: 600, tab: 'store' });
    await expect(log(panel).getByRole('option')).toHaveCount(1);
    await expect(storeTab(panel).getByRole('separator')).toHaveAttribute('aria-orientation', 'horizontal');
    const sizes = await storeTab(panel).locator('.store-tab').evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    await app.close();
    await panel.close();
  });
});
