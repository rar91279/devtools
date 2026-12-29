import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { ComponentNode, ComponentTreeSnapshot, MemoryCounts, ResourceList } from '../../src/shared/types';

// /cached-list?cached of e2e/fixtures/aurelia1-app: two routes with a layout that has view-cache

const hook = <T>(page: Page, method: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(([m, a]) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m as string](...(a as unknown[])), [method, args] as const);
const flatten = (nodes: ComponentNode[]): ComponentNode[] => nodes.flatMap((n) => [n, ...flatten(n.children)]);
const nodesOf = async (page: Page) => flatten((await hook<ComponentTreeSnapshot>(page, 'getComponentTreeV2')).apps);
const pagesOf = async (page: Page) => (await nodesOf(page)).filter((n) => n.name === 'cached-layout').map((n) => n.children.map((child) => child.name));

/** Aurelia makes a second layout for the first change of the route; from the second one on it takes a layout from the cache, with the earlier page still in it */
async function navigate(page: Page, route: string, sections: number) {
  await page.evaluate((to) => (document.querySelector('[aurelia-app]') as any ?? document.body).aurelia.root.viewModel.router.navigate(to), route);
  await expect(page.locator('.cached-layout')).toHaveCount(1);
  await expect(page.locator(`.cached-layout > .${route}`)).toHaveCount(sections);
}

test.describe('Aurelia 1: a router layout with view-cache', () => {
  test('the tree has one page each time, and Memory, Resources and the picker follow it', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('http://localhost:4175/cached-list?cached');
    await waitForAureliaDetection(page, 1);
    await expect(page.locator('.cached-list-heading')).toHaveCount(1);
    await injectHook(page);
    await expect.poll(() => pagesOf(page)).toEqual([['cached-list']]);

    for (const [route, sections] of [['cached-detail', 1], ['cached-list', 2], ['cached-detail', 2]] as const) {
      await navigate(page, route, sections);
      await expect.poll(() => pagesOf(page), route).toEqual([[route]]);
    }

    const nodes = await nodesOf(page);
    const counts: Record<string, number> = {};
    for (const { kind, name } of nodes) if (kind === 'custom-element') counts[name] = (counts[name] ?? 0) + 1;
    expect((await hook<MemoryCounts>(page, 'getMemoryCounts')).componentNames).toEqual(counts);
    expect((await hook<ResourceList>(page, 'listResources')).rows.find((row) => row.name === 'user-card')!.rendered).toBe(counts['user-card']);

    const pick = async (selector: string) => {
      await hook(page, 'startPicker');
      const target = page.locator(selector).last();
      await target.scrollIntoViewIfNeeded();
      const box = (await target.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      return hook<string>(page, 'getPickedComponentId');
    };
    expect(await pick('.cached-detail-heading')).toBe(nodes.find((n) => n.name === 'cached-detail')!.componentId);
    expect(await pick('.cached-title')).toBe(nodes.find((n) => n.name === 'cached-layout')!.componentId);
  });
});
