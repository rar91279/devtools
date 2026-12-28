import { expect, chromium, test, type BrowserContext, type Page } from '@playwright/test';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { stable } from './stable';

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

/** `SLOW=<rate>` throttles the CPU of the app page and every DevTools page target by that rate, to reproduce a slow CI runner locally; unset, runs are unchanged. */
export const slowRate = (value = process.env.SLOW): number => (Number(value) > 1 ? Number(value) : 0);

async function throttle(cdp: Pick<Cdp, 'send'>): Promise<void> {
  const rate = slowRate();
  if (rate) await cdp.send('Emulation.setCPUThrottlingRate', { rate });
}

async function throttlePage(context: BrowserContext, page: Page): Promise<void> {
  const rate = slowRate();
  try {
    await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate });
  } catch {
    /* the page closed before the session attached */
  }
}

export async function connect(url: string): Promise<Cdp> {
  const cdp = await open(url);
  if (url.includes('/devtools/page/')) await throttle(cdp);
  return cdp;
}

async function open(url: string): Promise<Cdp> {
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

/** `preferences` is written to the profile's Default/Preferences before Chrome starts (e.g. devtools.file_system_paths); `args` are extra Chrome switches; `autoOpen: false` leaves DevTools closed. */
export async function launchWithDevTools(options: { preferences?: Record<string, unknown>; channel?: string; args?: string[]; autoOpen?: boolean } = {}) {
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
      ...(options.autoOpen === false ? [] : ['--auto-open-devtools-for-tabs']),
      '--remote-debugging-port=0',
      '--no-first-run',
      ...(options.args ?? []),
      ...(process.env.HEADED ? [] : ['--headless=new']),
    ],
  });
  const port = await readActivePort(userDataDir);
  panelErrors.length = 0;
  if (slowRate()) {
    context.on('page', (page) => void throttlePage(context, page));
    await Promise.all(context.pages().map((page) => throttlePage(context, page)));
  }
  // Each profile is ~12 MB; without this every run leaves one behind in the temp folder
  const close = context.close.bind(context);
  context.close = async (options) => {
    await attachOnFailure(port).catch(() => undefined);
    await close(options);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
    } catch {
      /* Chrome may still hold a file; the OS temp cleanup gets it later */
    }
  };
  return { context, port };
}

const panelErrors: string[] = [];

function collectPanelErrors(panel: Cdp): Promise<unknown> {
  panel.on('Runtime.exceptionThrown', ({ exceptionDetails }) => panelErrors.push(exceptionDetails.exception?.description ?? exceptionDetails.text));
  panel.on('Runtime.consoleAPICalled', ({ type, args }) => {
    if (type === 'error') panelErrors.push(args.map((arg: { value?: unknown; description?: string }) => arg.value ?? arg.description).join(' '));
  });
  return panel.send('Runtime.enable');
}

const within = <T>(work: Promise<T>, ms = 5000): Promise<T | undefined> =>
  Promise.race([work.catch(() => undefined), new Promise<undefined>((resolve) => setTimeout(resolve, ms))]);

/** Runs as the context closes: a failed test gets a screenshot of the DevTools window, the panel's text and its console errors. */
async function attachOnFailure(port: string): Promise<void> {
  let info: ReturnType<typeof test.info>;
  try {
    info = test.info();
  } catch {
    return;
  }
  if (info.status === info.expectedStatus) return;
  const list = await within(targets(port));
  const devtools = list?.find((t) => t.url.startsWith('devtools://'));
  const panel = list?.find((t) => t.url.endsWith('/panel.html'));
  if (devtools) {
    const cdp = await within(open(devtools.webSocketDebuggerUrl));
    const shot = cdp && (await within(cdp.send('Page.captureScreenshot', { format: 'png' })));
    cdp?.close();
    if (shot?.result?.data) await info.attach('devtools-window', { body: Buffer.from(shot.result.data, 'base64'), contentType: 'image/png' });
  }
  if (panel) {
    const cdp = await within(open(panel.webSocketDebuggerUrl));
    const text = cdp && (await within(cdp.eval<string>('document.body.innerText.slice(0, 20000)')));
    cdp?.close();
    if (text) await info.attach('panel-text', { body: text, contentType: 'text/plain' });
  }
  if (panelErrors.length) await info.attach('panel-console-errors', { body: panelErrors.join('\n'), contentType: 'text/plain' });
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
  const session = browser.session(sessionId);
  await throttle(session);
  return session;
}

/** Expression that expands the inspector's collapsed Internals group (Controller, hooks, scope chain, definition, template) */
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
  const cdp = await connect(target!.webSocketDebuggerUrl);
  if (page === '/panel.html') await collectPanelErrors(cdp);
  return blockIdePorts(cdp);
}

export const PANEL_VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;

/** Waits until the full hook (hook.js, not the pre-hook's stub) has installed the named methods in the page. */
export async function waitForHook(app: Page, methods: string[] = ['getComponentTree']): Promise<void> {
  await expect
    .poll(() => app.evaluate((names) => names.every((name) => typeof (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.[name] === 'function'), methods), { timeout: 15000 })
    .toBe(true);
}

/** Shows the Aurelia panel and returns once it is mounted, the page has the hook methods the test calls, and the panel reports the app as detected. */
export async function openPanelReady(port: string, app: Page, methods: string[] = ['getComponentTree'], options: { tab?: string | null } = {}): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html', options);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 10000 }).toBe(true);
  await waitForHook(app, methods);
  await expect.poll(() => panel.eval<string>(`${PANEL_VM}.status.state`), { timeout: 15000 }).toBe('detected');
  return panel;
}

/**
 * A trusted key press on the focused element; `modifiers` is the CDP bit mask (1 Alt, 2 Ctrl, 4 Meta, 8 Shift).
 * With `options.target` (an expression for the element that should have focus) it focuses that element and waits until the panel frame has focus there;
 * with `options.effect` (resolves true once the key worked) it sends the key once more if DevTools swallowed the first press.
 */
export async function realKey(cdp: Cdp, code: string, key: string, modifiers = 1, options: { target?: string; effect?: () => Promise<boolean> } = {}) {
  const keyCode = key === 'Escape' ? 27 : key.toUpperCase().charCodeAt(0);
  const press = async () => {
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, code, key, windowsVirtualKeyCode: keyCode });
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, code, key, windowsVirtualKeyCode: keyCode });
  };
  if (options.target) await expect.poll(() => cdp.eval<boolean>(`(${options.target}.focus(), document.hasFocus() && document.activeElement === ${options.target})`), { timeout: 2000 }).toBe(true);
  await press();
  if (!options.effect) return;
  for (let waited = 0; waited < 1000 && !(await options.effect()); waited += 100) await new Promise((resolve) => setTimeout(resolve, 100));
  if (!(await options.effect())) await press();
}

/** A real Space with its character, which is what scrolls a page; returns once a scroll it started had time to run */
export async function pressSpace(cdp: Cdp) {
  const base = { code: 'Space', key: ' ', windowsVirtualKeyCode: 32 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', text: ' ', ...base });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  await cdp.eval('new Promise((r) => setTimeout(() => r(true), 300))');
}

/** A real arrow key; returns once a scroll it started had time to run */
export async function pressArrow(cdp: Cdp, key: 'ArrowUp' | 'ArrowDown') {
  const base = { code: key, key, windowsVirtualKeyCode: key === 'ArrowUp' ? 38 : 40 };
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
  await cdp.eval('new Promise((r) => setTimeout(() => r(true), 300))');
}

/** Whether the drawer of DevTools is open, asked in its own window */
export const DRAWER_VISIBLE = `(async () => (await import('./ui/legacy/legacy.js')).InspectorView.InspectorView.instance().drawerVisible())()`;

/** Presses a real Ctrl+F on the focused tree row of `#panel-<tab>` and expects focus to land, and stay, on the field named `label` */
export async function expectFindFocus(panel: Cdp, tab: string, label: string) {
  const focused = () => panel.eval<string>(`document.hasFocus() ? document.activeElement?.getAttribute('aria-label') ?? '' : 'DevTools took focus'`);
  await realKey(panel, 'KeyF', 'f', 2, { target: `document.querySelector('#panel-${tab} [role=treeitem][tabindex="0"]')`, effect: async () => (await focused()) === label });
  await expect.poll(focused).toBe(label);
  expect(await stable(focused)).toBe(label);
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

// The last "Log changes" line in the Console drawer as it reads, and the links in it; `click` follows its first link
export const consoleWatchLine = (click = false): string => `(() => {
  const all = [];
  const walk = (root) => { for (const el of root.querySelectorAll('*')) { all.push(el); if (el.shadowRoot) walk(el.shadowRoot); } };
  walk(document);
  const text = (n) => n.nodeType === 3 ? n.nodeValue : n.localName === 'style' ? '' : [...(n.shadowRoot?.childNodes ?? []), ...n.childNodes].map(text).join('');
  const line = all.filter((e) => e.classList.contains('console-message-text') && text(e).includes('counter.value:')).at(-1);
  if (!line) return null;
  const inside = (e) => { for (let n = e; n; n = n.parentNode ?? n.host) if (n === line) return true; return false; };
  const links = all.filter((e) => e.classList.contains('devtools-link') && inside(e));
  if (${click}) links[0].click();
  return { text: text(line).replace(/\\s+/g, ' ').trim(), links: links.map((e) => text(e).trim()) };
})()`;

export const WRITERS = {
  counter: { line: /counter\.value: 0 → 1 at \S*increment \(counter\.ts:\d+:\d+\)?$/, source: /\/src\/components\/counter\.ts +this\.value\+\+;/ },
  app: { line: /counter\.value: 0 → 1 through a binding at \S*increment \(app\.ts:\d+:\d+\)?$/, source: /\/src\/app\.ts +this\.counter\+\+;/ },
};

/** The Console names the line that wrote the counter's value as the source has it, and its link opens that line */
export async function expectConsoleOpensWriter(port: string, { line, source } = WRITERS.counter): Promise<void> {
  const devtools = await frontend(port);
  // the first Esc leads from the inspector back to the tree, the next one opens the Console drawer
  await expect.poll(async () => {
    if (await devtools.eval<boolean>(DRAWER_VISIBLE)) return true;
    for (const type of ['rawKeyDown', 'keyUp']) await devtools.send('Input.dispatchKeyEvent', { type, code: 'Escape', key: 'Escape', windowsVirtualKeyCode: 27 });
    await new Promise((resolve) => setTimeout(resolve, 300));
    return devtools.eval<boolean>(DRAWER_VISIBLE);
  }).toBe(true);
  type Line = { text: string; links: string[] } | null;
  // Chrome leaves out the last bracket of an inline source map frame
  await expect.poll(async () => (await devtools.eval<Line>(consoleWatchLine()))?.text, { timeout: 10000 }).toMatch(line);
  expect((await devtools.eval<Line>(consoleWatchLine()))!.links).toHaveLength(1);
  await devtools.eval(consoleWatchLine(true));
  await expectAppSource(devtools, source);
  devtools.close();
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
