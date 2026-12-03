import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

const PROD_URL = 'http://localhost:4174/';
const PROD_ASSETS = path.join(__dirname, '..', 'fixtures', 'aurelia-app', 'dist-prod', 'assets');

const hook = (app: Page, method: string, ...args: unknown[]) =>
  app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

async function openApp(context: BrowserContext, url = PROD_URL) {
  const app = await context.newPage();
  await app.goto(url);
  await waitForAureliaDetection(app);
  await injectHook(app);
  return app;
}

async function idOf(app: Page, name: string): Promise<string> {
  const tree = (await hook(app, 'getComponentTreeV2')) as any;
  const find = (nodes: any[]): string | undefined => {
    for (const node of nodes) {
      if (node.name === name) return node.componentId;
      const hit = find(node.children);
      if (hit) return hit;
    }
  };
  return find(tree.apps)!;
}

const nodeOf = (result: any, label: string) => result.nodes.find((n: any) => n.label === label);

test.describe('Reactivity hook contract', () => {
  test('the production bundle has no _subs: the hook must not rely on it', () => {
    const files = readdirSync(PROD_ASSETS).filter((f) => f.endsWith('.js'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(readFileSync(path.join(PROD_ASSETS, file), 'utf8')).not.toContain('_subs');
  });

  for (const [build, url] of [['default build', 'http://localhost:4173/'], ['production build', PROD_URL]]) test(`user-card lists name, initials, role and isAdmin with the Template binding id (${build})`, async ({ context }) => {
    const app = await openApp(context, url);
    const id = await idOf(app, 'user-card');
    const result = (await hook(app, 'getReactivity', id)) as any;

    const name = nodeOf(result, 'name');
    expect(name.usedBy).toEqual(expect.arrayContaining([
      { kind: 'get', label: 'initials', key: 'initials' },
      expect.objectContaining({ kind: 'property', label: 'name' }),
    ]));
    expect(nodeOf(result, 'initials')).toMatchObject({ isGetter: true, reads: [{ kind: 'this', label: 'name', key: 'name' }] });
    expect(nodeOf(result, 'role').usedBy).toEqual(expect.arrayContaining([{ kind: 'get', label: 'isAdmin', key: 'isAdmin' }]));
    expect(nodeOf(result, 'isAdmin').usedBy).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'interpolation' })]));

    const template = (await hook(app, 'getTemplateSnapshot', id)) as any;
    const nameBinding = name.usedBy.find((e: any) => e.kind === 'property');
    expect(nameBinding.bindingId).toBe(template.bindings.find((b: any) => b.expression === 'name').id);
    await app.close();
  });

  test('service-scope labels the service key by its binding path', async ({ context }) => {
    const app = await openApp(context);
    const result = (await hook(app, 'getReactivity', await idOf(app, 'service-scope'))) as any;
    expect(nodeOf(result, 'counter')).toBeTruthy();
    expect(nodeOf(result, 'counter.count').foreign).toEqual({ path: 'counter.count', classHint: expect.any(String) });
    await app.close();
  });

  test('static-badge has no nodes and an unknown id is an error', async ({ context }) => {
    const app = await openApp(context);
    expect(await hook(app, 'getReactivity', await idOf(app, 'static-badge'))).toEqual({ nodes: [] });
    expect(await hook(app, 'getReactivity', 'aui-999')).toEqual({ error: expect.any(String) });
    await app.close();
  });
});
