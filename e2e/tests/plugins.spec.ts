import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';

// Registry rules, limits, legacy events and the built-ins' shapes are unit tests: tests/hook-plugins.spec.ts, tests/hook-plugin-builtins.spec.ts.
// The tab appearing after detection in real DevTools, and Aurelia 1: tests/plugins-devtools.spec.ts and tests/aurelia1-devtools.spec.ts.

const FORMS = '/forms?plugins';
const PROD_FORMS = 'http://localhost:4174/forms?plugins';

const pluginsTab = (panel: Page) => panel.locator('#panel-plugins');
const panelOption = (panel: Page, name: string) => pluginsTab(panel).getByRole('listbox', { name: 'Plugin panels' }).getByRole('option', { name: new RegExp(`^${name}`) });
const rowValue = (scope: ReturnType<Page['locator']>, name: string) =>
  scope.locator('.property-row', { has: scope.page().locator('.property-name', { hasText: new RegExp(`^${name}$`) }) }).locator('.property-value');

async function openForms(context: BrowserContext, extensionId: string, url = FORMS) {
  const { app, panel } = await openBridgedPanel(context, extensionId, { url, tab: 'plugins' });
  await expect(app.locator('.forms-page')).toBeVisible();
  return { app, panel };
}

test.describe('Plugins tab', () => {
  test('is left out on a page without plugin panels, falling back to Components', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'plugins' });
    // The bridge sets the detected state directly, so it reads the plugin list the way detection does
    await panel.evaluate(() => (window as any).__vm.refreshOptionalTabs());
    const tablist = panel.getByRole('tablist', { name: 'Aurelia panel' });
    await expect(tablist.getByRole('tab', { selected: true })).toHaveText('Components');
    await expect(tablist.getByRole('tab', { name: 'Plugins' })).toHaveCount(0);
    await expect(panel.getByRole('button', { name: 'More tabs' })).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('lists the page plugin and the built-ins, last in the tab list', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    await expect(panel.getByRole('tab').last()).toHaveText('Plugins');
    await expect(pluginsTab(panel).getByRole('listbox', { name: 'Plugin panels' }).getByRole('option')).toHaveText([/^\s*Cart\s*$/, /^\s*i18n\s*built-in\s*$/, /^\s*Dialogs\s*built-in\s*$/, /^\s*Validation\s*built-in\s*$/]);
    await expect(pluginsTab(panel).getByRole('button', { name: 'Refresh plugin data' })).toHaveAttribute('title', 'Read plugin data again from the page');
    await expect(rowValue(pluginsTab(panel), 'Items')).toHaveText('2');
    await pluginsTab(panel).getByRole('button', { name: 'Add item' }).click();
    await expect(rowValue(pluginsTab(panel), 'Items')).toHaveText('3');
    await app.close();
    await panel.close();
  });

  test('links Validation to its own tab', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    const tablist = panel.getByRole('tablist', { name: 'Aurelia panel' });
    await expect(tablist.getByRole('tab', { name: 'Validation' })).toHaveCount(1);
    await panelOption(panel, 'Validation').click();
    await expect(pluginsTab(panel).locator('.plugins-own-tab p')).toHaveText('Validation has its own tab.');
    await pluginsTab(panel).getByRole('button', { name: 'Open Validation tab' }).click();
    await expect(tablist.getByRole('tab', { selected: true })).toHaveText('Validation');
    await app.close();
    await panel.close();
  });

  test('changes the locale from the i18n panel', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    await panelOption(panel, 'i18n').click();
    await expect(rowValue(pluginsTab(panel), 'Current locale')).toHaveText('"en"');
    await pluginsTab(panel).getByRole('combobox', { name: 'Change locale' }).selectOption('de');
    await pluginsTab(panel).getByRole('button', { name: 'Change locale' }).click();
    await expect(app.locator('.forms-title')).toHaveText('Formulare');
    await expect(async () => {
      await pluginsTab(panel).getByRole('button', { name: 'Refresh plugin data' }).click();
      await expect(rowValue(pluginsTab(panel), 'Current locale')).toHaveText('"de"', { timeout: 500 });
    }).toPass();
    await app.close();
    await panel.close();
  });

  test('lists an open dialog', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    await panelOption(panel, 'Dialogs').click();
    await expect(pluginsTab(panel).locator('.property-name')).toHaveText('No open dialogs');
    await clickInPage(app, '.open-dialog');
    await expect(app.locator('.fixture-dialog')).toBeVisible();
    await pluginsTab(panel).getByRole('button', { name: 'Refresh plugin data' }).click();
    const table = pluginsTab(panel).locator('table.plugin-table');
    await expect(table.locator('th')).toHaveText(['Component', 'Modal', 'Lock', 'Order']);
    await expect(table.locator('tbody tr td').first()).toHaveText('fixture-dialog');
    await app.close();
    await panel.close();
  });
});

test.describe('Plugin inspector sections', () => {
  test('Validate now shows the error of the empty name field', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: FORMS, tab: 'components' });
    await expect(app.locator('.forms-page')).toBeVisible();
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.selectComponentByKey = async (key: string) => {
        const info = await w.__hookCall('getComponentByKey', [key]);
        w.__vm.onElementPicked({ customElementInfo: info, customAttributesInfo: [] });
      };
    });
    await panel.locator('#panel-components [role="treeitem"][aria-label^="forms-page"]').first().click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('forms-page');
    const header = panel.locator('[data-section="plugin:au:validation"]');
    await expect(header).toHaveAttribute('aria-expanded', 'false');
    await expect(header).toHaveText('Validation');
    await header.click();
    const section = panel.locator('section.plugin-section', { has: header });
    await expect(rowValue(section, 'Errors')).toHaveText('0');
    await expect(rowValue(section, 'Objects')).toHaveText('0');
    await section.getByRole('button', { name: 'Validate now' }).click();
    await expect(rowValue(section, 'Errors')).toHaveText('1');
    await expect(section.locator('.property-name', { hasText: /^name$/ })).toBeVisible();
    await app.close();
    await panel.close();
  });
});

test.describe('Plugin built-ins on the production build', () => {
  test('keep their names after minification', async ({ context }) => {
    const app = await context.newPage();
    await app.goto(PROD_FORMS);
    await waitForAureliaDetection(app);
    await expect(app.locator('.forms-page')).toBeVisible();
    await injectHook(app);
    const hook = (method: string, ...args: unknown[]) =>
      app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });
    const ids = ((await hook('getPlugins')) as Array<{ id: string }>).map((plugin) => plugin.id);
    expect(ids).toEqual(expect.arrayContaining(['au:i18n', 'au:dialog', 'au:validation']));
    const panels = (await hook('getPluginPanels')) as any[];
    expect(panels.find((p) => p.id === 'au:i18n').content.sections[0].rows[0]).toEqual({ label: 'Current locale', value: 'en' });
    await app.close();
  });
});
