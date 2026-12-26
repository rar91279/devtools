import { test, expect, type BrowserContext } from '@playwright/test';
import { connectSidebar, inspectInElements, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The Declared in line of a user-card projected into frame-box's au-slot, in real DevTools

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const PANE = 'sidebar-app inspector-view';
const ROWS = `[...document.querySelectorAll('#panel-components [role=treeitem]')]`;
// The name the inspector shows: an attribute row reads tag[name]
const nameOf = (row: string) => `${row}.querySelector('.node-name').textContent.trim().replace(/^.*\\[(.+)\\]$/, '$1')`;
const PROJECTED_CARD = `(() => { const rows = ${ROWS}; const frame = rows.findIndex((r) => ${nameOf('r')} === 'frame-box'); return frame < 0 ? null : rows.slice(frame).find((r) => ${nameOf('r')} === 'user-card'); })()`;
const ROW = (name: string) => `${ROWS}.find((r) => ${nameOf('r')} === ${js(name)})`;
const SELECTED_COMPONENT = `document.querySelector('#panel-components [role=treeitem][aria-selected="true"] .node-name')?.textContent.trim()`;
const declaredText = (scope: string) => `document.querySelector(${js(`${scope} .declared-in`)})?.textContent.replace(/\\s+/g, ' ').trim() ?? null`;
const declaredLink = (scope: string) => `document.querySelector(${js(`${scope} .declared-in button`)})`;

async function select(panel: Cdp, row: string, name: string) {
  await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
  await panel.eval(`(${row}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(SELECTED_COMPONENT)).toBe(name);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

test.describe('Declared in line in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Aurelia 2 slots page: the projected user-card is declared in app, the link selects app, frame-box shows no line', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?slots');
    await expect(app.locator('frame-box user-card')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, PROJECTED_CARD, 'user-card');
    await expect.poll(() => panel.eval<string>(declaredText(INSPECTOR))).toBe('Declared in app');
    expect(await panel.eval<string>(`${declaredLink(INSPECTOR)}.getAttribute('aria-label')`)).toBe('Select app in Components');
    await panel.eval(`(${declaredLink(INSPECTOR)}.click(), true)`);
    await expect.poll(() => panel.eval<string>(SELECTED_COMPONENT)).toBe('app');
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('app');

    await select(panel, ROW('frame-box'), 'frame-box');
    expect(await panel.eval<string | null>(declaredText(INSPECTOR))).toBeNull();
    await select(panel, ROW('user-card'), 'user-card');
    expect(await panel.eval<string | null>(declaredText(INSPECTOR))).toBeNull();
    panel.close();
  });

  test('Aurelia 2 Elements pane: the projected user-card is declared in app and the link shows app in the pane', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?slots');
    await expect(app.locator('frame-box user-card')).toBeVisible();
    const devtools = await inspectInElements(port, 'frame-box user-card');
    const sidebar = await connectSidebar(port);
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${PANE} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
    await expect.poll(() => sidebar.eval<string>(declaredText(PANE))).toBe('Declared in app');

    expect(await sidebar.eval<string>(`${declaredLink(PANE)}.getAttribute('aria-label')`)).toBe('Select app');
    await sidebar.eval(`(${declaredLink(PANE)}.click(), true)`);
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${PANE} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('app');
    devtools.close();
    sidebar.close();
  });

  test('Aurelia 1: no component shows a Declared in line', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(`${ROWS}.length`), { timeout: 15000 }).toBeGreaterThan(5);
    const count = await panel.eval<number>(`${ROWS}.length`);
    for (let i = 0; i < count; i++) {
      const row = `${ROWS}[${i}]`;
      await panel.eval(`(${row}.querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${row}.getAttribute('aria-selected')`)).toBe('true');
      await expect.poll(() => panel.eval<boolean>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim() === ${nameOf(row)}`)).toBe(true);
      expect(await panel.eval<string | null>(declaredText(INSPECTOR))).toBeNull();
    }
    panel.close();
  });
});
