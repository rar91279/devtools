import { test, expect, type BrowserContext } from '@playwright/test';
import { waitForRow } from '../helpers/row-wait';
import { SELECTED_PANEL, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Ctrl+K reaches the Aurelia panel in real DevTools (no DevTools command takes it) and opens "Run a command".

const V1_URL = 'http://localhost:4175/';
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const SELECTED = (id: string) => `document.querySelector('#tab-${id}').getAttribute('aria-selected')`;
const SELECTED_ROW = `document.querySelector('#panel-components [role=treeitem][aria-selected=true] .node-name')?.textContent.trim() ?? ''`;
const INSPECTED = `document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim() ?? ''`;

async function ctrlKey(panel: Cdp, code: string, key: string) {
  const keyCode = key.toUpperCase().charCodeAt(0);
  for (const type of ['rawKeyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, modifiers: 2, code, key, windowsVirtualKeyCode: keyCode });
}

async function key(panel: Cdp, code: string, keyName: string, keyCode: number) {
  for (const type of ['rawKeyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, code, key: keyName, windowsVirtualKeyCode: keyCode });
}

for (const fixture of [{ name: 'Aurelia 2', url: '/' }, { name: 'Aurelia 1', url: V1_URL }]) {
  test.describe(`Command palette in real DevTools (${fixture.name})`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    async function openTimeline(baseURL: string | undefined): Promise<Cdp> {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(fixture.url.startsWith('http') ? fixture.url : `${baseURL}${fixture.url}`);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
      await waitForRow(panel, 'counter');
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      await expect.poll(() => panel.eval<string>(SELECTED('timeline'))).toBe('true');
      await expect.poll(() => panel.eval<boolean>(`(() => { const tab = document.querySelector('#tab-timeline'); tab.focus(); return document.activeElement === tab; })()`)).toBe(true);
      return panel;
    }

    test('Ctrl+K reaches the panel and DevTools keeps the Aurelia panel shown', async ({ baseURL }) => {
      const panel = await openTimeline(baseURL);
      await panel.eval(`(window.__seenCtrlK = false, window.addEventListener('keydown', (e) => { if (e.ctrlKey && e.key === 'k') window.__seenCtrlK = true; }, true), true)`);
      await ctrlKey(panel, 'KeyK', 'k');
      await expect.poll(() => panel.eval<boolean>('window.__seenCtrlK')).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 500));
      const devtools = await frontend(port);
      expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
      devtools.close();
      panel.close();
    });

    test('a second Ctrl+K opens an empty field that Escape and Enter close again', async ({ baseURL }) => {
      const panel = await openTimeline(baseURL);
      const field = `document.querySelector('command-palette [role=combobox]')?.value ?? 'closed'`;
      await ctrlKey(panel, 'KeyK', 'k');
      await expect.poll(() => panel.eval<string>(field)).toBe('');
      await panel.send('Input.insertText', { text: 'mem' });
      await expect.poll(() => panel.eval<string>(field)).toBe('mem');
      await key(panel, 'Escape', 'Escape', 27);
      await expect.poll(() => panel.eval<string>(field)).toBe('closed');
      await ctrlKey(panel, 'KeyK', 'k');
      await expect.poll(() => panel.eval<string>(field)).toBe('');
      await key(panel, 'Escape', 'Escape', 27);
      await expect.poll(() => panel.eval<string>(field)).toBe('closed');
      await ctrlKey(panel, 'KeyK', 'k');
      await expect.poll(() => panel.eval<string>(field)).toBe('');
      await panel.send('Input.insertText', { text: 'go to components' });
      await expect.poll(() => panel.eval<string>(`document.querySelector('command-palette [role=option][aria-selected=true] .palette-label')?.textContent.trim() ?? ''`)).toBe('Go to Components');
      await key(panel, 'Enter', 'Enter', 13);
      await expect.poll(() => panel.eval<string>(SELECTED('components'))).toBe('true');
      expect(await panel.eval<string>(field)).toBe('closed');
      panel.close();
    });

    test('Ctrl+K, "counter", Enter selects counter in the Components tab', async ({ baseURL }) => {
      const panel = await openTimeline(baseURL);
      await ctrlKey(panel, 'KeyK', 'k');
      await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('role') ?? ''`)).toBe('combobox');
      expect(await panel.eval<string>(`[...document.querySelectorAll('command-palette [role=option]')].find((o) => o.querySelector('.palette-label').textContent.trim().endsWith('Track updates'))?.querySelector('kbd')?.textContent ?? ''`)).toBe('Alt+U');
      expect(await panel.eval<string[]>(`[...document.querySelectorAll('command-palette [role=option] .palette-label')].map((l) => l.textContent.trim())`)).toEqual(expect.arrayContaining(['Open Settings', 'Show keyboard shortcuts']));
      const counters = await panel.eval<string[]>(`[...document.querySelectorAll('command-palette [role=option]')].filter((o) => o.querySelector('.palette-label').textContent.trim() === 'counter').map((o) => o.querySelector('span.palette-detail')?.textContent.trim() ?? '')`);
      expect(counters.length).toBeGreaterThan(1);
      counters.forEach((detail, i) => expect(detail).toMatch(new RegExp(`^in \\S+ · ${i + 1} of ${counters.length}$`)));
      await panel.send('Input.insertText', { text: 'counter' });
      await expect.poll(() => panel.eval<string>(`document.querySelector('command-palette [role=option][aria-selected=true] .palette-label')?.textContent.trim() ?? ''`)).toBe('counter');
      await key(panel, 'Enter', 'Enter', 13);
      await expect.poll(() => panel.eval<string>(SELECTED('components'))).toBe('true');
      await expect.poll(() => panel.eval<string>(SELECTED_ROW)).toBe('counter');
      await expect.poll(() => panel.eval<string>(INSPECTED)).toBe('counter');
      expect(await panel.eval<boolean>(`!document.querySelector('command-palette')`)).toBe(true);
      const devtools = await frontend(port);
      expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
      devtools.close();
      panel.close();
    });
  });
}
