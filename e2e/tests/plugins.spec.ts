import path from 'path';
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
const showI18n = (panel: Page) => panel.getByRole('tablist', { name: 'Aurelia panel' }).getByRole('tab', { name: 'i18n' }).click();
const rowValue = (scope: ReturnType<Page['locator']>, name: string) =>
  scope.locator('.property-row', { has: scope.page().locator('.property-name', { hasText: new RegExp(`^${name}$`) }) }).locator('.property-value');

async function openForms(context: BrowserContext, extensionId: string, url = FORMS) {
  const { app, panel } = await openBridgedPanel(context, extensionId, { url, tab: 'plugins' });
  await expect(app.locator('.forms-page')).toBeVisible();
  // The bridge sets the detected state directly, so it reads the plugin list the way detection does
  await panel.evaluate(() => (window as any).__vm.refreshOptionalTabs());
  return { app, panel };
}

test.describe('Plugins tab', () => {
  test('is left out on a page without plugin panels, falling back to Overview', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'plugins' });
    // The bridge sets the detected state directly, so it reads the plugin list the way detection does
    await panel.evaluate(() => (window as any).__vm.refreshOptionalTabs());
    const tablist = panel.getByRole('tablist', { name: 'Aurelia panel' });
    await expect(tablist.getByRole('tab', { selected: true })).toHaveText('Overview');
    await expect(tablist.getByRole('tab', { name: 'Plugins' })).toHaveCount(0);
    await expect(panel.getByRole('button', { name: 'More tabs' })).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('lists only panels, last in the tab list', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    await expect(panel.getByRole('tab').last()).toHaveText('Plugins');
    await expect(pluginsTab(panel).getByRole('listbox', { name: 'Plugin panels' }).getByRole('option')).toHaveText([/^\s*Cart\s*$/, /^\s*Dialogs\s*built-in\s*$/]);
    await expect(panel.locator('footer[aria-label="Status"] .status-item')).toHaveCount(0);
    await expect(panel.locator('footer[aria-label="Status"]').getByRole('button', { name: 'Refresh plugin data' })).toHaveAttribute('title', 'Read plugin data again from the page');
    await expect(rowValue(pluginsTab(panel), 'Items')).toHaveText('2');
    await pluginsTab(panel).getByRole('button', { name: 'Add item' }).click();
    await expect(rowValue(pluginsTab(panel), 'Items')).toHaveText('3');
    await app.close();
    await panel.close();
  });

  test('is left out on a page whose only plugins are i18n and Validation', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    await panel.evaluate(async () => {
      const { __vm: vm } = window as any;
      const plugins = await vm.debugHost.getPlugins();
      vm.debugHost.getPlugins = async () => plugins.filter((plugin: any) => ['au:i18n', 'au:validation'].includes(plugin.id));
      await vm.refreshOptionalTabs();
    });
    const tablist = panel.getByRole('tablist', { name: 'Aurelia panel' });
    await expect(tablist.getByRole('tab', { selected: true })).toHaveText('Overview');
    await expect(tablist.getByRole('tab', { name: 'Validation' })).toHaveCount(1);
    await expect(tablist.getByRole('tab', { name: 'i18n' })).toHaveCount(1);
    await expect(tablist.getByRole('tab', { name: 'Plugins' })).toHaveCount(0);
    // The page's Dialogs plugin has no tab of its own, so its name stays, without a link
    await expect(panel.locator('#panel-overview dt', { hasText: 'Plugins' }).locator('xpath=following-sibling::dd[1]')).toHaveText('Dialogs');
    await expect(panel.locator('#panel-overview').getByRole('button', { name: 'Dialogs' })).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('records a missing key in the i18n tab and changes the locale there', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    const hasScript = () => app.evaluate(() => typeof (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.i18nSnapshot === 'function');
    expect(await hasScript()).toBe(false);
    await showI18n(panel);
    const i18n = panel.locator('#panel-i18n');
    await i18n.getByRole('tab', { name: 'Missing' }).click();
    await expect(i18n.locator('.i18n-missing-empty')).toHaveText('Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys.');
    expect(await hasScript()).toBe(true);
    await i18n.getByRole('button', { name: 'Record', exact: true }).click();
    await i18n.getByRole('button', { name: 'Re-translate page' }).click();
    await expect(i18n.locator('.i18n-missing-table tbody tr', { hasText: 'forms.nameHint' }).locator('td')).toHaveText(['forms.nameHint', 'translation', 'en', 'missing', /\d+/]);
    await i18n.getByRole('combobox', { name: 'Locale' }).selectOption('de');
    await expect(app.locator('.forms-title')).toHaveText('Formulare');
    await i18n.getByRole('button', { name: 'Stop' }).click();
    await expect(i18n.getByRole('button', { name: 'Record', exact: true })).toBeVisible();
    await app.close();
    await panel.close();
  });

  test('lists the keys per locale, where a key is used and the config in the i18n tab', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    await showI18n(panel);
    const i18n = panel.locator('#panel-i18n');
    await expect(i18n.getByRole('tab', { name: 'Keys' })).toHaveAttribute('aria-selected', 'true');
    const keyRow = (key: string) => i18n.locator('.i18n-keys-table tbody tr', { has: panel.locator('.i18n-key', { hasText: new RegExp(`^${key.replace('.', '\\.')}$`) }) });
    await expect(keyRow('forms.subtitle').locator('.i18n-locale-cell')).toHaveText(['Fill it in', 'untranslated']);
    await expect(keyRow('forms.nameHint').locator('.i18n-locale-cell')).toHaveText(['missing', 'missing']);
    await expect(panel.locator('.status-bar')).toContainText('1 missing everywhere');
    await i18n.getByRole('searchbox', { name: 'Filter keys' }).fill('subtitle');
    await expect(i18n.locator('.i18n-keys-table tbody tr')).toHaveCount(1);
    await expect(i18n.locator('.search-count')).toHaveText('1 match');
    await i18n.getByRole('searchbox', { name: 'Filter keys' }).fill('');
    await keyRow('forms.nameHint').locator('.i18n-key').click();
    await expect(i18n.locator('.i18n-answered')).toHaveText('en shows the key');
    await expect(i18n.locator('.i18n-use')).toHaveText(['input.forms-name [title]']);
    const keys = i18n.getByRole('listbox', { name: 'Translation keys' });
    await keys.getByRole('option', { selected: true }).press('Home');
    await expect(keys.getByRole('option').first()).toHaveAttribute('aria-selected', 'true');
    await expect(keys.getByRole('option').first()).toBeFocused();
    await i18n.getByRole('tab', { name: 'Config' }).click();
    const fact = (label: string) => i18n.locator('.i18n-config dt', { hasText: new RegExp(`^${label}$`) }).locator('xpath=following-sibling::dd[1]');
    await expect(fact('Language')).toHaveText('en');
    await expect(fact('Resolved chain')).toHaveText('en');
    await expect(fact('Supported locales')).toHaveText('en, de');
    await expect(fact('Loaded')).toHaveText('en: translation; de: translation');
    await app.close();
    await panel.close();
  });

  test('lists an open dialog', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    await panelOption(panel, 'Dialogs').click();
    await expect(pluginsTab(panel).locator('.plugin-summary')).toHaveText('No dialog is open.');
    await expect(pluginsTab(panel).getByRole('button', { name: 'Close dialog' })).toHaveCount(0);
    await clickInPage(app, '.open-dialog');
    await expect(app.locator('.fixture-dialog')).toBeVisible();
    await panel.locator('footer[aria-label="Status"]').getByRole('button', { name: 'Refresh plugin data' }).click();
    const table = pluginsTab(panel).locator('table.plugin-table');
    await expect(table.locator('th')).toHaveText(['Component', 'State']);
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
    await expect(section.locator('.plugin-summary')).toHaveText('Not validated yet.');
    await expect(rowValue(section, 'Errors')).toHaveCount(0);
    await expect(rowValue(section, 'Objects')).toHaveText('0');
    await section.getByRole('button', { name: 'Validate now' }).click();
    await expect(rowValue(section, 'Errors')).toHaveText('1');
    await expect(section.locator('.property-name', { hasText: /^name$/ })).toBeVisible();
    await section.getByRole('button', { name: 'Show in Validation: forms-page' }).click();
    await expect(panel.getByRole('tablist', { name: 'Aurelia panel' }).getByRole('tab', { selected: true })).toHaveText('Validation');
    await expect(panel.locator('#panel-validation .validation-list tr.selected .validation-name')).toHaveText('forms-page › validation');
    await app.close();
    await panel.close();
  });
});

test.describe('Validation tab', () => {
  test('lists the forms-page controller with its field and rules, and Validate shows the error', async ({ context, extensionId }) => {
    const { app, panel } = await openForms(context, extensionId);
    await panel.getByRole('tablist', { name: 'Aurelia panel' }).getByRole('tab', { name: 'Validation' }).click();
    const validation = panel.locator('#panel-validation');
    const cells = (table: string) => validation.locator(`${table} tbody tr`).first().locator('td');
    await expect(cells('.validation-list')).toHaveText(['forms-page › validation', '1', '']);
    await expect(validation.locator('.validation-list tr.selected .validation-name')).toHaveText('forms-page › validation');
    await expect(cells('.validation-fields')).toHaveText(['name', 'input.forms-name', 'focusout', 'required', '']);
    await validation.locator('.section[aria-label="Rules"] .section-header').click();
    await expect(cells('.validation-rules')).toHaveText(['name', '1. required', '', '']);
    await expect(validation.locator('.validation-orphans')).toHaveCount(0);
    await expect(panel.locator('.status-bar').getByRole('button', { name: 'Refresh validation data' })).toBeVisible();
    await expect(panel.locator('.status-bar .status-item')).toHaveCount(0);
    await validation.getByRole('button', { name: 'Validate', exact: true }).click();
    await expect(cells('.validation-errors')).toHaveText(['name', /\S/, 'required', '']);
    await expect(cells('.validation-list')).toHaveText(['forms-page › validation', '1', '1']);
    await validation.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(cells('.validation-list')).toHaveText(['forms-page › validation', '1', '']);
    await expect(validation.getByRole('listbox', { name: 'Validation controllers' }).getByRole('option', { selected: true })).toHaveAttribute('tabindex', '0');
    // the bridge has no Elements selection, so a selected row reaches the inspector the way a pick does
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.selectComponentByKey = async (key: string) => w.__vm.onElementPicked({ customElementInfo: await w.__hookCall('getComponentByKey', [key]), customAttributesInfo: [] });
    });
    await validation.getByRole('button', { name: 'Select in Components: forms-page' }).click();
    await expect(panel.getByRole('tablist', { name: 'Aurelia panel' }).getByRole('tab', { selected: true })).toHaveText('Components');
    await expect(panel.locator('inspector-view .component-name')).toHaveText('forms-page');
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
    expect(panels.some((p) => p.id === 'au:i18n')).toBe(false);
    await app.addScriptTag({ path: path.join(__dirname, '..', '..', 'dist', 'build', 'hook-plugins.js') });
    expect(await hook('i18nSnapshot')).toMatchObject({ locale: 'en', locales: ['en', 'de'], loaded: ['en', 'de'], untranslated: 0, missing: 1 });
    expect(await hook('i18nUses', 'forms.nameHint', 'translation')).toEqual([{ n: 0, label: 'input.forms-name [title]' }]);
    await hook('i18nRecord', true);
    await hook('i18nRetranslate');
    await expect.poll(async () => ((await hook('i18nMissing')) as any).rows.map((row: any) => [row.key, row.kind])).toContainEqual(['forms.nameHint', 'missing']);
    await hook('i18nRecord', false);
    const validation = (await hook('validationSnapshot')) as any;
    expect(validation).toMatchObject({ version: 2, orphans: [], controllers: [{ component: 'forms-page', property: 'validation', trigger: 'focusout', fieldCount: 1 }] });
    expect(validation.controllers[0].fields).toEqual([expect.objectContaining({ property: 'name', element: 'input.forms-name', trigger: 'focusout', rules: 'required' })]);
    expect(validation.controllers[0].rules).toEqual([{ property: 'name', rule: 'required', sequence: 1, tag: '', when: false }]);
    await app.close();
  });
});
