import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { SELECTED_PANEL, frontend, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// The v2 fixture's Plugins card in the real DevTools panel: turned on from the home page, every plugin shows real content, and turning off hides the tab.

const js = JSON.stringify;
const HOME = 'http://localhost:4192/';
const TURN_ON = 'Turn on plugins (i18n, validation, dialog and the Cart page-API plugin)';
const TABS = `[...document.querySelectorAll('.panel-bar [role=tab]')].map((t) => t.textContent.trim())`;
const OPTIONS = `[...document.querySelectorAll('#panel-plugins [role=option] .timeline-title')].map((o) => o.textContent.trim())`;
const rowValue = (panel: Cdp, scope: string, name: string) =>
  panel.eval<string | undefined>(`[...document.querySelectorAll(${js(`${scope} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})?.querySelector('.property-value')?.textContent.trim()`);
const clickButton = (panel: Cdp, scope: string, label: string) =>
  panel.eval(`([...document.querySelectorAll(${js(`${scope} button`)})].find((b) => b.textContent.trim() === ${js(label)}).click(), true)`);
const showTab = (panel: Cdp, tab: string) => panel.eval(`([...document.querySelectorAll('.panel-bar [role=tab]')].find((t) => t.textContent.trim() === ${js(tab)}).click(), true)`);
const LOCALES = `[...document.querySelectorAll('#panel-i18n .i18n-locale option')].map((o) => o.value)`;
const setLocale = (panel: Cdp, locale: string) =>
  panel.eval(`(() => { const s = document.querySelector('#panel-i18n .i18n-locale select'); s.value = ${js(locale)}; s.dispatchEvent(new Event('change')); return true; })()`);
const i18nCells = (panel: Cdp) => panel.eval<string[]>(`[...document.querySelectorAll('#panel-i18n .i18n-missing-table tbody tr')].map((tr) => [...tr.children].slice(0, 4).map((td) => td.textContent.trim()).join(' | '))`);
const showView = (panel: Cdp, view: string) => panel.eval(`(document.querySelector('#panel-i18n #tab-${view}').click(), true)`);
const SELECTED_NODE = `(async () => {
  const UI = await import('./ui/legacy/legacy.js');
  const SDK = await import('./core/sdk/sdk.js');
  const node = UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode);
  return node ? node.localName() + '.' + node.getAttribute('class').split(' ')[0] : null;
})()`;
const ownTr = (app: Page) => app.evaluate(() => Object.hasOwn((window as any).__fixtureI18n, 'tr'));
const choose = (panel: Cdp, label: string) =>
  expect.poll(() => panel.eval<boolean>(`(() => { const option = [...document.querySelectorAll('#panel-plugins [role=option]')].find((o) => o.querySelector('.timeline-title').textContent.trim() === ${js(label)}); option?.click(); return !!option; })()`)).toBe(true);

const CHIPS = `[...document.querySelectorAll('.timeline-layers .layer-chip')].map((c) => c.textContent.replace('✓', '').trim())`;
const PLUGIN_ROWS = `[...document.querySelectorAll('#panel-timeline [role=option].layer-plugins')].map((o) => o.querySelector('.timeline-title').textContent.trim() + ' | ' + o.querySelector('.timeline-tag').textContent.trim())`;
const editValue = (panel: Cdp, name: string, value: string) =>
  panel.eval(`(async () => { const row = [...document.querySelectorAll('#panel-plugins .property-row')].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)}); row.querySelector('.property-value').click(); await new Promise((r) => setTimeout(r, 50)); const input = row.querySelector('.property-editor'); input.value = ${js(value)}; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);

async function turnOn(context: BrowserContext): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(HOME);
  await expect(app.locator('.plugins-off')).toHaveText(`Plugins are off. ${TURN_ON}`);
  await app.getByRole('link', { name: TURN_ON }).click();
  await expect(app).toHaveURL(new RegExp(`^${HOME}\\?plugins=?$`));
  await expect(app.locator('.plugins-on')).toHaveText('Plugins are on: i18n, validation, dialog, Cart. Open Forms to see validation. Turn off plugins');
  return app;
}

test.describe('Plugins tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('is absent while the home page says plugins are off', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(HOME);
    await expect(app.locator('.plugins-off')).toContainText('Plugins are off.');
    await expect(app.locator('.plugins-on')).toBeHidden();
    await expect(app.locator('.nav-forms')).toHaveCount(0);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(TABS), { timeout: 15000 }).toContain('Messaging');
    expect(await panel.eval<string[]>(TABS)).not.toContain('Plugins');
    panel.close();
  });

  test('lists Cart and Dialogs in Plugins and i18n in its tab after turning plugins on from the home page', async () => {
    const app = await turnOn(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    expect((await panel.eval<string[]>(TABS)).slice(-5)).toEqual(['Router', 'Store', 'i18n', 'Validation', 'Plugins']);
    await showTab(panel, 'Plugins');
    await expect.poll(() => panel.eval<string[]>(OPTIONS)).toEqual(['Cart', 'Dialogs']);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins .plugins-detail .detail-bar')?.textContent.replace(/\\s+/g, ' ').trim()`)).toBe('Cart 1.2.0, reported by the plugin');

    await expect.poll(() => rowValue(panel, '#panel-plugins', 'Items')).toBe('2');
    await clickButton(panel, '#panel-plugins', 'Add item');
    await expect.poll(() => rowValue(panel, '#panel-plugins', 'Items')).toBe('3');

    await showTab(panel, 'i18n');
    await expect.poll(() => panel.eval<string[]>(LOCALES)).toEqual(['en', 'de']);
    await setLocale(panel, 'de');
    await showTab(panel, 'Plugins');

    await app.locator('.nav-forms').click();
    await expect(app.locator('.forms-title')).toHaveText('Formulare');
    await choose(panel, 'Dialogs');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins .plugin-summary')?.textContent.trim()`)).toBe('No dialog is open.');
    await app.locator('.open-dialog').click();
    await expect(app.locator('.fixture-dialog')).toBeVisible();
    // no Refresh here and below: the shown Dialogs panel follows the page
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins table.plugin-table tbody td')?.textContent.trim()`)).toBe('fixture-dialog');
    await app.locator('.close-dialog').click();
    await expect(app.locator('.fixture-dialog')).toHaveCount(0);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins .plugin-summary')?.textContent.trim()`)).toBe('No dialog is open.');
    panel.close();
  });

  test('a plugin that registers again with an open panel shows its new data without Refresh', async () => {
    const app = await turnOn(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Plugins');
    const register = (items: number) => app.evaluate((n) => {
      window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register', {
        detail: { id: 'e2e-fresh', label: 'Fresh', api: 2, panel: () => ({ sections: [{ title: 'Fresh', rows: [{ label: 'Items', value: n }] }] }) },
      }));
    }, items);
    await register(3);
    await expect.poll(() => panel.eval<string[]>(OPTIONS)).toContain('Fresh');
    await choose(panel, 'Fresh');
    await expect.poll(() => rowValue(panel, '#panel-plugins', 'Items')).toBe('3');
    await register(27);
    await expect.poll(() => rowValue(panel, '#panel-plugins', 'Items'), { timeout: 2000 }).toBe('27');
    panel.close();
  });

  test('the component of an open dialog is reached by its name in Dialogs, Ctrl+K and the picker, and leaves the tree with the dialog', async () => {
    const app = await turnOn(context);
    await app.locator('.nav-forms').click();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const row = (name: string) => `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name')?.textContent.trim() === ${js(name)})`;
    const selected = (name: string) => panel.eval<string>(`${row(name)}?.getAttribute('aria-selected') ?? ''`);
    await expect.poll(() => panel.eval<boolean>(`!!${row('forms-page')}`), { timeout: 15000 }).toBe(true);
    await app.locator('.open-dialog').click();
    await expect.poll(() => panel.eval<string>(`${row('fixture-dialog')}?.getAttribute('aria-label') ?? ''`)).toBe('fixture-dialog, dialog');

    await showTab(panel, 'Plugins');
    await choose(panel, 'Dialogs');
    const link = `[...document.querySelectorAll('#panel-plugins table.plugin-table td button')].find((b) => b.title === 'Select fixture-dialog in Components')`;
    await expect.poll(() => panel.eval<string>(`${link}?.textContent.trim() ?? ''`)).toBe('fixture-dialog');
    await panel.eval(`(${link}.click(), true)`);
    await expect.poll(() => selected('fixture-dialog')).toBe('true');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`)).toBe('fixture-dialog');

    await panel.eval(`(${row('forms-page')}.click(), true)`);
    await expect.poll(() => selected('forms-page')).toBe('true');
    await panel.eval(`(document.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true })), true)`);
    const field = `document.querySelector('command-palette [role=combobox]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${field}`)).toBe(true);
    await panel.eval(`(() => { ${field}.value = 'fixture-dialog'; ${field}.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('command-palette [role=option][aria-selected=true] .palette-label')?.textContent.trim() ?? ''`)).toBe('fixture-dialog');
    await panel.eval(`(${field}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })), true)`);
    await expect.poll(() => selected('fixture-dialog')).toBe('true');

    await panel.eval(`(${row('forms-page')}.click(), true)`);
    await expect.poll(() => selected('forms-page')).toBe('true');
    await panel.eval(`(document.querySelector('button[aria-keyshortcuts="Alt+P"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('button[aria-keyshortcuts="Alt+P"]').getAttribute('aria-pressed')`)).toBe('true');
    const text = (await app.locator('.fixture-dialog').boundingBox())!;
    await app.mouse.move(text.x + 5, text.y + 5);
    await expect(app.locator('au-devtools-overlay')).toHaveAttribute('data-component', 'fixture-dialog');
    await app.mouse.click(text.x + 5, text.y + 5);
    await expect.poll(() => selected('fixture-dialog')).toBe('true');

    await app.locator('.close-dialog').click();
    await expect.poll(() => panel.eval<boolean>(`!!${row('fixture-dialog')}`)).toBe(false);
    panel.close();
  });

  test('shows the Validation section for the forms page, follows typing and hides the tab after turning plugins off', async () => {
    const app = await turnOn(context);
    await app.locator('.plugins-forms').click();
    await expect(app).toHaveURL(/\/forms\?plugins=?$/);
    await expect(app.locator('.forms-page')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const row = `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name')?.textContent.trim() === 'forms-page')`;
    await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(${row}.querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`)).toBe('forms-page');
    const header = `document.querySelector('#panel-components [data-section="plugin:au:validation"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${header}`)).toBe(true);
    await panel.eval(`(${row.replace("'forms-page'", "'nav-bar'")}.querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${header}`)).toBe(false);
    await panel.eval(`(${row}.querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${header}`)).toBe(true);
    await panel.eval(`(${header}.getAttribute('aria-expanded') === 'false' && ${header}.click(), true)`);
    const section = '#panel-components section.plugin-section';
    await expect.poll(() => panel.eval<string>(`document.querySelector('${section} .plugin-summary')?.textContent.trim() ?? ''`)).toBe('Not validated yet.');
    expect(await rowValue(panel, section, 'Errors')).toBeUndefined();
    await clickButton(panel, section, 'Validate now');
    await expect.poll(() => rowValue(panel, section, 'Errors')).toBe('1');

    await app.locator('.forms-name').fill('Ann');
    await app.locator('.forms-name').blur();
    await expect.poll(() => rowValue(panel, section, 'Errors'), { timeout: 5000 }).toBe('0');
    expect(await panel.eval<string>(`${header}.getAttribute('aria-expanded')`)).toBe('true');

    await app.getByRole('link', { name: 'Turn off plugins' }).click();
    await expect(app).toHaveURL(HOME);
    await expect(app.locator('.plugins-off')).toBeVisible();
    await expect.poll(() => panel.eval<string[]>(TABS), { timeout: 15000 }).toContain('Messaging');
    await expect.poll(() => panel.eval<string[]>(TABS)).not.toContain('Plugins');
    expect(await panel.eval<string[]>(TABS)).not.toContain('i18n');
    expect(await panel.eval<string[]>(TABS)).not.toContain('Validation');
    panel.close();
  });

  test('closes the open dialog and records a missing translation key in the i18n tab, restored on Stop and when DevTools closes', async () => {
    const app = await turnOn(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'i18n');
    await showView(panel, 'missing');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-i18n .i18n-missing-empty')?.textContent.trim()`)).toBe('Record to list keys the page asks for and does not find. Keys missing from the catalog are in Keys.');
    await clickButton(panel, '#panel-i18n', 'Record');
    await expect.poll(() => ownTr(app)).toBe(true);
    await app.locator('.nav-forms').click();
    await expect(app.locator('.forms-name')).toHaveAttribute('title', 'forms.nameHint');
    await expect.poll(() => i18nCells(panel)).toContain('forms.nameHint | translation | en | missing');
    await clickButton(panel, '#panel-i18n', 'Stop');
    await expect.poll(() => ownTr(app)).toBe(false);
    await showTab(panel, 'Plugins');

    await expect.poll(() => panel.eval<string[]>(OPTIONS)).toEqual(['Cart', 'Dialogs']);
    await choose(panel, 'Dialogs');
    await app.locator('.open-dialog').click();
    await expect(app.locator('.fixture-dialog')).toBeVisible();
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins table.plugin-table tbody td')?.textContent.trim()`)).toBe('fixture-dialog');
    expect(await panel.eval<boolean>(`!document.querySelector('#panel-plugins select[aria-label="Close dialog"]')`)).toBe(true);
    await clickButton(panel, '#panel-plugins', 'Close dialog');
    await expect(app.locator('.fixture-dialog')).toHaveCount(0);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins .plugin-summary')?.textContent.trim()`)).toBe('No dialog is open.');

    await showTab(panel, 'i18n');
    await showView(panel, 'missing');
    await clickButton(panel, '#panel-i18n', 'Record');
    await expect.poll(() => ownTr(app)).toBe(true);
    const devtools = (await targets(port)).find((t) => t.url.startsWith('devtools://')) as unknown as { id: string };
    await fetch(`http://127.0.0.1:${port}/json/close/${devtools.id}`);
    await expect.poll(() => ownTr(app), { timeout: 10000 }).toBe(false);
  });

  test('lists where forms.nameHint is used on the forms page and Reveal in Elements selects the input', async () => {
    const app = await turnOn(context);
    await app.locator('.nav-forms').click();
    await expect(app.locator('.forms-page')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'i18n');
    const KEY = `[...document.querySelectorAll('#panel-i18n .i18n-key')].find((b) => b.textContent.trim() === 'forms.nameHint')`;
    await expect.poll(() => panel.eval<boolean>(`!!${KEY}`)).toBe(true);
    await panel.eval(`(${KEY}.click(), true)`);
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('#panel-i18n .i18n-use')].map((u) => u.textContent.trim())`)).toEqual(['input.forms-name [title]']);
    await panel.eval(`(document.querySelector('#panel-i18n .i18n-uses .nav-elements').click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('elements');
    await expect.poll(() => devtools.eval<string>(SELECTED_NODE)).toBe('input.forms-name');
    devtools.close();
    panel.close();
  });

  test('lists the error of a field the user leaves empty without Refresh, drops it when the field is valid, and shows the value of each error, also of an @observable field', async () => {
    const app = await turnOn(context);
    await app.locator('.nav-forms').click();
    await expect(app.locator('.forms-page')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Validation');
    const errors = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-validation .validation-errors tbody tr')].map((tr) => tr.children[0].textContent.trim() + ' | ' + tr.children[2].textContent.trim())`);
    const noErrors = () => panel.eval<string | undefined>(`document.querySelector('#panel-validation .validation-no-errors')?.textContent.trim()`);
    const count = () => panel.eval<string | undefined>(`document.querySelector('#panel-validation .section[aria-label="Errors"] .section-count')?.textContent.trim()`);
    await expect.poll(noErrors).toBe('Not validated yet.');
    expect(await app.evaluate(() => typeof Object.getOwnPropertyDescriptor((document.querySelector('forms-page') as any).$au['au:resource:custom-element'].viewModel, 'name')?.get)).toBe('function');
    expect(await count()).toBeUndefined();
    expect(await panel.eval<string[]>(`[...document.querySelectorAll('#panel-validation .validation-fields thead th')].map((th) => th.textContent.trim())`)).toEqual(['Property', 'Element', 'Trigger', 'Rules', 'Elements']);
    // dispatched: the page fires no focusout of its own while DevTools has the window focus
    await app.locator('.forms-name').dispatchEvent('focusout');
    await expect.poll(errors).toEqual(['name | ""']);
    await app.locator('.forms-name').fill('Ann');
    await app.locator('.forms-name').dispatchEvent('focusout');
    await expect.poll(noErrors).toBe('No errors.');
    await clickButton(panel, '#panel-validation', 'Reset');
    await expect.poll(noErrors).toBe('Not validated yet.');
    expect(await count()).toBeUndefined();
    await app.evaluate(() => {
      const vm = (document.querySelector('forms-page') as any).$au['au:resource:custom-element'].viewModel;
      vm.name = 'not-an-email';
      vm.password = 'hunter2';
      vm.validation.addError('Not an e-mail.', vm, 'name');
      vm.validation.addError('Too short.', vm, 'password');
    });
    await expect.poll(errors).toEqual(['name | "not-an-email"', 'password | [hidden]']);
    panel.close();
  });

  test('Reveal in Elements on the Validation tab field selects the forms-page input', async () => {
    const app = await turnOn(context);
    await app.locator('.nav-forms').click();
    await expect(app.locator('.forms-page')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Validation');
    const REVEAL = `document.querySelector('#panel-validation .validation-fields .nav-elements')`;
    await expect.poll(() => panel.eval<boolean>(`!!${REVEAL}`)).toBe(true);
    await panel.eval(`(${REVEAL}.click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('elements');
    await expect.poll(() => devtools.eval<string>(SELECTED_NODE)).toBe('input.forms-name');
    devtools.close();
    panel.close();
  });

  test('Cart: Items is editable, a refused value says why, and Add item records a Plugins row only while the chip is on', async () => {
    await turnOn(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Plugins');
    await expect.poll(() => rowValue(panel, '#panel-plugins', 'Items')).toBe('2');
    await editValue(panel, 'Items', '7');
    await expect.poll(() => rowValue(panel, '#panel-plugins', 'Items')).toBe('7');
    // The refresh after the first edit can render the row again under the scripted editor and drop the keystroke; edit again then
    await expect(async () => {
      await editValue(panel, 'Items', '1.5');
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-plugins .plugin-edit-error')?.textContent.trim()`), { timeout: 2000 }).toBe('Could not set Items: Items must be a whole number');
    }).toPass({ timeout: 15000 });
    await expect.poll(() => rowValue(panel, '#panel-plugins', 'Items')).toBe('7');

    await showTab(panel, 'Timeline');
    await expect.poll(() => panel.eval<string[]>(CHIPS)).toEqual(['DOM events', 'Messages', 'Navigation', 'Errors', 'Warnings', 'Plugins', 'Store']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    await showTab(panel, 'Plugins');
    await clickButton(panel, '#panel-plugins', 'Add item');
    await expect.poll(() => rowValue(panel, '#panel-plugins', 'Items')).toBe('8');
    await showTab(panel, 'Timeline');
    await expect.poll(() => panel.eval<string[]>(PLUGIN_ROWS)).toEqual(['Item added | Cart']);

    await panel.eval(`([...document.querySelectorAll('.timeline-layers .layer-chip')].find((c) => c.textContent.includes('Plugins')).click(), true)`);
    await expect.poll(() => panel.eval<string>(`[...document.querySelectorAll('.timeline-layers .layer-chip')].find((c) => c.textContent.includes('Plugins')).getAttribute('aria-pressed')`)).toBe('false');
    await showTab(panel, 'Plugins');
    await clickButton(panel, '#panel-plugins', 'Add item');
    await expect.poll(() => rowValue(panel, '#panel-plugins', 'Items')).toBe('9');
    await showTab(panel, 'Timeline');
    await panel.eval(`([...document.querySelectorAll('.timeline-layers .layer-chip')].find((c) => c.textContent.includes('Plugins')).click(), true)`);
    await expect.poll(() => panel.eval<string[]>(PLUGIN_ROWS)).toEqual(['Item added | Cart']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    panel.close();
  });
  test('Locale rows on Aurelia 2: a locale change while recording adds one i18n row, none after Stop', async () => {
    const app = await turnOn(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Timeline');
    await expect.poll(() => panel.eval<string[]>(CHIPS)).toEqual(['DOM events', 'Messages', 'Navigation', 'Errors', 'Warnings', 'Plugins', 'Store']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    // the panel turns the rows on right after it evaluates the script
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginRowsOn?.() === true)).toBe(true);
    await app.evaluate(() => (window as any).__fixtureI18n.setLocale('de'));
    await expect.poll(() => panel.eval<string[]>(PLUGIN_ROWS)).toEqual(['Locale en → de | i18n']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]')`)).toBe(true);
    await app.evaluate(() => (window as any).__fixtureI18n.setLocale('en'));
    // a check that no row is added after Stop: nothing to wait for, so give a late row time to show
    await app.waitForTimeout(300);
    expect(await panel.eval<string[]>(PLUGIN_ROWS)).toEqual(['Locale en → de | i18n']);
    panel.close();
  });

  test('Validation rows on Aurelia 2: a validation run while recording adds one Validation row, none after Stop', async () => {
    const app = await turnOn(context);
    await app.locator('.plugins-forms').click();
    await expect(app.locator('.forms-page')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    // the panel turns the rows on right after it evaluates the script
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginRowsOn?.() === true)).toBe(true);
    await app.locator('.forms-validate').click();
    await expect.poll(() => panel.eval<string[]>(PLUGIN_ROWS)).toEqual(['Validated forms-page.validation | Validation']);
    await panel.eval(`(document.querySelector('#panel-timeline [role=option].layer-plugins').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .timeline-detail')?.innerText ?? ''`)).toMatch(/Rules\s*1\b[\s\S]*Errors\s*1\b/);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]')`)).toBe(true);
    await app.locator('.forms-validate').click();
    // a check that no row is added after Stop: nothing to wait for, so give a late row time to show
    await app.waitForTimeout(300);
    expect(await panel.eval<string[]>(PLUGIN_ROWS)).toEqual(['Validated forms-page.validation | Validation']);
    panel.close();
  });

  test('Form opened after Record on Aurelia 2: a controller created while recording adds its Validation row', async () => {
    const app = await turnOn(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    // the panel turns the rows on right after it evaluates the script
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginRowsOn?.() === true)).toBe(true);
    // an in-app navigation, so the forms page and its controller are created while recording
    await app.evaluate(() => {
      history.pushState(null, '', '/forms?plugins');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(app.locator('.forms-page')).toBeVisible();
    await app.locator('.forms-validate').click();
    await expect.poll(() => panel.eval<string[]>(PLUGIN_ROWS)).toEqual(['Validated forms-page.validation | Validation']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    panel.close();
  });

  test('Failed run on Aurelia 2: a validation run that rejects adds one Validation failed row', async () => {
    const app = await turnOn(context);
    await app.locator('.plugins-forms').click();
    await expect(app.locator('.forms-page')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(`${TABS}.at(-1)`), { timeout: 15000 }).toBe('Plugins');
    await showTab(panel, 'Timeline');
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]')`)).toBe(true);
    // the panel turns the rows on right after it evaluates the script
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginRowsOn?.() === true)).toBe(true);
    await app.evaluate(() => {
      (document.querySelector('forms-page') as any).$au['au:resource:custom-element'].viewModel.validation.validator.validate = () => Promise.reject(new Error('rule crashed'));
    });
    await app.locator('.forms-validate').click();
    await expect.poll(() => panel.eval<string[]>(PLUGIN_ROWS)).toEqual(['Validation failed: rule crashed | Validation']);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn[aria-pressed="true"]').click(), true)`);
    panel.close();
  });

  for (const [version, url] of [[2, `${HOME}?plugins`], [1, 'http://localhost:4175/plugin-demo?plugin']] as const) {
    test(`i18n and Plugins show no error during and after a reload on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string[]>(TABS), { timeout: 15000 }).toEqual(expect.arrayContaining(['i18n', 'Plugins']));
      await panel.eval(`(() => {
        window.__errors = [];
        new MutationObserver(() => document.querySelectorAll('#panel-i18n .notice-error, #panel-plugins .notice-error').forEach((n) => window.__errors.push(n.textContent.replace(/\\s+/g, ' ').trim())))
          .observe(document.body, { childList: true, subtree: true, characterData: true });
        return true;
      })()`);
      const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
      for (const [tab, read] of [['i18n', `${VM}.i18nTab.missing`], ['Plugins', `${VM}.pluginsTab.panels`]]) {
        await showTab(panel, tab);
        await expect.poll(() => panel.eval<boolean>(`!!(Array.isArray(${read}) ? ${read}.length : ${read})`)).toBe(true);
        for (let i = 0; i < 3; i++) {
          await panel.eval(`(window.__before = ${read}, true)`);
          await app.reload();
          await expect.poll(() => panel.eval<boolean>(`${read} !== window.__before`), { timeout: 15000 }).toBe(true);
        }
        expect(await panel.eval<string[]>(`window.__errors`)).toEqual([]);
        expect(await panel.eval<string | null>(`document.querySelector('.panel-bar [role=tab][aria-selected=true]')?.textContent.trim() ?? null`)).toBe(tab);
      }
      panel.close();
    });
  }
});
