import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { connectSidebar, inspectInElements, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The Elements pane reaches containerless plain-note through its component search.
// Editing plain-note.createdAt through the date and time field in real DevTools: typed into a segment, pasted ISO text, Escape.

const js = JSON.stringify;
const PANEL = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ROW = (scope: string, name = 'createdAt') =>
  `[...document.querySelectorAll(${js(`${scope} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const FIELD = (scope: string) => `document.querySelector(${js(`${scope} input[type="datetime-local"]`)})`;
const START = '2026-12-07T10:00:00.000Z';

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 15000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${PANEL}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

async function press(cdp: Cdp, key: string, keyCode: number) {
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code: key, windowsVirtualKeyCode: keyCode });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: keyCode });
}

// Clicks the value at once, with no wait for the last save or Escape to settle, and expects the field to stay focused
async function open(cdp: Cdp, scope: string) {
  await expect.poll(() => cdp.eval<boolean>(`!!${ROW(scope)}?.querySelector('.property-value.editable')`), { timeout: 10000 }).toBe(true);
  await cdp.eval(`(${ROW(scope)}.querySelector('.property-value').scrollIntoViewIfNeeded(), ${ROW(scope)}.querySelector('.property-value').click(), true)`);
  await cdp.eval(`new Promise((r) => setTimeout(() => r(true), 300))`);
  expect(await cdp.eval<boolean>(`document.activeElement === ${FIELD(scope)}`)).toBe(true);
}

async function editDate(cdp: Cdp, scope: string, app: Page) {
  const shown = () => app.locator('.plain-note-date').textContent();
  const rowValue = () => cdp.eval<string>(`${ROW(scope)}?.querySelector('.property-value')?.textContent.trim()`);
  await expect.poll(rowValue, { timeout: 10000 }).toBe(`Date ${START}`);

  await open(cdp, scope);
  expect(await cdp.eval<string>(`document.querySelector(${js(`${scope} .date-zone`)}).textContent.trim()`)).toMatch(/^\(UTC([+-]\d+(:\d\d)?)?\)$/);
  expect(await cdp.eval<number>(`document.querySelector(${js(`${scope} .date-zone`)}).offsetWidth`)).toBeGreaterThan(0);
  expect(await cdp.eval<string>(`${FIELD(scope)}.title`)).toBe(`${START} (UTC)`);
  await press(cdp, 'ArrowUp', 38);
  await expect.poll(() => cdp.eval<string>(`${FIELD(scope)}.title`)).not.toBe(`${START} (UTC)`);
  await press(cdp, 'Escape', 27);
  await expect.poll(() => cdp.eval<boolean>(`!${FIELD(scope)}`)).toBe(true);
  expect(await shown()).toBe(START);
  expect(await rowValue()).toBe(`Date ${START}`);

  const typed = await save(cdp, scope, app, async () => {
    await press(cdp, 'ArrowUp', 38);
    return cdp.eval<string>(`new Date(${FIELD(scope)}.value).toISOString()`);
  });
  expect(typed).not.toBe(START);
  await expect.poll(rowValue).toBe(`Date ${typed}`);

  await save(cdp, scope, app, async () => {
    await cdp.eval(`(() => { const data = new DataTransfer(); data.setData('text', '2026-12-09T08:30:00.250Z'); ${FIELD(scope)}.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); return true; })()`);
    return '2026-12-09T08:30:00.250Z';
  });
  await expect.poll(rowValue).toBe('Date 2026-12-09T08:30:00.250Z');
}

async function save(cdp: Cdp, scope: string, app: Page, edit: () => Promise<string>): Promise<string> {
  await open(cdp, scope);
  const expected = await edit();
  await press(cdp, 'Enter', 13);
  await expect(app.locator('.plain-note-date')).toHaveText(expected, { timeout: 500 });
  return expected;
}

test.describe('Date editing in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`plain-note.createdAt is edited in the panel on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.plain-note-date')).toHaveText(START);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'plain-note');
      await editDate(panel, PANEL, app);
      panel.close();
    });

    test(`plain-note.text turned from null into a Date becomes a date row on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.plain-note-date')).toHaveText(START);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'plain-note');
      await expect.poll(() => app.evaluate(() => (window as any).$au0?.constructor?.name)).toBe('PlainNote');
      const textRow = (part: string) => panel.eval<string>(`${ROW(PANEL, 'text')}?.querySelector(${js(part)})?.textContent.trim()`);
      await app.evaluate(() => ((window as any).$au0.text = null));
      await expect.poll(() => textRow('.property-value'), { timeout: 10000 }).toBe('null');
      await app.evaluate((iso) => ((window as any).$au0.text = new Date(iso)), START);
      await expect.poll(() => textRow('.property-value'), { timeout: 10000 }).toBe(`Date ${START}`);
      await expect.poll(() => panel.eval<boolean>(`!!${ROW(PANEL, 'text')}?.querySelector('.property-value.editable')`)).toBe(true);
      await panel.eval(`(${ROW(PANEL, 'text')}.querySelector('.property-value').scrollIntoViewIfNeeded(), ${ROW(PANEL, 'text')}.querySelector('.property-value').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${FIELD(PANEL)}?.title`)).toBe(`${START} (UTC)`);
      panel.close();
    });
  }

  test('plain-note.createdAt is edited in the Elements pane on Aurelia 2', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('.plain-note-date')).toHaveText(START);
    const devtools = await inspectInElements(port, '.plain-note');
    const sidebar = await connectSidebar(port);
    await expect.poll(() => sidebar.eval<boolean>(`!!document.querySelector('component-search input')`), { timeout: 10000 }).toBe(true);
    await sidebar.eval(`(() => { const input = document.querySelector('component-search input'); input.focus(); input.value = 'plain'; input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await expect.poll(() => sidebar.eval<number>(`document.querySelectorAll('[role=option]').length`), { timeout: 10000 }).toBe(1);
    await sidebar.eval(`(document.querySelector('component-search input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })), true)`);
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('plain-note');
    await editDate(sidebar, 'inspector-view', app);
    sidebar.close();
    devtools.close();
  });
});
