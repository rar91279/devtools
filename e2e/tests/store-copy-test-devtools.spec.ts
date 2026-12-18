import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Copy as test in the real DevTools Store tab: the clipboard write is captured, as in hide-secrets-devtools.spec.ts.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const STORE = `document.querySelector('#panel-store')`;
const labels = (panel: Cdp) => panel.eval<string[]>(`[...${STORE}.querySelectorAll('.store-label')].map((el) => el.textContent.trim())`);

async function copySecondAction(app: Page, port: string, url: string, button: string, label: string): Promise<string> {
  await app.goto(url);
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await panel.eval(`(${VM}.activeTab = 'store', true)`);
  await expect.poll(() => labels(panel), { timeout: 10000 }).toContain('@init');
  await app.locator(button).click();
  await app.locator(button).click();
  await expect.poll(() => labels(panel)).toEqual([label, label, '@init']);
  await panel.eval(`(navigator.clipboard.writeText = (text) => { window.__copied = text; return Promise.resolve(); }, true)`);
  await panel.eval(`(${STORE}.querySelectorAll('[role=option]')[0].click(), true)`);
  const openMore = `(() => { if (!${STORE}.querySelector('.store-copy-test')) ${STORE}.querySelector('more-menu button[aria-haspopup="menu"]')?.click(); return ${STORE}.querySelector('.store-copy-test')?.getAttribute('aria-disabled') ?? null; })()`;
  await expect.poll(() => panel.eval<string | null>(openMore)).toBe('false');
  await panel.eval(`(${STORE}.querySelector('.store-copy-test').click(), true)`);
  await expect.poll(() => panel.eval<string | null>('window.__copied ?? null')).not.toBeNull();
  const text = await panel.eval<string>('window.__copied');
  panel.close();
  return text;
}

test.describe('Copy an action as a test in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Aurelia 1 clipboard: the label, both states and the awaited action', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    const text = await copySecondAction(app, port, 'http://localhost:4175/', '.add-todo-btn', 'addTodo');
    expect(text.startsWith('// default action #2: addTodo\nconst before = {')).toBe(true);
    expect(text).toContain('"text": "Todo 1"');
    expect(text).toContain('"text": "Todo 2"');
    expect(text.endsWith('expect(await addTodo(before, "Todo 2")).toEqual(after);')).toBe(true);
  });

  test('Aurelia 2 clipboard: the label, both states, the action and the handler call', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    const text = await copySecondAction(app, port, baseURL!, '.store-add-btn', 'addItem');
    expect(text).toMatch(/^\/\/ \w+ action #2: addItem\nconst before = \{/);
    expect(text).toContain('const action = {\n  "type": "addItem",\n  "text": "item"\n};');
    expect(text.endsWith('expect(handler(before, action)).toEqual(after);')).toBe(true);
  });
});
