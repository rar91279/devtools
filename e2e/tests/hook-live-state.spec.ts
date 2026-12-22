import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { Page } from '@playwright/test';

async function setup(page: Page) {
  await page.goto('/');
  await waitForAureliaDetection(page);
  await injectHook(page);
  const ids = await page.evaluate(() => {
    const w = window as any;
    w.__batches = [];
    window.addEventListener('message', (e) => {
      if (e.data?.source === 'aurelia-devtools-hook') w.__batches.push(e.data);
    });
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.setStreaming(true);
    const ids: Record<string, string[]> = {};
    const visit = (nodes: any[]) => nodes.forEach((n) => {
      (ids[n.name] ??= []).push(n.componentId);
      visit(n.children);
    });
    visit(hook.getComponentTreeV2().apps);
    return ids;
  });
  // starting the stream announces one tree change, for a surface whose tree read came before it
  await expect.poll(() => events(page, 'tree-changed'), { timeout: 1000, intervals: [25] }).toEqual([{ added: [], removed: [] }]);
  await clearBatches(page);
  return ids;
}

const events = (page: Page, kind: string) =>
  page.evaluate((k) => (window as any).__batches.flatMap((b: any) => b.events).filter((e: any) => e.kind === k).map((e: any) => e.payload), kind);

const clearBatches = (page: Page) => page.evaluate(() => { (window as any).__batches = []; });

test.describe('Hook live state and tree push', () => {
  test('pushes property changes of a watched component', async ({ context }) => {
    const page = await context.newPage();
    const ids = await setup(page);
    const counterId = ids.counter[0];

    expect(await page.evaluate((id) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.watchComponent(id), counterId)).toBe(true);

    await page.click('.increment-btn');
    await expect.poll(() => events(page, 'property-changed'), { timeout: 500, intervals: [25] })
      .toContainEqual(expect.objectContaining({ componentId: counterId, propertyName: 'value', newValue: 1 }));

    await page.locator('counter').first().locator('.increment').click();
    await expect.poll(() => events(page, 'property-changed'), { timeout: 500, intervals: [25] })
      .toContainEqual(expect.objectContaining({ componentId: counterId, propertyName: 'value', newValue: 2 }));
  });

  test('pushes tree changes for the if toggle only', async ({ context }) => {
    const page = await context.newPage();
    const ids = await setup(page);
    const panelId = ids['toggled-panel'][0];

    await page.click('.increment-btn');
    // a check that a property change pushes no tree change: give a late batch time to show
    await page.waitForTimeout(300);
    expect(await events(page, 'tree-changed')).toEqual([]);

    await page.click('.toggle-panel-btn');
    await expect.poll(() => events(page, 'tree-changed'), { timeout: 300, intervals: [25] })
      .toContainEqual(expect.objectContaining({ removed: [panelId] }));

    await clearBatches(page);
    await page.click('.toggle-panel-btn');
    await expect.poll(async () => (await events(page, 'tree-changed')).flatMap((p: any) => p.added).length, { timeout: 300, intervals: [25] }).toBe(1);

    await page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(false));
    await clearBatches(page);
    await page.click('.toggle-panel-btn');
    // a check that nothing is pushed with streaming off: give a late batch time to show
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => (window as any).__batches.length)).toBe(0);
  });

  test('writes a property through setPropertyById', async ({ context }) => {
    const page = await context.newPage();
    const ids = await setup(page);

    const result = await page.evaluate((id) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setPropertyById(id, 'value', 42), ids.counter[0]);

    expect(result).toEqual({ ok: true });
    await expect(page.locator('counter').first().locator('.counter-value')).toHaveText('42', { timeout: 500 });
  });
});
