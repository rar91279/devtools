import { expect, chromium } from '@playwright/test';
import fs from 'fs';
import os from 'os';
import path from 'path';

// Drives the real chrome.devtools path: devtools.ts injects the hook, calls go through inspectedWindow.eval,
// and DevTools itself, its extension panel and the inspected page are reached over the remote debugging port.

export type Cdp = {
  eval: <T>(expression: string, options?: Record<string, unknown>) => Promise<T>;
  send: (method: string, params?: Record<string, unknown>) => Promise<any>;
  on: (method: string, handler: (params: any) => void) => void;
  close: () => void;
  /** The same connection, talking to a target attached with flatten: true */
  session: (sessionId: string) => Cdp;
};

export async function connect(url: string): Promise<Cdp> {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  let id = 0;
  const pending = new Map<number, (message: any) => void>();
  const listeners = new Map<string, Array<(params: any) => void>>();
  ws.onmessage = (event) => {
    const message = JSON.parse(String(event.data));
    if (message.method) listeners.get(message.method)?.forEach((handler) => handler(message.params));
    pending.get(message.id)?.(message);
    pending.delete(message.id);
  };
  const client = (sessionId?: string): Cdp => {
    const send = (method: string, params: Record<string, unknown> = {}) => new Promise<any>((resolve) => {
      pending.set(++id, resolve);
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
    return {
      eval: async (expression, options = {}) =>
        (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, ...options })).result?.result?.value,
      send,
      on: (method, handler) => listeners.set(method, [...(listeners.get(method) ?? []), handler]),
      close: () => ws.close(),
      session: client,
    };
  };
  return client();
}

export async function targets(port: string): Promise<Array<{ type: string; url: string; webSocketDebuggerUrl: string }>> {
  return (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
}

/** The version the Settings footer shows for the built extension: version_name when the build has one. */
export function builtVersion(): string {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'dist', 'manifest.json'), 'utf8'));
  return manifest.version_name ?? manifest.version;
}

/** Chrome can write DevToolsActivePort just after launch resolves, and Windows can report EBUSY while it still holds the file. */
async function readActivePort(userDataDir: string): Promise<string> {
  for (let attempt = 0; ; attempt++) {
    try {
      return fs.readFileSync(path.join(userDataDir, 'DevToolsActivePort'), 'utf8').split('\n')[0];
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if ((code !== 'EBUSY' && code !== 'ENOENT') || attempt >= 50) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
  }
}

/** `preferences` is written to the profile's Default/Preferences before Chrome starts (e.g. devtools.file_system_paths); `args` are extra Chrome switches. */
export async function launchWithDevTools(options: { preferences?: Record<string, unknown>; channel?: string; args?: string[] } = {}) {
  const extensionPath = path.join(__dirname, '..', '..', 'dist');
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'au-devtools-e2e-'));
  if (options.preferences) {
    fs.mkdirSync(path.join(userDataDir, 'Default'));
    fs.writeFileSync(path.join(userDataDir, 'Default', 'Preferences'), JSON.stringify(options.preferences));
  }
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: options.channel,
    headless: false,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      '--auto-open-devtools-for-tabs',
      '--remote-debugging-port=0',
      '--no-first-run',
      ...(options.args ?? []),
      ...(process.env.HEADED ? [] : ['--headless=new']),
    ],
  });
  // Each profile is ~12 MB; without this every run leaves one behind in the temp folder
  const close = context.close.bind(context);
  context.close = async (options) => {
    await close(options);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      /* Chrome may still hold a file; the OS temp cleanup gets it later */
    }
  };
  return { context, port: await readActivePort(userDataDir) };
}

export async function frontend(port: string): Promise<Cdp> {
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.startsWith('devtools://')))).toBeTruthy();
  return connect(target!.webSocketDebuggerUrl);
}

/** The extension's devtools page; /json/list leaves it out because it is an iframe of the DevTools window. */
export async function devtoolsPage(port: string): Promise<Cdp> {
  const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const browser = await connect(webSocketDebuggerUrl);
  let target: { targetId: string } | undefined;
  await expect.poll(async () => (target = (await browser.send('Target.getTargets', { filter: [{}] })).result.targetInfos.find((t: { url: string }) => t.url.endsWith('/devtools/devtools.html')))).toBeTruthy();
  const { sessionId } = (await browser.send('Target.attachToTarget', { targetId: target!.targetId, flatten: true })).result;
  return browser.session(sessionId);
}

/** Expression that expands the inspector's collapsed Internals group (Controller, hooks, computed, reactivity, DI, definition, template) */
export const openInternals = (scope = 'inspector-view') => `(() => {
  const header = document.querySelector(${JSON.stringify(`${scope} [data-section="internals"]`)});
  if (header?.getAttribute('aria-expanded') === 'false') header.click();
  return true;
})()`;

/** Expression that opens a property row's More actions menu and activates the named item */
export const chooseRowAction = (rowExpression: string, item: string) => `(async () => {
  ${rowExpression}.querySelector('button[aria-label^="More actions for "]').click();
  const find = () => [...document.querySelectorAll('[role=menu] [role^=menuitem]')].find((i) => i.textContent.trim() === ${JSON.stringify(item)});
  for (let i = 0; i < 40 && !find(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
  find().click();
  return true;
})()`;

export const SELECTED_PANEL = `(async () => {
  const UI = await import('./ui/legacy/legacy.js');
  return UI.InspectorView.InspectorView.instance().tabbedPane.selectedTabId;
})()`;

const IDE_PORT_PATTERNS = ['localhost', '127.0.0.1'].flatMap((host) => [`http://${host}:6334?/*`, `http://${host}:6335?/*`]).map((urlPattern) => ({ urlPattern }));

/** Settings scans the JetBrains ports 63342-63352; an e2e run must never reach a real IDE on this machine. */
export async function blockIdePorts(cdp: Cdp): Promise<Cdp> {
  cdp.on('Fetch.requestPaused', ({ requestId }) => void cdp.send('Fetch.failRequest', { requestId, errorReason: 'ConnectionRefused' }));
  await cdp.send('Fetch.enable', { patterns: IDE_PORT_PATTERNS });
  return cdp;
}

/** A fresh panel opens on Overview; most specs start on Components, so an empty start tab is seeded (all DevTools share the extension's storage) */
export async function seedPanelTab(port: string, tab: string | null = 'components'): Promise<void> {
  if (tab === null) return;
  const page = await devtoolsPage(port);
  await page.eval(`localStorage.getItem('au-devtools.panel.tab') ?? localStorage.setItem('au-devtools.panel.tab', ${JSON.stringify(tab)})`);
  page.close();
}

/** Shows the DevTools panel whose tab id ends with `suffix` and connects to its extension page (e.g. '/panel.html'); `{ tab: null }` opens a fresh panel on its own start tab. */
export async function showPanel(port: string, suffix: string, page: string, options: { tab?: string | null } = {}): Promise<Cdp> {
  if (page === '/panel.html') await seedPanelTab(port, options.tab);
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    const view = UI.InspectorView.InspectorView.instance();
    const id = view.tabbedPane.tabIds().find((tab) => tab.endsWith(${JSON.stringify(suffix)}));
    if (id) await view.showPanel(id);
    return !!id;
  })()`)).toBe(true);
  devtools.close();
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith(page)))).toBeTruthy();
  return blockIdePorts(await connect(target!.webSocketDebuggerUrl));
}

/** A trusted key press on the target; `modifiers` is the CDP bit mask (1 Alt, 2 Ctrl, 4 Meta, 8 Shift). */
export async function realKey(cdp: Cdp, code: string, key: string, modifiers = 1) {
  const keyCode = key.toUpperCase().charCodeAt(0);
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, code, key, windowsVirtualKeyCode: keyCode });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, code, key, windowsVirtualKeyCode: keyCode });
}

// The open file in Sources and the text of the line its cursor is on
export const SOURCES_SELECTION = `(async () => {
  const Sources = await import('./panels/sources/sources.js');
  const view = Sources.SourcesPanel.SourcesPanel.instance().sourcesView();
  const code = view.currentUISourceCode();
  const editor = view.currentSourceFrame?.()?.textEditor;
  const line = editor ? editor.state.doc.lineAt(editor.state.selection.main.head).text : '';
  return (code ? code.url() : '') + ' ' + line;
})()`;

// Sources must show the app's own file through the source map, not the bundle or Aurelia's kernel
export async function expectAppSource(devtools: Cdp, file: RegExp): Promise<void> {
  await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION), { timeout: 10000 }).toMatch(file);
  expect(await devtools.eval<string>(SOURCES_SELECTION)).not.toMatch(/\/assets\/index-[\w-]+\.js|@aurelia|kernel/);
}

// Selects a node the way a click in the Elements tree does, and shows the extension's Elements pane
export async function inspectInElements(port: string, selector: string): Promise<Cdp> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const SDK = await import('./core/sdk/sdk.js');
    const Common = await import('./core/common/common.js');
    const model = SDK.TargetManager.TargetManager.instance().models(SDK.DOMModel.DOMModel)[0];
    const doc = await model.requestDocument();
    const id = await model.querySelector(doc.id, ${JSON.stringify(selector)});
    if (!id) return false;
    await Common.Revealer.reveal(model.nodeForId(id));
    return true;
  })()`)).toBe(true);
  await expect.poll(() => devtools.eval<number>(`(async () => {
    const Elements = await import('./panels/elements/elements.js');
    const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
    const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
    const ids = pane.tabIds().filter((id) => !builtIn.includes(id));
    if (ids.length) pane.selectTab(ids[0]);
    return ids.length;
  })()`), { timeout: 10000 }).toBe(1);
  return devtools;
}

export async function connectSidebar(port: string): Promise<Cdp> {
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sidebar.html')))).toBeTruthy();
  const sidebar = await connect(target!.webSocketDebuggerUrl);
  await expect.poll(() => sidebar.eval<boolean>(`!!document.querySelector('sidebar-app')?.$au`), { timeout: 10000 }).toBe(true);
  return sidebar;
}
