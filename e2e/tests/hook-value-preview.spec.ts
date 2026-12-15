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

  for (const base of ['http://localhost:4190', 'http://localhost:4174']) {
    test(`no template binding target is unknown (${base})`, async ({ context }) => {
      const page = await context.newPage();
      await page.goto(`${base}/`);
      await waitForAureliaDetection(page);
      await injectHook(page);

      const targets = await page.evaluate(() => {
        const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        const ids: string[] = [];
        const visit = (nodes: any[]) => nodes.forEach((n) => { ids.push(n.componentId); visit(n.children); });
        visit(hook.getComponentTreeV2().apps);
        return ids.flatMap((id) => (hook.getTemplateSnapshot(id)?.bindings ?? []).map((b: any) => `${b.type} ${b.target} ${b.expression}`));
      });

      expect(targets.length).toBeGreaterThan(5);
      expect(targets.filter((t) => t.includes('unknown'))).toEqual([]);
      expect(targets).toContain('interpolation text email');
    });
  }
});
