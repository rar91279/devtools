import { test, expect } from '@playwright/test';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { blockIdePorts, connect, launchWithDevTools, seedPanelTab, targets, type Cdp } from '../helpers/devtools-cdp';
import { countTreeChanges, waitForRow } from '../helpers/row-wait';

// Two apps in two tabs, each with its own DevTools: Open in editor sends the root saved for that tab's origin.
// A local server stands in for the editor, so no real IDE opens.

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const MENU_ITEM = (text: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} [role="menuitem"]`)})].find((el) => el.textContent.trim() === ${js(text)})`;
const INSPECTED_ORIGIN = `new Promise((resolve) => chrome.devtools.inspectedWindow.eval('location.origin', resolve))`;
const V2 = 'http://localhost:4192';
const V1 = 'http://localhost:4175';

let server: http.Server;
let opened: URL[] = [];
let template = '';

test.beforeAll(async () => {
  server = http.createServer((request, response) => {
    opened.push(new URL(request.url ?? '/', 'http://editor.test'));
    response.end('ok');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  template = `http://127.0.0.1:${(server.address() as AddressInfo).port}/open?path={path}&line={line}`;
});

test.afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

/** Shows the Aurelia panel in every open DevTools and returns its page per inspected origin */
async function panelsByOrigin(port: string, count: number): Promise<Map<string, Cdp>> {
  await expect.poll(async () => (await targets(port)).filter((t) => t.url.startsWith('devtools://')).length, { timeout: 15000 }).toBe(count);
  await seedPanelTab(port);
  for (const target of (await targets(port)).filter((t) => t.url.startsWith('devtools://'))) {
    const devtools = await connect(target.webSocketDebuggerUrl);
    await expect.poll(() => devtools.eval<boolean>(`(async () => {
      const UI = await import('./ui/legacy/legacy.js');
      const view = UI.InspectorView.InspectorView.instance();
      const id = view.tabbedPane.tabIds().find((tab) => tab.endsWith('Aurelia'));
      if (id) await view.showPanel(id);
      return !!id;
    })()`)).toBe(true);
    devtools.close();
  }
  await expect.poll(async () => (await targets(port)).filter((t) => t.url.endsWith('/panel.html')).length, { timeout: 15000 }).toBe(count);
  const panels = new Map<string, Cdp>();
  for (const target of (await targets(port)).filter((t) => t.url.endsWith('/panel.html'))) {
    const panel = await blockIdePorts(await connect(target.webSocketDebuggerUrl));
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    panels.set(await panel.eval<string>(INSPECTED_ORIGIN), panel);
  }
  return panels;
}

async function saveRoot(panel: Cdp, root: string) {
  await expect.poll(() => panel.eval<boolean>(`${VM}.editor.origin !== null`)).toBe(true);
  await panel.eval(`(${VM}.applySetting('editor', { root: ${js(root)}, preset: 'custom', template: ${js(template)} }), true)`);
}

async function openInEditor(panel: Cdp, name: string): Promise<string | null> {
  opened = [];
  await countTreeChanges(panel);
  await waitForRow(panel, name, 10000);
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
  await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${MENU_ITEM('Open in editor')}`)).toBe(true);
  await panel.eval(`(${MENU_ITEM('Open in editor')}.click(), true)`);
  await expect.poll(() => opened.length, { timeout: 10000 }).toBe(1);
  return opened[0].searchParams.get('path');
}

test('Two apps in two tabs: Open in editor uses the project root saved for each tab', async () => {
  const { context, port } = await launchWithDevTools();
  try {
    const v2 = context.pages()[0] ?? (await context.newPage());
    await v2.goto(`${V2}/`);
    await expect(v2.locator('user-card').first()).toBeVisible();
    const v1 = await context.newPage();
    await v1.goto(`${V1}/`);
    await expect(v1.locator('counter').first()).toBeVisible();

    const panels = await panelsByOrigin(port, 2);
    const app2 = panels.get(V2)!;
    const app1 = panels.get(V1)!;
    await saveRoot(app2, 'C:/dev/app-a');
    await saveRoot(app1, 'C:/dev/app-b');

    expect(await openInEditor(app2, 'user-card')).toMatch(/^C:\/dev\/app-a\//);
    expect(await openInEditor(app1, 'counter')).toMatch(/^C:\/dev\/app-b\//);

    await app1.eval(`(document.querySelector('panel-app button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => app1.eval<string>(`document.getElementById('editor-root')?.closest('label').textContent.trim()`)).toBe('Project root for localhost:4175');
    expect(await app1.eval<string>(`document.getElementById('editor-root').value`)).toBe('C:/dev/app-b');
    for (const panel of panels.values()) panel.close();
  } finally {
    await context.close();
  }
});
