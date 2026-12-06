import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// inspectedWindow.reload({ injectedScript }) only exists in real DevTools, so this cannot run on the bridged panel.

const V1_URL = 'http://localhost:4175/';
const js = JSON.stringify;
const showTab = (panel: Cdp, tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${js(tab)}).click(), true)`);
const options = (panel: Cdp) => panel.eval<string[]>(`[...document.querySelectorAll('#panel-timeline [role=option]')].map((o) => o.textContent.replace(/\\s+/g, ' ').trim())`);
const recordPressed = (panel: Cdp) => panel.eval<string>(`document.querySelector('#panel-timeline .record-btn').getAttribute('aria-pressed')`);
const reloadButton = (panel: Cdp) => panel.eval(`(document.querySelector('#panel-timeline button[aria-label="Reload and record"]').click(), true)`);

async function press(cdp: Cdp, modifiers: number, code: string, key: string, keyCode: number) {
  for (const type of ['rawKeyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type, modifiers, code, key, windowsVirtualKeyCode: keyCode });
}

test.describe('Reload and record in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function openTimeline(url: string): Promise<Cdp> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await showTab(panel, 'Timeline');
    await expect.poll(() => recordPressed(panel)).toBe('false');
    return panel;
  }

  test('Aurelia 2: records the root activate and the first navigation without pressing Record', async ({ baseURL }) => {
    const panel = await openTimeline(`${baseURL}/users/2`);
    await reloadButton(panel);
    await expect.poll(async () => (await options(panel)).join('\n'), { timeout: 15000 }).toMatch(/Lifecycle activate .*app$/m);
    const rows = await options(panel);
    expect(rows.join('\n')).toMatch(/Navigation navigation-start/);
    expect(rows.join('\n')).toMatch(/Navigation navigation-end/);
    expect(rows.filter((row) => row.includes('page load'))).toHaveLength(0);
    expect(rows.findIndex((row) => /activate .*app$/.test(row))).toBeLessThan(rows.findIndex((row) => /navigation-end/.test(row)));
    expect(await recordPressed(panel)).toBe('true');
    expect(await context.pages()[0].evaluate(() => Object.getOwnPropertyDescriptor(Node.prototype, '$au'))).toBeUndefined();

    await showTab(panel, 'Store');
    const labels = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`);
    await expect.poll(async () => (await labels()).at(-1), { timeout: 10000 }).toBeTruthy();
    expect((await labels()).at(-1)).not.toBe('@attached');
    panel.close();
  });

  test('Ctrl+Shift+E reloads and records and DevTools stays on the Aurelia panel', async ({ baseURL }) => {
    const panel = await openTimeline(`${baseURL}/`);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn').focus(), true)`);
    await press(panel, 2 | 8, 'KeyE', 'E', 69);
    await expect.poll(async () => (await options(panel)).join('\n'), { timeout: 15000 }).toMatch(/Lifecycle activate .*app$/m);
    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();
    panel.close();
  });

  test('Aurelia 1: records the initial route without pressing Record', async () => {
    const panel = await openTimeline(V1_URL);
    await reloadButton(panel);
    await expect.poll(async () => (await options(panel)).join('\n'), { timeout: 15000 }).toMatch(/Navigation page load \//);
    expect(await recordPressed(panel)).toBe('true');
    panel.close();
  });
});
