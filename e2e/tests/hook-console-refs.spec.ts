import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { Page } from '@playwright/test';

async function selectCounterThenApp(page: Page) {
  return page.evaluate(() => {
    const w = window as any;
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    const ids: Record<string, string> = {};
    const visit = (nodes: any[]) => nodes.forEach((n) => { ids[n.name] ??= n.componentId; visit(n.children); });
    visit(hook.getComponentTreeV2().apps);
    hook.selectConsoleReference(ids.counter);
    const slots = hook.selectConsoleReference(ids.app);
    return {
      slots,
      ids,
      au0IsApp: w.$au0?.constructor === hook.getComponentType(ids.app),
      au1IsCounter: w.$au1?.constructor === hook.getComponentType(ids.counter),
      names: [w.$au0?.constructor.name, w.$au1?.constructor.name],
      bare: '$au' in w,
    };
  });
}

test.describe('Hook console references', () => {
  for (const query of ['', '?hideProp']) {
    test(`fills $au0 and $au1 with the selected view-models${query && ` (${query})`}`, async ({ context }) => {
      const page = await context.newPage();
      await page.goto(`/${query}`);
      await waitForAureliaDetection(page);
      await injectHook(page);

      const result = await selectCounterThenApp(page);

      expect(result.slots.slice(0, 2)).toEqual([result.ids.app, result.ids.counter]);
      expect(result.au0IsApp).toBe(true);
      expect(result.au1IsCounter).toBe(true);
      expect(result.names.every((name) => typeof name === 'string' && name.length > 0)).toBe(true);
      expect(result.bare).toBe(false);
      expect(await page.evaluate(() => typeof (window as any).$au1.value)).toBe('number');
      await page.close();
    });
  }

  test('defines no globals on an opted-out page', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/?optout=meta');
    await page.waitForSelector('h1');
    await injectHook(page);

    expect(await page.evaluate(() => ['$au', '$au0', '$au4'].some((name) => name in window))).toBe(false);
    await page.close();
  });
});
