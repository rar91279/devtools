import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Ctrl+[ / Ctrl+] belong to DevTools panel switching; the panel cycles its own tabs with Alt+[ / Alt+] by physical key.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const SELECTED = (id: string) => `document.querySelector('#tab-${id}').getAttribute('aria-selected')`;
const settle = () => new Promise((resolve) => setTimeout(resolve, 500));

async function press(panel: Cdp, modifiers: number, code: string, key: string, keyCode: number) {
  for (const type of ['rawKeyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, modifiers, code, key, windowsVirtualKeyCode: keyCode });
}

test.describe('Panel tab shortcuts in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function openStoreTab(baseURL: string | undefined): Promise<Cdp> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    // The narrow headless panel moves later tabs into the overflow menu until Store is active, so focus once its tab shows
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => panel.eval<boolean>(`(() => { const tab = document.querySelector('#tab-store'); tab.focus(); return document.activeElement === tab; })()`)).toBe(true);
    return panel;
  }

  test('Alt+] and Alt+[ cycle panel tabs and DevTools stays on the Aurelia panel', async ({ baseURL }) => {
    const panel = await openStoreTab(baseURL);
    await press(panel, 1, 'BracketRight', ']', 221);
    await expect.poll(() => panel.eval<string>(SELECTED('messaging'))).toBe('true');
    await press(panel, 1, 'BracketLeft', '[', 219);
    await expect.poll(() => panel.eval<string>(SELECTED('store'))).toBe('true');
    await settle();
    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();
    panel.close();
  });

  test('on a de-DE layout Alt++ and Alt+Ü (the physical bracket keys) cycle panel tabs', async ({ baseURL }) => {
    const panel = await openStoreTab(baseURL);
    await press(panel, 1, 'BracketRight', '+', 187);
    await expect.poll(() => panel.eval<string>(SELECTED('messaging'))).toBe('true');
    await press(panel, 1, 'BracketLeft', 'ü', 186);
    await expect.poll(() => panel.eval<string>(SELECTED('store'))).toBe('true');
    panel.close();
  });

  test('Ctrl+] in the Aurelia panel switches the DevTools panel', async ({ baseURL }) => {
    const panel = await openStoreTab(baseURL);
    await press(panel, 2, 'BracketRight', ']', 221);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).not.toMatch(/Aurelia$/);
    expect(await panel.eval<string>(SELECTED('store'))).toBe('true');
    devtools.close();
    panel.close();
  });
});
