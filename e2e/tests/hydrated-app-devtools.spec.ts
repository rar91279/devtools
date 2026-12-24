import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openInternals, showPanel } from '../helpers/devtools-cdp';

// An app made by Aurelia.hydrate() (no start(), no $aurelia, no au-started) on the Aurelia 2 fixture's hydrate.html; Aurelia 1 has no hydrate.

const js = JSON.stringify;
const HYDRATE_URL = 'http://localhost:4192/hydrate.html';
const INSPECTOR = '#panel-components inspector-view';
const NAMES = `[...document.querySelectorAll('#panel-components [role=treeitem] .node-name')].map((n) => n.textContent.trim())`;
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ROW = (name: string) =>
  `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const HEADERS = `[...document.querySelectorAll('#panel-overview .overview-app .overview-header')].map((h) => h.textContent.replace(/\\s+/g, ' ').trim())`;

test.describe('Hydrated app in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function open(url: string, tab?: string) {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    return { app, panel: await showPanel(port, 'Aurelia', '/panel.html', tab ? { tab } : {}) };
  }

  test('hydrated app shows in Components and edits', async () => {
    const { app, panel } = await open(HYDRATE_URL);
    await expect(app.locator('ssr-app .ssr-count')).toHaveText('Count: 3');
    await app.locator('ssr-app .ssr-add').click();
    await expect(app.locator('ssr-app .ssr-count')).toHaveText('Count: 4');
    await expect.poll(() => panel.eval<string[]>(NAMES), { timeout: 15000 }).toEqual(expect.arrayContaining(['ssr-app', 'ssr-child']));

    const id = await panel.eval<string>(COMPONENT_ID('ssr-app'));
    await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('ssr-app');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('count')}?.querySelector('.property-value.editable')`)).toBe(true);
    await panel.eval(`(${ROW('count')}.querySelector('.property-value').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} .property-editor')`)).toBe(true);
    await panel.eval(`(() => { const input = document.querySelector('${INSPECTOR} .property-editor'); input.value = '42'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
    await expect(app.locator('ssr-app .ssr-count')).toHaveText('Count: 42');
    panel.close();
  });

  test('Hydrated child in Chrome reads Server HTML: Adopted in Definition', async () => {
    const { panel } = await open(HYDRATE_URL);
    await expect.poll(() => panel.eval<string[]>(NAMES), { timeout: 15000 }).toEqual(expect.arrayContaining(['ssr-child']));
    const id = await panel.eval<string>(COMPONENT_ID('ssr-child'));
    await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('ssr-child');
    await panel.eval(openInternals(INSPECTOR));
    await panel.eval(`(() => { const h = document.querySelector(${js(`${INSPECTOR} [data-section="definition"]`)}); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    const rows = `[...document.querySelectorAll(${js(`${INSPECTOR} .definition-row`)})].map((r) => r.textContent.replace(/\\s+/g, ' ').trim())`;
    await expect.poll(() => panel.eval<string[]>(rows)).toEqual(expect.arrayContaining(['Shadow DOM: none', 'Server HTML: Adopted']));
    panel.close();
  });

  test('hydrated app reads Hydrated in the Overview', async () => {
    const { panel } = await open(HYDRATE_URL, 'overview');
    await expect.poll(() => panel.eval<string[]>(HEADERS), { timeout: 15000 }).toEqual(['ssr-app Hydrated Aurelia 2']);
    panel.close();

    const started = await open('http://localhost:4192/', 'overview');
    // The same tab navigates, so the hydrate page card shows until the new page is read
    await expect.poll(() => started.panel.eval<string[]>(HEADERS), { timeout: 15000 }).toEqual([expect.not.stringContaining('ssr-app')]);
    expect((await started.panel.eval<string[]>(HEADERS)).join(' ')).not.toContain('Hydrated');
    started.panel.close();
  });
});
