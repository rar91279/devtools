import { test, expect, type BrowserContext } from '@playwright/test';
import { devtoolsPage, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// inspectedWindow.eval returns by value: a nested BigInt or Symbol fails the whole answer and NaN arrives as null.
// The probe records what Chrome does; the component tests show the hook sends previews so the inspector still reads them.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ROW = (name: string) =>
  `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const VALUE = (name: string) => `${ROW(name)}?.querySelector('.property-value')?.textContent.trim() ?? null`;
const RESULT = `document.querySelector('${INSPECTOR} .expression-result .result-value')?.textContent.trim() ?? null`;

const COUNTER_VM: Record<number, string> = {
  2: `document.querySelector('counter').$au['au:resource:custom-element'].viewModel`,
  1: `document.querySelector('counter').au.controller.viewModel`,
};

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 15000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

async function evaluate(panel: Cdp, expression: string) {
  await panel.eval(`(() => { const h = [...document.querySelectorAll(${js(`${INSPECTOR} .section-header`)})].find((h) => h.textContent.includes('Evaluate')); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} .expression-input')`)).toBe(true);
  await panel.eval(`(() => { const input = document.querySelector('${INSPECTOR} .expression-input'); input.value = ${js(expression)}; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
}

test.describe('Values that cannot be returned by value in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('chrome fails a nested bigint and sends NaN as null', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('counter').first()).toBeVisible();
    const devtools = await devtoolsPage(port);
    const probe = (expression: string) =>
      devtools.eval<string>(`new Promise((r) => chrome.devtools.inspectedWindow.eval(${js(expression)}, (value, info) => r(JSON.stringify({ value, info }))))`);
    const answers = {
      bigint: await probe('({a:1n})'),
      nested: await probe('({b:{c:10n}})'),
      symbol: await probe('({s:Symbol("busy")})'),
      nan: await probe('({a:NaN, b:Infinity})'),
    };
    console.log('by-value probe', answers);
    expect(JSON.parse(answers.bigint).info).toBeTruthy();
    expect(JSON.parse(answers.nested).info).toBeTruthy();
    expect(JSON.parse(answers.nan).value).toEqual({ a: null, b: null });
    devtools.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`bigint, symbol and NaN fields and results read as previews on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      await app.evaluate(`Object.assign(${COUNTER_VM[version]}, { total: 10n, status: Symbol('busy'), progress: NaN, limit: -Infinity, nested: { c: 10n } })`);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');

      await select(panel, 'counter');
      await expect.poll(() => panel.eval<string>(VALUE('total')), { timeout: 5000 }).toBe('10n');
      expect(await panel.eval<string>(VALUE('status'))).toBe('Symbol(busy)');
      expect(await panel.eval<string>(VALUE('progress'))).toBe('NaN');
      expect(await panel.eval<string>(VALUE('limit'))).toBe('-Infinity');

      await evaluate(panel, '1n + 1n');
      await expect.poll(() => panel.eval<string>(RESULT)).toBe('2n');
      await evaluate(panel, '0 / 0');
      await expect.poll(() => panel.eval<string>(RESULT)).toBe('NaN');
      panel.close();
    });
  }
});
