import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

const errors = (app: Page): Promise<any[]> => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getErrors());

async function selectWithInspector(panel: Page) {
  await panel.evaluate(() => {
    const w = window as any;
    w.__vm.debugHost.selectComponentByKey = (key: string) =>
      w.__hookCall('getComponentByKey', [key]).then((info: unknown) => w.__vm.onElementPicked(info ? { customElementInfo: info, customAttributesInfo: [] } : null));
  });
}

test.describe('Errors', () => {
  test('a throwing binding and a throwing click show in the Timeline, the tree and the inspector', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'timeline' });
    await selectWithInspector(panel);
    const timeline = panel.locator('#panel-timeline');
    await timeline.getByRole('button', { name: 'Record', exact: true }).click();
    await expect(timeline.getByRole('button', { name: 'Stop', exact: true })).toBeVisible();

    await clickInPage(app, '.break-widget input');
    await clickInPage(app, '.throw-btn');
    await expect.poll(async () => (await errors(app)).map((e) => [e.source, e.message])).toEqual([
      ['lifecycle', 'AUR0000: fixture failure'],
      ['error', 'Fixture click failure'],
    ]);
    const [widgetError] = await errors(app);
    expect(widgetError).toMatchObject({ code: 'AUR0000', componentName: 'broken-widget' });
    expect((await errors(app))[1].componentName).toBe('app');

    const layers = timeline.getByRole('toolbar', { name: 'Types' });
    await expect(layers.getByRole('button', { name: 'Errors 2' })).toHaveAttribute('aria-pressed', 'true');
    await timeline.getByRole('option', { name: /AUR0000: fixture failure/ }).click();
    await expect(timeline.locator('ol.stack-trace')).toContainText('BrokenWidget.binding');
    await expect(timeline.getByRole('button', { name: /^Open broken-widget\.ts:3 in Sources$/ })).toBeVisible();
    const frame = timeline.locator('ol.stack-trace li').filter({ has: panel.locator('button.nav-action') }).first();
    await expect(frame.locator('button.nav-action')).toHaveCSS('opacity', '0');
    await frame.locator('.link-btn').focus();
    await expect(frame.locator('button.nav-action')).toHaveCSS('opacity', '1');

    await panel.evaluate(() => ((window as any).__vm.activeTab = 'components'));
    const row = panel.locator(`#tree-${widgetError.componentId}`);
    await expect(row.locator('.node-kind.errors')).toHaveText('1 error');
    await expect(row).toHaveAttribute('aria-label', /1 error/);
    await row.locator('.node-name').click();
    const section = panel.locator('#panel-components inspector-view section.errors-section');
    await expect(section.locator('.error-message')).toHaveText(['AUR0000: fixture failure']);

    await section.getByRole('button', { name: 'Clear errors' }).click();
    await expect(section).toHaveCount(0);
    await expect(row.locator('.node-kind.errors')).toHaveCount(0);
    expect((await errors(app)).map((e) => e.message)).toEqual(['Fixture click failure']);
  });
});

test.describe('Errors on Aurelia 1', () => {
  test('the Throw button records one window error, also as an Errors Timeline row after its failed click', async ({ context }) => {
    const app = await context.newPage();
    await app.goto('http://localhost:4175/');
    await waitForAureliaDetection(app, 1);
    await injectHook(app);
    const config = await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline({ recording: true, layers: ['events', 'errors'] }));
    expect(config.layers).toEqual(['events', 'errors']);
    await clickInPage(app, '.throw-btn');
    await expect.poll(async () => (await errors(app)).map((e) => [e.source, e.message])).toEqual([['error', 'Fixture click failure']]);
    const rows = await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline().rows);
    expect(rows.map((r: any) => [r.layer, r.title, r.detail.error, r.componentName])).toEqual([
      ['events', 'click', 'Fixture click failure', 'app'],
      ['errors', 'Fixture click failure', 'Fixture click failure', 'app'],
    ]);
  });
});
