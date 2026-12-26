import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { SELECTED_PANEL, frontend, launchWithDevTools, realKey, showPanel, type Cdp } from '../helpers/devtools-cdp';

// getEventListeners and queryObjects are DevTools Command Line API functions, so only real DevTools has them

const V1_URL = 'http://localhost:4175/';
const js = JSON.stringify;
const showTab = (panel: Cdp, tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${js(tab)}).click(), true)`);
const button = (panel: Cdp, name: string) => panel.eval(`([...document.querySelectorAll('#panel-memory .memory-toolbar button')].find((b) => b.textContent.trim() === ${js(name)}).click(), true)`);
const headers = (panel: Cdp) => panel.eval<string[]>(`[...document.querySelectorAll('#panel-memory thead th')].map((th) => th.textContent.trim())`);
const row = (panel: Cdp, label: string) => panel.eval<string[] | null>(`(() => {
  const tr = [...document.querySelectorAll('#panel-memory tbody tr')].find((r) => r.querySelector('th').textContent.trim() === ${js(label)});
  return tr ? [...tr.querySelectorAll('td')].map((td) => td.textContent.trim()) : null;
})()`);
const announced = (panel: Cdp) => panel.eval<string>(`document.querySelector('[role=status][aria-live]').textContent.trim()`);
const consoleCount = (devtools: Cdp) => devtools.eval<number>(`(async () => (await import('./core/sdk/sdk.js')).ConsoleModel.ConsoleModel.allMessagesUnordered().length)()`);

test.describe('Memory tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function openMemory(url: string): Promise<{ app: Page; panel: Cdp }> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && [...document.querySelectorAll('[role=tab]')].some((t) => t.textContent.trim() === 'Memory')`), { timeout: 15000 }).toBe(true);
    await showTab(panel, 'Memory');
    return { app, panel };
  }

  async function takeSnapshot(panel: Cdp, n: number) {
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-memory .memory-toolbar button:not([disabled])')`)).toBe(true);
    await button(panel, 'Take snapshot');
    await expect.poll(() => announced(panel)).toBe(`Snapshot ${n} taken`);
  }

  test('one more user-card and one more window listener show +1', async ({ baseURL }) => {
    const { app, panel } = await openMemory(`${baseURL}/`);
    await expect(app.locator('user-card').first()).toBeVisible();
    await takeSnapshot(panel, 1);
    await app.click('.add-user-btn');
    await app.evaluate(() => window.addEventListener('resize', () => {}));
    await takeSnapshot(panel, 2);
    expect(await headers(panel)).toEqual(['Measure', 'Snapshot 1', 'Snapshot 2', 'Change']);
    expect((await row(panel, 'Components'))![2]).toBe('+1');
    expect((await row(panel, 'Window and document listeners'))![2]).toBe('+1');
    expect(await panel.eval<string>(`document.querySelector('#panel-memory .memory-summary').textContent.trim()`)).toMatch(/^Since snapshot 1: \+1 component \(user-card \+1\)/);
    expect(await panel.eval<string | null>(`document.querySelector('#panel-memory .memory-summary button')?.getAttribute('title') ?? null`)).toBe('Search user-card in Components');
    expect(await panel.eval<boolean>(`[...document.querySelectorAll('#panel-memory tbody tr')].every((tr) => tr.classList.contains('memory-unchanged') === (tr.querySelector('.memory-change').textContent.trim() === '–'))`)).toBe(true);
    expect((await row(panel, 'DOM nodes'))![0]).toMatch(/^[\d,]+$/);
    expect(await row(panel, 'Page memory')).toBeNull();
    expect(await panel.eval<boolean>(`!!document.querySelector('#panel-memory .memory-not-isolated') || document.querySelector('#panel-memory').textContent.includes('cross-origin isolated')`)).toBe(false);
    panel.close();
  });

  test('the Columns button sits at the right end of the header row, clear of Measure', async ({ baseURL }) => {
    const { panel } = await openMemory(`${baseURL}/`);
    await takeSnapshot(panel, 1);
    await takeSnapshot(panel, 2);
    const place = await panel.eval<{ rowRight: number; buttonRight: number; buttonLeft: number; measureRight: number; overlapsRow: boolean }>(`(() => {
      const row = document.querySelector('#panel-memory thead tr').getBoundingClientRect();
      const button = document.querySelector('#panel-memory .column-menu-btn').getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('#panel-memory .memory-measure').firstChild);
      const measure = range.getBoundingClientRect();
      return { rowRight: row.right, buttonRight: button.right, buttonLeft: button.left, measureRight: measure.right, overlapsRow: button.top < row.bottom && button.bottom > row.top };
    })()`);
    expect(Math.abs(place.rowRight - place.buttonRight)).toBeLessThanOrEqual(8);
    expect(place.overlapsRow).toBe(true);
    expect(place.buttonLeft).toBeGreaterThan(place.measureRight);
    panel.close();
  });

  test('a cross-origin isolated page shows the Page memory row measured by Chrome', async ({ baseURL }) => {
    const { app, panel } = await openMemory(`${baseURL}/?isolated`);
    expect(await app.evaluate(() => crossOriginIsolated)).toBe(true);
    await takeSnapshot(panel, 1);
    await expect.poll(async () => (await row(panel, 'Page memory'))?.[0], { timeout: 25000 }).toMatch(/^\d+\.\d MB \(measured by Chrome\)$/);
    expect(await panel.eval<string>(`[...document.querySelectorAll('#panel-memory tbody th')].find((th) => th.textContent.trim() === 'Page memory').title`)).toBe('');
    panel.close();
  });

  test('Collect garbage adds one Console message and keeps the Aurelia panel shown', async ({ baseURL }) => {
    const { panel } = await openMemory(`${baseURL}/`);
    const devtools = await frontend(port);
    const names = `[...document.querySelectorAll('#panel-memory .memory-toolbar button')].map((b) => b.getAttribute('aria-label') ?? b.textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(names)).toEqual(['Check for leaks', 'Record creations', 'Clear', 'Take snapshot', 'More actions']);
    await panel.eval(`(document.querySelector('#panel-memory .memory-toolbar [aria-label="More actions"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-memory .memory-toolbar [role="menuitem"]')?.title ?? ''`)).toBe(
      'Runs a full garbage collection. It may print an empty list in the Console.'
    );
    const before = await consoleCount(devtools);
    await button(panel, 'Collect garbage');
    await expect.poll(() => announced(panel)).toBe('Garbage collected');
    await expect.poll(() => consoleCount(devtools)).toBe(before + 1);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();
    panel.close();
  });

  test('Aurelia 1 counts one more user-card as +1 with no Aurelia 2 line', async () => {
    const { app, panel } = await openMemory(V1_URL);
    await expect(app.locator('user-card').first()).toBeVisible();
    await takeSnapshot(panel, 1);
    await app.click('.add-user-btn');
    await takeSnapshot(panel, 2);
    expect((await row(panel, 'Components'))![2]).toBe('+1');
    for (const label of ['Views', 'Bindings', 'Message subscribers', 'Signal subscribers', 'DOM nodes']) {
      expect((await row(panel, label))![1]).toMatch(/^[1-9][\d,]*$/);
    }
    expect(await panel.eval<string>(`document.querySelector('#panel-memory').textContent`)).not.toContain('Aurelia 2');
    panel.close();
  });

  test('Ctrl+E records creations and stops, before the DevTools keyboard forwarder', async ({ baseURL }) => {
    const { app, panel } = await openMemory(`${baseURL}/`);
    await expect(app.locator('user-card').first()).toBeVisible();
    const record = `document.querySelector('#panel-memory .memory-record-btn')`;
    await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
    await realKey(panel, 'KeyE', 'e', 2, { target: record });
    await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('true');
    await realKey(panel, 'KeyE', 'e', 2, { target: record });
    await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`), { timeout: 10000 }).toBe('false');
    panel.close();
  });
});
