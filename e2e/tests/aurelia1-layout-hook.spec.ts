import path from 'path';
import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { ComponentNode, ComponentTreeSnapshot, LeakReport, MemoryCounts, MessagingSnapshot, ProfileSnapshotV3, ResourceList, RouterSnapshot, ValidationSnapshot } from '../../src/shared/types';

// Aurelia 1 apps that use a router layout, register the event aggregator twice, or keep components in a dialog (?layout of e2e/fixtures/aurelia1-app)

const hook = <T>(page: Page, method: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(([m, a]) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m as string](...(a as unknown[])), [method, args] as const);

const flatten = (nodes: ComponentNode[]): ComponentNode[] => nodes.flatMap((n) => [n, ...flatten(n.children)]);
const roots = async (page: Page) => (await hook<ComponentTreeSnapshot>(page, 'getComponentTreeV2')).apps;
const find = async (page: Page, name: string) => flatten(await roots(page)).find((n) => n.name === name);
const names = async (page: Page) => flatten(await roots(page)).map((n) => n.name);

async function open(page: Page, query = 'layout') {
  await page.goto(`http://localhost:4175/framed?${query}`);
  await waitForAureliaDetection(page, 1);
  await expect(page.locator('.framed-heading')).toHaveText('Framed page');
  await injectHook(page);
}

async function openDialog(page: Page) {
  await open(page, 'layout&plugin');
  await page.locator('.framed-dialog').click();
  await expect(page.locator('.form-dialog-name')).toBeVisible();
  await expect.poll(async () => (await names(page)).filter((name) => name === 'user-card').length).toBe(4);
}

/** Only the last trip leaves the card hidden, so its cached view must count as held by the page */
async function leaksOf(page: Page, toggle: string, card: string): Promise<LeakReport> {
  const cdp = await page.context().newCDPSession(page);
  await hook(page, 'startLeakCheck');
  for (const next of [true, false]) {
    await page.locator(toggle).click();
    await expect(page.locator(card)).toHaveCount(0);
    if (!next) break;
    await page.locator(toggle).click();
    await expect(page.locator(card)).toHaveCount(1);
    await hook(page, 'nextLeakCheck');
  }
  await cdp.send('HeapProfiler.collectGarbage');
  return hook<LeakReport>(page, 'finishLeakCheck', true);
}

test.describe('Aurelia 1: router layout, two event aggregators and dialogs', () => {
  test('the routed page stands under its layout, once, and leaves the tree with its route', async ({ context }) => {
    const page = await context.newPage();
    await open(page);
    const layout = (await find(page, 'shell-layout'))!;
    expect([(await find(page, 'router-view'))!.children.map((n) => n.name), layout.children.map((n) => n.name)]).toEqual([['shell-layout'], ['framed-page']]);
    expect(flatten(layout.children).map((n) => n.name)).toEqual(expect.arrayContaining(['counter-badge', 'if', 'user-card', 'plain-note']));

    await page.locator('a.nav-about').click();
    await expect(page.locator('.about-page')).toBeVisible();
    await expect.poll(() => names(page)).not.toContain('framed-page');
    await page.goBack();
    await expect(page.locator('.framed-heading')).toBeVisible();
    await expect.poll(async () => (await names(page)).filter((name) => name === 'framed-page')).toHaveLength(1);
  });

  test('the routed page is counted, and a value of it can be changed', async ({ context }) => {
    const page = await context.newPage();
    await open(page);
    expect((await hook<MemoryCounts>(page, 'getMemoryCounts')).componentNames).toMatchObject({ 'framed-page': 1, 'user-card': 3, 'plain-note': 2 });
    const id = (await find(page, 'framed-page'))!.componentId;
    await hook(page, 'setPropertyById', id, ['heading'], 'Changed');
    await expect(page.locator('.framed-heading')).toHaveText('Changed');
  });

  test('the outline of a page in a layout covers its content', async ({ context }) => {
    const page = await context.newPage();
    await open(page);
    for (const name of ['shell-layout', 'framed-page']) {
      expect(await hook<boolean>(page, 'highlight', { componentId: (await find(page, name))!.componentId })).toBe(true);
      const box = (await page.locator('au-devtools-overlay').boundingBox())!;
      const content = (await page.locator('.framed-page').boundingBox())!;
      expect(box.height, name).toBeGreaterThanOrEqual(content.height - 1);
    }
  });

  test('a hidden if of a page in a layout is kept, not leaked', async ({ context }) => {
    const page = await context.newPage();
    await open(page);
    const report = await leaksOf(page, '.framed-toggle', '.framed-page user-card');
    expect([report.leaked, report.kept]).toEqual([[], [{ name: 'user-card', count: 1 }]]);
  });

  test('an event aggregator that is registered twice is the one the app uses', async ({ context }) => {
    const page = await context.newPage();
    await open(page);
    const [app] = (await hook<MessagingSnapshot>(page, 'getMessagingSnapshot')).apps;
    expect(app.channels).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'wizard:step' })]));

    await hook(page, 'configureTimeline', { recording: true, layers: ['events', 'event-bus', 'navigation'], bufferSize: 500 });
    await page.locator('.framed-publish').click();
    const rows = async () => (await hook<{ rows: Array<{ layer: string; title: string; componentName?: string }> }>(page, 'getTimeline')).rows;
    await expect.poll(async () => (await rows()).map((row) => row.title)).toEqual(expect.arrayContaining(['framed:saved']));
    expect((await rows()).find((row) => row.layer === 'events')!.componentName).toBe('framed-page');
  });

  test('the picker and the Elements lookup find components without a host element', async ({ context }) => {
    const page = await context.newPage();
    await openDialog(page);
    const lookup = (selector: string) => page.evaluate((css) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getCustomElementInfo(document.querySelector(css), true)?.customElementInfo?.name, selector);
    expect(await Promise.all(['.framed-heading', '.shell-title', '.framed-page .plain-note', '.form-dialog-name', 'ux-dialog .plain-note', '.framed-page .user-card'].map(lookup))).toEqual(['framed-page', 'shell-layout', 'plain-note', 'ux-dialog-body', 'plain-note', 'user-card']);

    const pick = async (selector: string) => {
      await hook(page, 'startPicker');
      const box = (await page.locator(selector).boundingBox())!;
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      const id = await hook<string>(page, 'getPickedComponentId');
      return flatten(await roots(page)).find((n) => n.componentId === id)?.name;
    };
    expect([await pick('.form-dialog-name'), await pick('ux-dialog .plain-note')]).toEqual(['ux-dialog-body', 'plain-note']);
    await page.locator('.form-dialog-close').click();
    await expect(page.locator('.form-dialog-name')).toHaveCount(0);
    expect([await pick('.framed-heading'), await pick('.shell-title')]).toEqual(['framed-page', 'shell-layout']);
  });

  test('the route keeps its component when the router keeps the page', async ({ context }) => {
    const page = await context.newPage();
    await open(page);
    const id = (await find(page, 'framed-page'))!.componentId;
    await page.evaluate(() => (document.querySelector('[aurelia-app]') as any ?? document.body).aurelia.root.viewModel.router.navigate('framed-again'));
    await expect.poll(() => new URL(page.url()).pathname).toBe('/framed-again');
    const active = async () => (await hook<RouterSnapshot>(page, 'getRouterSnapshot')).tree!.children.filter((node) => node.active).map((node) => [node.path, node.componentId]);
    await expect.poll(active).toEqual([['framed-again', id]]);
  });

  test('the outline of a page in a layout leaves the layout out', async ({ context }) => {
    const page = await context.newPage();
    await open(page);
    await hook(page, 'highlight', { componentId: (await find(page, 'framed-page'))!.componentId });
    const box = (await page.locator('au-devtools-overlay').boundingBox())!;
    const own = (await page.locator('.framed-page').boundingBox())!;
    expect([Math.round(box.y), Math.round(box.height)]).toEqual([Math.round(own.y), Math.round(own.height)]);
  });

  test('the Profiler names a dialog as the tree does', async ({ context }) => {
    const page = await context.newPage();
    await open(page, 'layout&plugin');
    await hook(page, 'startProfiling');
    await page.locator('.framed-dialog').click();
    await expect(page.locator('.form-dialog-name')).toBeVisible();
    const profile = await hook<ProfileSnapshotV3>(page, 'stopProfiling');
    const rows = profile.activities.flatMap((activity) => activity.spans.map((span) => `${span.name} ${span.label}`));
    expect(rows).toContain('form-dialog activate');
    expect(rows.filter((row) => row.startsWith('dynamic-element'))).toEqual([]);
  });

  test('components of an open dialog are counted, and the dialog has its own name', async ({ context }) => {
    const page = await context.newPage();
    await openDialog(page);
    expect(await names(page)).toContain('form-dialog');
    expect((await hook<MemoryCounts>(page, 'getMemoryCounts')).componentNames).toMatchObject({ 'user-card': 4, 'plain-note': 3 });
    const { rows } = await hook<ResourceList>(page, 'listResources');
    expect(rows.find((r) => r.name === 'user-card')!.rendered).toBe(4);
  });

  test('a hidden if of an open dialog is kept, not leaked', async ({ context }) => {
    const page = await context.newPage();
    await openDialog(page);
    const report = await leaksOf(page, '.form-dialog-toggle', 'ux-dialog user-card');
    expect([report.leaked, report.kept]).toEqual([[], [{ name: 'user-card', count: 1 }]]);
  });

  test('Validation finds the controller of an open dialog', async ({ context }) => {
    const page = await context.newPage();
    await openDialog(page);
    await page.addScriptTag({ path: path.join(__dirname, '..', '..', 'dist', 'build', 'hook-plugins.js') });
    expect((await hook<ValidationSnapshot>(page, 'validationSnapshot')).controllers.map((c) => [c.component, c.property])).toEqual([['form-dialog', 'validation']]);
  });
});
