import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, SOURCES_SELECTION, expectAppSource, frontend, launchWithDevTools, openInternals, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Open in Sources on Computed getters, Definition watch callbacks and Template listener methods, in real DevTools.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const BUTTON = (label: string) => `document.querySelector(${js(`${INSPECTOR} button[aria-label="${label}"]`)})`;
const EXPAND = (section: string) =>
  `(() => { const h = document.querySelector(${js(`${INSPECTOR} [data-section="${section}"]`)}); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`;
const COMPUTED_NAMES = `[...document.querySelectorAll(${js(`${INSPECTOR} .computed-row .property-name`)})].map((n) => n.textContent.trim())`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

async function openAndExpect(port: string, panel: Cdp, label: string, file: RegExp, line: RegExp) {
  await expect.poll(() => panel.eval<boolean>(`!!${BUTTON(label)}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${BUTTON(label)}.click(), true)`);
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
  await expectAppSource(devtools, file);
  await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION)).toMatch(line);
  devtools.close();
}

test.describe('Member sources in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url, file } of [
    { version: 2, url: 'http://localhost:4192/', file: /counter\.ts / },
    { version: 1, url: 'http://localhost:4175/', file: /counter\.js / },
  ]) {
    test(`Computed doubled and the increment listener open at their code on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'counter');
      await panel.eval(openInternals(INSPECTOR));
      await panel.eval(EXPAND('computed'));
      await openAndExpect(port, panel, 'Open doubled in Sources', file, /get doubled\(\)/);

      await panel.eval(EXPAND('template'));
      await openAndExpect(port, panel, 'Open increment in Sources', file, /increment\(\) \{/);
      panel.close();
    });
  }

  test('Computed getters with @computed that nothing reads open at their code on Aurelia 2', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/number?number');
    await expect(app.locator('.amount-text')).toHaveText('3');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await select(panel, 'number-page');
    await panel.eval(openInternals(INSPECTOR));
    await panel.eval(EXPAND('computed'));
    await openAndExpect(port, panel, 'Open half in Sources', /number-page\.ts /, /get half\(\)/);
    await openAndExpect(port, panel, 'Open squared in Sources', /number-page\.ts /, /get squared\(\)/);
    await expect(app.locator('.amount-text')).toHaveText('3');
    panel.close();
  });

  test('Definition › Watches lists value and opens its logValue callback on Aurelia 2', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await select(panel, 'counter');
    await panel.eval(openInternals(INSPECTOR));
    await panel.eval(EXPAND('definition'));
    const toggle = `document.querySelector(${js(`${INSPECTOR} .watches-toggle`)})`;
    await expect.poll(() => panel.eval<string>(`${toggle}?.textContent.replace(/\\s+/g, ' ').trim()`), { timeout: 10000 }).toBe('Watches: 1');
    await panel.eval(`(${toggle}.click(), true)`);
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll(${js(`${INSPECTOR} .watch-row`)})].map((r) => r.textContent.replace(/\\s+/g, ' ').trim())`)).toEqual(['value logValue()']);
    await openAndExpect(port, panel, 'Open watch callback logValue in Sources', /counter\.ts /, /logValue\(\) \{/);
    panel.close();
  });

  test('the property filter keeps Computed doubled by its name and hides it for a value text', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await select(panel, 'counter');
    await panel.eval(openInternals(INSPECTOR));
    await panel.eval(EXPAND('computed'));
    await expect.poll(() => panel.eval<string[]>(COMPUTED_NAMES), { timeout: 10000 }).toEqual(['doubled']);
    const filter = (text: string) =>
      panel.eval(`(() => { const i = document.querySelector(${js(`${INSPECTOR} .property-filter input`)}); i.value = ${js(text)}; i.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await filter('doub');
    await expect.poll(() => panel.eval<string[]>(COMPUTED_NAMES)).toEqual(['doubled']);
    await filter('Count');
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll(${js(`${INSPECTOR} .property-row .property-name`)})].map((n) => n.textContent.trim())`)).toContain('label');
    expect(await panel.eval<string[]>(COMPUTED_NAMES)).toEqual([]);
    panel.close();
  });
});
