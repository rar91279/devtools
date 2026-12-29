import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { ComponentNode, ComponentTreeSnapshot, MemoryCounts, ResourceList } from '../../src/shared/types';

// /panels?slots of e2e/fixtures/aurelia1-app: info-panel once with the default content of its slot, once filled

const hook = <T>(page: Page, method: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(([m, a]) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m as string](...(a as unknown[])), [method, args] as const);
const flatten = (nodes: ComponentNode[]): ComponentNode[] => nodes.flatMap((n) => [n, ...flatten(n.children)]);
const nodesOf = async (page: Page) => flatten((await hook<ComponentTreeSnapshot>(page, 'getComponentTreeV2')).apps);

async function open(page: Page) {
  await page.goto('http://localhost:4175/panels?slots');
  await waitForAureliaDetection(page, 1);
  await expect(page.locator('.panel-default .help-text')).toHaveText('Default help');
  await expect(page.locator('.panel-filled .plain-note')).toBeVisible();
  await expect(page.locator('.help-text')).toHaveCount(1);
  await injectHook(page);
}

test.describe('Aurelia 1: default content of a slot', () => {
  test('its component stands under the component with the slot, and Memory and Resources count it once', async ({ context }) => {
    const page = await context.newPage();
    await open(page);
    const nodes = await nodesOf(page);
    const panels = nodes.filter((n) => n.name === 'info-panel');
    expect(panels.map((n) => n.children.map((child) => child.name))).toEqual([['help-text'], []]);
    expect(nodes.filter((n) => n.name === 'help-text')).toHaveLength(1);

    const counts: Record<string, number> = {};
    for (const { kind, name } of nodes) if (kind === 'custom-element') counts[name] = (counts[name] ?? 0) + 1;
    expect((await hook<MemoryCounts>(page, 'getMemoryCounts')).componentNames).toEqual(counts);
    expect((await hook<ResourceList>(page, 'listResources')).rows.find((row) => row.name === 'help-text')!.rendered).toBe(1);
  });

  test('the picker finds the component in the default content, and the panel for an element beside it', async ({ context }) => {
    const page = await context.newPage();
    await open(page);
    const pick = async (selector: string) => {
      await hook(page, 'startPicker');
      const target = page.locator(selector);
      await target.scrollIntoViewIfNeeded();
      const box = (await target.boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const id = await hook<string>(page, 'getPickedComponentId');
      return (await nodesOf(page)).find((n) => n.componentId === id)?.name;
    };
    expect([await pick('.help-text'), await pick('.info-title >> nth=0'), await pick('.info-more')]).toEqual(['help-text', 'info-panel', 'info-panel']);
  });
});
