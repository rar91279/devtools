import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Map entry values are edited in place; Map entries and Set items are added and deleted from More actions.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ROW_VALUES = `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row .property-value`)})].map((v) => v.textContent.trim())`;
/** The row whose name or value is exactly the text, or the row `offset` rows below it */
const ROW = (text: string, offset = 0) =>
  `(() => { const rows = [...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})]; const i = rows.findIndex((r) => [r.querySelector('.property-name')?.textContent.trim(), r.querySelector('.property-value')?.textContent.trim()].includes(${js(text)})); return i < 0 ? null : rows[i + ${offset}]; })()`;
const toggle = (panel: Cdp, name: string) => panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="Toggle ${name}"]`)}).click(), true)`);
const typeInto = (selector: string, text: string) =>
  `(() => { const input = document.querySelector(${js(selector)}); input.value = ${js(text)}; input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`;
const enterOn = (selector: string) => `(document.querySelector(${js(selector)}).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })), true)`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

async function rowShown(panel: Cdp, text: string, shown = true) {
  await expect.poll(() => panel.eval<string[]>(ROW_VALUES), { timeout: 3000 }).toEqual(shown ? expect.arrayContaining([text]) : expect.not.arrayContaining([text]));
}

async function chooseFromMenu(panel: Cdp, rowText: string, item: string) {
  await panel.eval(`(${ROW(rowText)}.querySelector('button[aria-label^="More actions for "]').click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!![...document.querySelectorAll('${INSPECTOR} [role=menuitem]')].find((b) => b.textContent.trim() === ${js(item)})`)).toBe(true);
  await panel.eval(`([...document.querySelectorAll('${INSPECTOR} [role=menuitem]')].find((b) => b.textContent.trim() === ${js(item)}).click(), true)`);
}

/** Opens the entry row and edits the value row under it */
async function editEntryValue(panel: Cdp, entryText: string, value: string) {
  await panel.eval(`(() => { const toggle = ${ROW(entryText)}.querySelector('button.disclosure'); if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click(); return true; })()`);
  await expect.poll(() => panel.eval<string>(`${ROW(entryText, 2)}?.querySelector('.property-name').textContent.trim()`)).toBe('value');
  await panel.eval(`(${ROW(entryText, 2)}.querySelector('.property-value.editable').click(), true)`);
  const editor = `${INSPECTOR} input[aria-label="Edit value"]`;
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(editor)})`)).toBe(true);
  await panel.eval(typeInto(editor, value));
  await panel.eval(enterOn(editor));
}

async function addEntry(panel: Cdp, collectionText: string, key: string | null, value: string) {
  await chooseFromMenu(panel, collectionText, key === null ? 'Add item' : 'Add entry');
  if (key !== null) await panel.eval(typeInto(`${INSPECTOR} input[aria-label="New entry key"]`, key));
  const field = `${INSPECTOR} input[aria-label="${key === null ? 'New item value' : 'New entry value'}"]`;
  await panel.eval(typeInto(field, value));
  await panel.eval(enterOn(field));
}

const chips = (app: Page, selector: string) => app.locator(selector).allTextContents();
const coreChips = (app: Page) => app.locator('.team').first().locator('.role-chip').allTextContents();

test.describe('Map and Set editing in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('teams[0].roleCounts: edit a value, add and delete an entry on Aurelia 2', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?scopes');
    await expect(app.locator('.add-role')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await select(panel, 'app');
    await toggle(panel, 'teams');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(`${INSPECTOR} button[aria-label="Toggle 0"]`)})`)).toBe(true);
    await toggle(panel, '0');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(`${INSPECTOR} button[aria-label="Toggle roleCounts"]`)})`)).toBe(true);
    await toggle(panel, 'roleCounts');
    await rowShown(panel, '"admin" => 1');

    await editEntryValue(panel, '"admin" => 1', '5');
    await expect.poll(() => coreChips(app)).toEqual(['admin (5)', 'user (3)']);
    await rowShown(panel, '"admin" => 5');

    await addEntry(panel, 'roleCounts', 'owner', '7');
    await expect.poll(() => coreChips(app)).toEqual(['admin (5)', 'user (3)', 'owner (7)']);
    await rowShown(panel, '"owner" => 7');

    await chooseFromMenu(panel, '"owner" => 7', 'Delete');
    await expect.poll(() => coreChips(app)).toEqual(['admin (5)', 'user (3)']);
    await rowShown(panel, '"owner" => 7', false);
    panel.close();
  });

  test('a Map and a Set on an Aurelia 1 page: edit, add and delete three times', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/collections?collections');
    await expect(app.locator('.add-role')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await select(panel, 'collections-page');
    await toggle(panel, 'roles');
    await toggle(panel, 'tags');
    await rowShown(panel, '"admin" => 1');

    let admin = 1;
    for (const n of [1, 2, 3]) {
      await editEntryValue(panel, `"admin" => ${admin}`, String(admin + 10));
      admin += 10;
      await expect.poll(() => chips(app, '.role')).toEqual([`admin: ${admin}`, 'user: 3']);
      await rowShown(panel, `"admin" => ${admin}`);

      await addEntry(panel, 'roles', `owner${n}`, String(n));
      await expect.poll(() => chips(app, '.role')).toEqual([`admin: ${admin}`, 'user: 3', `owner${n}: ${n}`]);
      await rowShown(panel, `"owner${n}" => ${n}`);
      await chooseFromMenu(panel, `"owner${n}" => ${n}`, 'Delete');
      await expect.poll(() => chips(app, '.role')).toEqual([`admin: ${admin}`, 'user: 3']);
      await rowShown(panel, `"owner${n}" => ${n}`, false);

      await addEntry(panel, 'tags', null, `blue${n}`);
      await expect.poll(() => chips(app, '.tag')).toEqual(['red', `blue${n}`]);
      await rowShown(panel, `"blue${n}"`);
      await chooseFromMenu(panel, `"blue${n}"`, 'Delete');
      await expect.poll(() => chips(app, '.tag')).toEqual(['red']);
      await rowShown(panel, `"blue${n}"`, false);
    }
    panel.close();
  });
});
