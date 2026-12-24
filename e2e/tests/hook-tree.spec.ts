import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { Page } from '@playwright/test';
import type { ComponentNode, ComponentTreeSnapshot } from '../../src/shared/types';

type Row = { id: string; name: string; kind: string; parent: string | null; containerless: boolean; inShadowRoot: boolean };

function rows(snapshot: ComponentTreeSnapshot): Row[] {
  const out: Row[] = [];
  const visit = (nodes: ComponentNode[], parent: string | null) => {
    for (const n of nodes) {
      out.push({ id: n.componentId, name: n.name, kind: n.kind, parent, containerless: n.containerless, inShadowRoot: n.inShadowRoot });
      visit(n.children, n.componentId);
    }
  };
  visit(snapshot.apps, null);
  return out;
}

const snapshot = (page: Page) =>
  page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2()) as Promise<ComponentTreeSnapshot>;

test.describe('Hook component tree (getComponentTreeV2)', () => {
  test('builds the fixture tree from controllers with stable ids', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/');
    await waitForAureliaDetection(page);
    await injectHook(page);

    const first = await snapshot(page);
    expect(first.version).toBe(2);
    expect(JSON.parse(JSON.stringify(first))).toEqual(first);
    const all = rows(first);
    const one = (name: string) => all.find((r) => r.name === name)!;
    const app = one('app');

    expect(app.parent).toBeNull();
    expect(one('plain-note')).toMatchObject({ parent: app.id, containerless: true });
    expect(one('if')).toMatchObject({ parent: app.id, kind: 'template-controller' });
    expect(one('toggled-panel').parent).toBe(one('if').id);
    expect(first.apps[0].children.find((n) => n.componentId === one('if').id)?.condition).toBe('showPanel');
    expect(one('repeat')).toMatchObject({ parent: app.id, kind: 'template-controller' });
    expect(all.filter((r) => r.name === 'user-card').map((r) => r.parent)).toEqual([one('repeat').id, one('repeat').id]);
    expect(one('shadow-card')).toMatchObject({ parent: app.id, inShadowRoot: false });
    expect(one('shadow-child')).toMatchObject({ parent: one('shadow-card').id, inShadowRoot: true });
    expect(new Set(all.map((r) => r.id)).size).toBe(all.length);

    expect(rows(await snapshot(page))).toEqual(all);

    await page.click('.add-user-btn');
    await expect(page.locator('user-card')).toHaveCount(3);
    const afterAdd = rows(await snapshot(page));
    for (const row of all) expect(afterAdd).toContainEqual(row);
    const added = afterAdd.filter((r) => !all.some((a) => a.id === r.id));
    expect(added.map((r) => r.name)).toEqual(['user-card']);

    const panelId = one('toggled-panel').id;
    await page.click('.toggle-panel-btn');
    await expect(page.locator('toggled-panel')).toHaveCount(0);
    const afterToggle = rows(await snapshot(page));
    expect(afterToggle.map((r) => r.id)).not.toContain(panelId);
    expect(afterToggle.filter((r) => r.parent === one('if').id)).toEqual([]);
  });
});
