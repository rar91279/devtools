import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

test.describe('Hook value previews on the fixture', () => {
  test('expanded users show their observed fields and copy as JSON', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/');
    await waitForAureliaDetection(page);
    await injectHook(page);

    const result = await page.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const info = hook.getCustomElementInfo(document.querySelector('app'), false).customElementInfo;
      const users = info.properties.find((p: any) => p.name === 'users');
      const first = hook.getExpandedDebugValueForId(users.debugId).properties.find((p: any) => p.name === '0');
      return { preview: first.value, json: hook.copyValueForId(first.debugId) };
    });

    expect(result.preview).toMatch(/^\{name: "[^"]+", /);
    expect(JSON.parse(result.json)).toHaveProperty('name');
  });
});
