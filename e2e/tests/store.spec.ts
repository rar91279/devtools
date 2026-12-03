import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { waitForAureliaDetection } from '../helpers/extension-utils';

async function openFixture(context: BrowserContext, url = '/'): Promise<Page> {
  const page = await context.newPage();
  await page.goto(url);
  await waitForAureliaDetection(page);
  return page;
}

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
