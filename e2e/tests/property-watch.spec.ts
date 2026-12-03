import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { Page } from '@playwright/test';

async function setup(page: Page, url: string) {
  await page.goto(url);
  await waitForAureliaDetection(page);
  await injectHook(page);
  return page.evaluate(() => {
    const w = window as any;
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.setStreaming(true);
    const ids: Record<string, string[]> = {};
    const visit = (nodes: any[]) => nodes.forEach((n) => {
      (ids[n.name] ??= []).push(n.componentId);
      visit(n.children);
    });
    visit(hook.getComponentTreeV2().apps);
    w.__vmOf = (id: string) => hook.getComponentHost(id).$au['au:resource:custom-element'].viewModel;
    return ids;
  });
}

const subsCount = (page: Page, id: string, prop: string) =>
  page.evaluate(([i, p]) => (window as any).__vmOf(i).$observers[p].subs.count, [id, prop]);

const setWatch = (page: Page, id: string, prop: string, state: { log: boolean; break: boolean }) =>
  page.evaluate(([i, p, s]) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setPropertyWatch(i, p, s), [id, prop, state] as const);

for (const [build, url] of [['default build', 'http://localhost:4173/'], ['production build', 'http://localhost:4174/']]) {
  test.describe(`Property watch hook contract (${build})`, () => {
    test('a watch adds one subscriber to the observer and off removes it', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];
      const before = await subsCount(page, counterId, 'value');

      expect(await setWatch(page, counterId, 'value', { log: true, break: false })).toEqual({ log: true, break: false });
      expect(await setWatch(page, counterId, 'value', { log: true, break: false })).toEqual({ log: true, break: false });
      expect(await subsCount(page, counterId, 'value')).toBe(before + 1);

      expect(await setWatch(page, counterId, 'value', { log: false, break: false })).toEqual({ log: false, break: false });
      expect(await subsCount(page, counterId, 'value')).toBe(before);
    });

    test('an unobserved field is reported and left a data property', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];

      expect(await setWatch(page, counterId, 'note', { log: true, break: false })).toEqual({ error: 'note is not observed yet' });
      const descriptor = await page.evaluate((id) => {
        const d = Object.getOwnPropertyDescriptor((window as any).__vmOf(id), 'note');
        return { data: !!d && 'value' in d, getter: typeof d?.get };
      }, counterId);
      expect(descriptor).toEqual({ data: true, getter: 'undefined' });
    });

    test('snapshot rows carry the watch fields', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];
      await setWatch(page, counterId, 'value', { log: true, break: false });

      const rows = await page.evaluate(() => {
        const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        const info = hook.getCustomElementInfo(document.querySelector('counter'), false).customElementInfo;
        const pick = (r: any) => ({ name: r.name, watchable: r.watchable, watch: r.watch, watchReason: r.watchReason });
        return [...info.bindables, ...info.properties].map(pick);
      });
      expect(rows).toContainEqual({ name: 'value', watchable: true, watch: { log: true, break: false }, watchReason: undefined });
      expect(rows).toContainEqual({
        name: 'note',
        watchable: false,
        watch: null,
        watchReason: 'note is not observed yet. Watch works once a binding reads it or it is @observable.',
      });
    });

    test('a detached component releases its watch', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const panelId = ids['toggled-panel'][0];
      await page.evaluate((id) => { (window as any).__panelVm = (window as any).__vmOf(id); }, panelId);

      expect(await setWatch(page, panelId, 'title', { log: true, break: false })).toEqual({ log: true, break: false });
      await page.click('.toggle-panel-btn');

      await expect.poll(() => page.evaluate(() => (window as any).__panelVm.$observers.title.subs.count), { timeout: 1000, intervals: [25] }).toBe(0);
      expect(await setWatch(page, panelId, 'title', { log: true, break: false })).toEqual({ error: 'Component is detached' });
    });
  });
}
