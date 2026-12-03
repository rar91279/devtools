import { test, expect, chromium, type BrowserContext } from '@playwright/test';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Unlike the bridged specs, this drives the real chrome.devtools path: devtools.ts injects the hook and
// toggles streaming, and pushed batches travel through the content script and runtime messaging.

type Cdp = { eval: <T>(expression: string) => Promise<T>; close: () => void };

async function connect(url: string): Promise<Cdp> {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map<number, (message: any) => void>();
  ws.onmessage = (event) => {
    const message = JSON.parse(String(event.data));
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  return {
    eval: (expression) => new Promise((resolve) => {
      pending.set(++id, (message) => resolve(message.result?.result?.value));
      ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    }),
    close: () => ws.close(),
  };
}

async function targets(port: string): Promise<Array<{ url: string; webSocketDebuggerUrl: string }>> {
  return (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
}

async function launchWithDevTools() {
  const extensionPath = path.join(__dirname, '..', '..', 'dist');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'au-devtools-e2e-'));
  const context = await chromium.launchPersistentContext(userDataDir, {
    headless: false,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      '--auto-open-devtools-for-tabs',
      '--remote-debugging-port=0',
      '--no-first-run',
      ...(process.env.CI ? ['--headless=new'] : []),
    ],
  });
  const port = fs.readFileSync(path.join(userDataDir, 'DevToolsActivePort'), 'utf8').split('\n')[0];
  return { context, port };
}

async function showAureliaPanel(port: string): Promise<Cdp> {
  let frontend: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (frontend = (await targets(port)).find((t) => t.url.startsWith('devtools://')))).toBeTruthy();
  const devtools = await connect(frontend!.webSocketDebuggerUrl);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    const view = UI.InspectorView.InspectorView.instance();
    const id = view.tabbedPane.tabIds().find((tab) => tab.endsWith('Aurelia'));
    if (id) await view.showPanel(id);
    return !!id;
  })()`)).toBe(true);
  devtools.close();
  let panel: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (panel = (await targets(port)).find((t) => t.url.endsWith('/panel.html')))).toBeTruthy();
  return connect(panel!.webSocketDebuggerUrl);
}

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const labels = (panel: Cdp) =>
  panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`);

test.describe('Store tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('records live dispatches, also after the page reloads', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('.store-count')).toHaveText('0');
    const panel = await showAureliaPanel(port);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel)).toEqual(['@init']);

    await app.locator('.store-add-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['@init', 'addItem']);

    await app.reload();
    await expect(app.locator('.store-count')).toHaveText('0');
    await expect.poll(() => labels(panel), { timeout: 10000 }).toEqual(['@init']);
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['@init', 'increment']);
    panel.close();
  });
});
