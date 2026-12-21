import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

const NAMES = `[...document.querySelectorAll('#component-tree [role=treeitem] .node-name')].map((n) => n.textContent.trim())`;
const ROW = (name: string) => `[...document.querySelectorAll('#component-tree [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${JSON.stringify(name)})`;
const EVALUATE = `[...document.querySelectorAll('#panel-components inspector-view .section-header')].find((h) => h.querySelector('.section-title')?.textContent.trim() === 'Evaluate')`;
const INPUT = `document.querySelector('#panel-components .expression-input')`;
const OPTIONS = `[...document.querySelectorAll('#evaluate-completions [role=option]')].filter(() => document.querySelector('#evaluate-completions').offsetParent).map((o) => o.querySelector('.result-kind').textContent + ' ' + o.querySelector('.result-name').textContent)`;
const type = (text: string) => `(() => { const input = ${INPUT}; input.focus(); input.value = ${JSON.stringify(text)}; input.dispatchEvent(new Event('input')); return true; })()`;
const key = (name: string) => `(${INPUT}.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(name)}, bubbles: true })), true)`;

test.describe('Evaluate completion in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('lists members after this. and after a nested path, and Tab inserts one', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(NAMES), { timeout: 15000 }).toContain('app');
    await panel.eval(`(${ROW('app')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`)).toBe('app');
    await panel.eval(`(() => { const h = ${EVALUATE}; if (h.getAttribute('aria-expanded') === 'false') h.click(); return true; })()`);

    await panel.eval(type('this.'));
    await expect.poll(() => panel.eval<string[]>(OPTIONS)).toContain('property users');
    expect(await panel.eval<string>(`${INPUT}.getAttribute('aria-expanded')`)).toBe('true');

    await panel.eval(type('this.users.le'));
    await expect.poll(() => panel.eval<string[]>(OPTIONS)).toEqual(['property length']);
    await panel.eval(key('Tab'));
    expect(await panel.eval<string>(`${INPUT}.value`)).toBe('this.users.length');
    await panel.eval(key('Enter'));
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components .evaluate .result-value')?.textContent.trim()`)).toBe('2');

    await panel.eval(type('this.users.ma'));
    await expect.poll(() => panel.eval<string[]>(OPTIONS)).toContain('method map');
    panel.close();
  });
});
