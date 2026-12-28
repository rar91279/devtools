import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { countTreeChanges, waitForRow } from '../helpers/row-wait';
import { connect, frontend, launchWithDevTools, realKey, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// The Aurelia pane in the Sources sidebar in real DevTools: it shows the component last selected in the panel,
// and while the page is paused in a component's method it shows that component, with the values at the pause. The test pauses through its own CDP connection to the page.

const js = JSON.stringify;
const ROW = (name: string) => `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const PANE_NAME = `document.querySelector('sources-app inspector-view .component-name')?.textContent.trim()`;
const PANE_NOTES = `[...document.querySelectorAll('sources-app .toolbar .toolbar-note')].map((n) => n.textContent.trim())`;
// Narrows the pane to a width and reports the toolbar's width and whether the note is cut
const NOTE_AT = (width: number) => `new Promise((resolve) => {
  document.body.style.width = '${width}px';
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const note = document.querySelector('sources-app .toolbar .toolbar-note');
    resolve({ toolbar: Math.round(document.querySelector('sources-app .toolbar').getBoundingClientRect().width), cut: note.scrollWidth > note.clientWidth });
  }));
})`;
const PANEL_NAME = `document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`;
const paneValue = (name: string) =>
  `[...document.querySelectorAll('sources-app .property-row')].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})?.querySelector('.property-value')?.textContent.trim()`;

// The view-model whose increment() the Increment Main button calls, on Aurelia 2 ($au) and Aurelia 1 (the aurelia-app host's root)
const INCREMENT = `(() => {
  for (const el of document.querySelectorAll('*')) {
    const vm = el.$au?.['au:resource:custom-element']?.viewModel ?? el.au?.controller?.viewModel ?? el.aurelia?.root?.viewModel;
    if (vm && typeof vm.increment === 'function' && 'counter' in vm) return vm.increment;
  }
  return null;
})()`;

async function selectInPanel(panel: Cdp, name: string) {
  await waitForRow(panel, name);
  await panel.eval(`(${ROW(name)}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

/** Shows Sources and its Aurelia sidebar tab, then connects to the pane's page */
async function showSourcesPane(port: string): Promise<Cdp> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    const view = UI.InspectorView.InspectorView.instance();
    await view.showPanel('sources');
    const Sources = await import('./panels/sources/sources.js');
    const tabs = Sources.SourcesPanel.SourcesPanel.instance().extensionSidebarPanesContainer?.tabbedPane?.();
    if (!tabs?.tabIds().includes('aurelia')) return false;
    tabs.selectTab('aurelia');
    return true;
  })()`), { timeout: 10000 }).toBe(true);
  devtools.close();
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sources.html')))).toBeTruthy();
  const pane = await connect(target!.webSocketDebuggerUrl);
  await expect.poll(() => pane.eval<boolean>(`!!document.querySelector('sources-app')?.$au`), { timeout: 10000 }).toBe(true);
  return pane;
}

async function pageConnection(port: string, url: string): Promise<Cdp> {
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url === url))).toBeTruthy();
  const page = await connect(target!.webSocketDebuggerUrl);
  await page.send('Debugger.enable');
  return page;
}

function nextPause(page: Cdp): Promise<void> {
  return new Promise((resolve) => page.on('Debugger.paused', () => resolve()));
}

/** The test pauses through its own connection, so DevTools learns of the pause a little later; a user's pause reaches DevTools first */
async function devtoolsPaused(port: string): Promise<void> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const SDK = await import('./core/sdk/sdk.js');
    return SDK.TargetManager.TargetManager.instance().models(SDK.DebuggerModel.DebuggerModel).some((m) => m.isPaused() && !!m.selectedCallFrame());
  })()`), { timeout: 10000 }).toBe(true);
  devtools.close();
}

/** Pauses in the root component's increment() through the Increment Main button */
async function pauseInIncrement(page: Cdp, port: string): Promise<void> {
  const { result } = await page.send('Runtime.evaluate', { expression: INCREMENT });
  expect(result.result.objectId).toBeTruthy();
  await page.send('Debugger.setBreakpointOnFunctionCall', { objectId: result.result.objectId });
  const paused = nextPause(page);
  void page.send('Runtime.evaluate', { expression: `document.querySelector('.increment-btn').click()`, userGesture: true });
  await paused;
  await devtoolsPaused(port);
}

/** Pauses in a plain function, whose this is no component, so the pane shows the last selection */
async function pauseInPlainFunction(page: Cdp, port: string): Promise<void> {
  const paused = nextPause(page);
  void page.send('Runtime.evaluate', { expression: '(function () { debugger; })()' });
  await paused;
  await devtoolsPaused(port);
}

async function openPanel(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await countTreeChanges(panel);
  return panel;
}

// The tree renders a moment after the panel opens, so wait for the root row instead of reading it once
async function readRootName(panel: Cdp): Promise<string> {
  const ROOT_NAME = `document.querySelector('#panel-components [role=treeitem] .node-name')?.textContent.trim() ?? ''`;
  await expect.poll(() => panel.eval<string>(ROOT_NAME), { timeout: 10000 }).not.toBe('');
  return panel.eval<string>(ROOT_NAME);
}

test.describe('Aurelia pane in Sources in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function open(url: string): Promise<Page> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('user-card').first()).toBeVisible();
    return app;
  }

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`shows the panel selection and the values at a pause on ${name}`, async () => {
      await open(url);
      const panel = await openPanel(port);
      await selectInPanel(panel, 'user-card');

      const pane = await showSourcesPane(port);
      await expect.poll(() => pane.eval<string>(PANE_NAME), { timeout: 10000 }).toBe('user-card');
      expect(await pane.eval<string[]>(PANE_NOTES)).toEqual(['Last selected']);
      expect(await pane.eval<number>(`document.querySelectorAll('sources-app .property-value.editable').length`)).toBe(0);

      await realKey(pane, 'Minus', '?', 8, { target: `document.querySelector('sources-app .toolbar button')` });
      await realKey(pane, 'KeyP', 'p', 1);
      await pane.eval('new Promise((r) => setTimeout(() => r(true), 300))');
      expect(await pane.eval<boolean[]>(`(({ settingsOpen, isElementPickerActive }) => [settingsOpen, isElementPickerActive])(document.querySelector('sources-app').$au['au:resource:custom-element'].viewModel)`)).toEqual([false, false]);

      const rootName = await readRootName(panel);
      (await showPanel(port, 'Aurelia', '/panel.html')).close();
      await selectInPanel(panel, rootName);

      const page = await pageConnection(port, url);
      await pauseInIncrement(page, port);

      const atPause = await showSourcesPane(port);
      await expect.poll(() => atPause.eval<string>(PANE_NAME), { timeout: 10000 }).toBe(rootName);
      await expect.poll(() => atPause.eval<string>(paneValue('counter')), { timeout: 10000 }).toBe('0');
      expect(await atPause.eval<string[]>(PANE_NOTES)).toEqual([`Paused in ${rootName}`]);

      await page.send('Debugger.resume');
      await expect.poll(() => atPause.eval<string>(paneValue('counter')), { timeout: 10000 }).toBe('1');
      page.close();
      pane.close();
      atPause.close();
      panel.close();
    });

    test(`shows the component the page is paused in, not the last selection, on ${name}`, async () => {
      await open(url);
      const panel = await openPanel(port);
      const rootName = await readRootName(panel);
      await selectInPanel(panel, 'user-card');

      const page = await pageConnection(port, url);
      await pauseInIncrement(page, port);
      const pane = await showSourcesPane(port);
      await expect.poll(() => pane.eval<string>(PANE_NAME), { timeout: 10000 }).toBe(rootName);
      await expect.poll(() => pane.eval<string>(paneValue('counter')), { timeout: 10000 }).toBe('0');
      expect(await pane.eval<string[]>(PANE_NOTES)).toEqual([`Paused in ${rootName}`]);
      expect(await pane.eval<string>(`document.querySelector('sources-app .toolbar .toolbar-note').title`)).toBe(`The page is paused in a method of ${rootName}. Read only: edit values in the Aurelia panel or the Elements pane.`);
      for (const width of [280, 200]) {
        expect(await pane.eval<{ toolbar: number; cut: boolean }>(NOTE_AT(width)), `Note not cut at ${width} px`).toEqual({ toolbar: width, cut: false });
      }
      await pane.eval(`(document.body.style.width = '', true)`);

      await page.send('Debugger.resume');
      await expect.poll(() => pane.eval<string>(paneValue('counter')), { timeout: 10000 }).toBe('1');
      expect(await panel.eval<string>(PANEL_NAME)).toBe('user-card');
      page.close();
      pane.close();
      panel.close();
    });
  }

  for (const [name, url] of [['Aurelia 1', 'http://localhost:4175/'], ['Aurelia 2', 'http://localhost:4192/']]) {
    test(`Reactivity shows the nested steps at a pause with Internals collapsed on ${name}`, async () => {
      await open(url);
      const panel = await openPanel(port);
      await selectInPanel(panel, 'counter');
      const page = await pageConnection(port, url);
      await pauseInPlainFunction(page, port);

      const pane = await showSourcesPane(port);
      await expect.poll(() => pane.eval<string>(PANE_NAME), { timeout: 10000 }).toBe('counter');
      await pane.eval(`(() => { const h = document.querySelector('sources-app [data-section="reactivity"]'); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
      const head = `document.querySelector('sources-app [data-flow-property="value"] .flow-head')`;
      await expect.poll(() => pane.eval<boolean>(`!!${head}`), { timeout: 10000 }).toBe(true);
      await pane.eval(`(${head}.getAttribute('aria-expanded') !== 'true' && ${head}.click(), true)`);
      await expect.poll(() => pane.eval<string>(`document.querySelector('sources-app [data-flow-property="value"] .flow-reacts li li .flow-target')?.textContent.trim()`)).toBe('<span class="counter-value"> title');
      expect(await pane.eval<string>(`document.querySelector('sources-app [data-section="internals"]').getAttribute('aria-expanded')`)).toBe('false');

      await page.send('Debugger.resume');
      page.close();
      pane.close();
      panel.close();
    });
  }

  // probeLocale's toView, called again by home-page's binding when the locale signal is dispatched
  const PROBE_TO_VIEW = `(() => {
    const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    const key = hook.listResources().rows.find((r) => r.name === 'probeLocale').key;
    return hook.getResourceSource(key).prototype.toView;
  })()`;

  for (const [name, url, target] of [['Aurelia 2', 'http://localhost:4192/', ' on text'], ['Aurelia 1', 'http://localhost:4175/', '']]) {
    test(`says which component called the value converter the page is paused in while recording, on ${name}`, async () => {
      await open(url);
      const panel = await openPanel(port);
      await selectInPanel(panel, 'user-card');
      const page = await pageConnection(port, url);
      await page.send('Runtime.evaluate', { expression: `globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline({ recording: true }), true` });
      const { result } = await page.send('Runtime.evaluate', { expression: PROBE_TO_VIEW });
      expect(result.result.objectId).toBeTruthy();
      await page.send('Debugger.setBreakpointOnFunctionCall', { objectId: result.result.objectId });
      const paused = nextPause(page);
      void page.send('Runtime.evaluate', { expression: `globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.dispatchSignal(0, 'locale')` });
      await paused;
      await devtoolsPaused(port);

      const pane = await showSourcesPane(port);
      await expect.poll(() => pane.eval<string>(PANE_NAME), { timeout: 10000 }).toBe('home-page');
      expect(await pane.eval<string[]>(PANE_NOTES)).toEqual(['Called by home-page']);
      expect(await pane.eval<string>(`document.querySelector('sources-app .toolbar .toolbar-note').title`)).toBe(
        `The page is paused in the value converter probeLocale, called by msg|probeLocale${target} of home-page. Read only: edit values in the Aurelia panel or the Elements pane.`,
      );

      await page.send('Debugger.resume');
      await page.send('Runtime.evaluate', { expression: `globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline({ recording: false }), true` });
      page.close();
      pane.close();
      panel.close();
    });
  }

  // The Sources sidebar is short (about 200 px by default): the Bindables rows must show without scrolling the pane
  const BINDABLES = `(() => {
    const header = document.querySelector('sources-app [data-section="bindables"]') ?? [...document.querySelectorAll('sources-app .section-header')].find((h) => h.querySelector('.section-title')?.textContent.trim() === 'Bindables');
    const rows = [...(header?.closest('.section')?.querySelectorAll('.property-row') ?? [])].map((row) => {
      const rect = row.getBoundingClientRect();
      return { name: row.querySelector('.property-name')?.textContent.trim() ?? '', value: row.querySelector('.property-value')?.textContent.trim() ?? '', top: rect.top, bottom: rect.bottom, height: rect.height };
    });
    return { expanded: header?.getAttribute('aria-expanded'), count: Number(header?.querySelector('.section-count, .count')?.textContent.trim() ?? NaN), rows, viewport: innerHeight, scrollTop: document.scrollingElement.scrollTop };
  })()`;
  type Bindables = { expanded: string; count: number; rows: { name: string; value: string; top: number; bottom: number; height: number }[]; viewport: number; scrollTop: number };

  for (const [name, url] of [['Aurelia 1', 'http://localhost:4175/'], ['Aurelia 2', 'http://localhost:4192/']]) {
    test(`shows the Bindables rows at a pause without scrolling the pane on ${name}`, async () => {
      await open(url);
      const panel = await openPanel(port);
      await selectInPanel(panel, 'user-card');
      const page = await pageConnection(port, url);
      await pauseInPlainFunction(page, port);

      const pane = await showSourcesPane(port);
      await expect.poll(() => pane.eval<string>(PANE_NAME), { timeout: 10000 }).toBe('user-card');
      expect(await pane.eval<string[]>(`[...document.querySelectorAll('sources-app .header-actions button')].map((b) => b.getAttribute('aria-label'))`)).toEqual(['Reveal in Elements', 'Open in editor']);
      await expect.poll(async () => (await pane.eval<Bindables>(BINDABLES)).rows.length, { timeout: 10000 }).toBe(3);
      const atPause = await pane.eval<Bindables>(BINDABLES);
      expect(atPause.expanded).toBe('true');
      expect(atPause.count).toBe(3);
      expect(atPause.rows.map((row) => row.name)).toEqual(['name', 'email', 'role']);
      expect(atPause.rows.every((row) => row.height > 0 && row.value !== '')).toBe(true);
      expect(atPause.scrollTop).toBe(0);
      expect(atPause.rows[0].bottom).toBeLessThanOrEqual(atPause.viewport);
      await pane.eval(`(document.scrollingElement.scrollTop = document.scrollingElement.scrollHeight, true)`);
      const scrolled = await pane.eval<Bindables>(BINDABLES);
      expect(scrolled.rows[2].top).toBeLessThan(scrolled.viewport);
      await pane.eval(`(document.scrollingElement.scrollTop = 0, true)`);

      await page.send('Debugger.resume');
      await pauseInPlainFunction(page, port);
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const next = await pane.eval<Bindables>(BINDABLES);
      expect(next.expanded).toBe('true');
      expect(next.rows.map((row) => row.name)).toEqual(['name', 'email', 'role']);
      expect(next.rows[0].bottom).toBeLessThanOrEqual(next.viewport);
      await page.send('Debugger.resume');
      page.close();
      pane.close();
      panel.close();
    });
  }

  // The row of email at a pane width: the drawn width of its mode, its title, and how many characters of the value are in view
  const EMAIL_AT = (width: number) => `new Promise((resolve) => {
    document.body.style.width = '${width}px';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const row = [...document.querySelectorAll('sources-app .property-row')].find((r) => r.querySelector('.property-name')?.textContent.trim() === 'email');
      const value = row?.querySelector('.property-value');
      const mode = row?.querySelector('.binding-mode');
      if (!value || !mode) return resolve(null);
      const right = value.getBoundingClientRect().right;
      const texts = document.createTreeWalker(value, NodeFilter.SHOW_TEXT);
      let shown = 0;
      while (texts.nextNode()) {
        for (let i = 0; i < texts.currentNode.length; i++) {
          const range = document.createRange();
          range.setStart(texts.currentNode, i);
          range.setEnd(texts.currentNode, i + 1);
          if (range.getBoundingClientRect().right <= right) shown++;
        }
      }
      resolve({ modeVisible: mode.getBoundingClientRect().width > 1, mode: mode.textContent.trim(), title: row.querySelector('.property-name').title, shown });
    }));
  })`;
  type EmailRow = { modeVisible: boolean; mode: string; title: string; shown: number };

  for (const [name, url] of [['Aurelia 1', 'http://localhost:4175/'], ['Aurelia 2', 'http://localhost:4192/']]) {
    test(`leaves out the binding mode at 240 px, so the value is readable, on ${name}`, async () => {
      await open(url);
      const panel = await openPanel(port);
      await selectInPanel(panel, 'user-card');
      const pane = await showSourcesPane(port);
      await expect.poll(() => pane.eval<string>(PANE_NAME), { timeout: 10000 }).toBe('user-card');
      const row = (modeVisible: boolean) => expect.objectContaining({ modeVisible, mode: 'toView', title: expect.stringContaining('toView: parent → component') });
      await expect.poll(() => pane.eval<EmailRow | null>(EMAIL_AT(320)), { timeout: 10000 }).toEqual(row(true));
      await expect.poll(() => pane.eval<EmailRow | null>(EMAIL_AT(240))).toEqual(row(false));
      expect((await pane.eval<EmailRow>(EMAIL_AT(240))).shown).toBeGreaterThanOrEqual(6);
      pane.close();
      panel.close();
    });
  }

  test('reads while paused in a function with locals named window, document and hook', async () => {
    const url = 'http://localhost:4192/';
    const app = await open(url);
    const panel = await openPanel(port);
    await selectInPanel(panel, 'user-card');
    await app.evaluate(() => {
      (window as any).__shadowingLocals = function () {
        const window = { name: 'local' };
        const document = { name: 'local' };
        const hook = { name: 'local' };
        // eslint-disable-next-line no-debugger
        debugger;
        return [window, document, hook];
      };
    });

    const page = await pageConnection(port, url);
    const paused = nextPause(page);
    void page.send('Runtime.evaluate', { expression: '__shadowingLocals()' });
    await paused;
    await devtoolsPaused(port);

    const pane = await showSourcesPane(port);
    await pane.eval(`(document.querySelector('sources-app [aria-label="Refresh values"]').click(), true)`);
    await expect.poll(() => pane.eval<string>(PANE_NAME), { timeout: 10000 }).toBe('user-card');
    await expect.poll(() => pane.eval<string>(paneValue('name')), { timeout: 10000 }).toBeTruthy();
    expect(await pane.eval<string[]>(PANE_NOTES)).toEqual(['Last selected']);

    await page.send('Debugger.resume');
    page.close();
    pane.close();
    panel.close();
  });
});

// A wide DevTools window stacks the Sources sidebar panes as sections; Chrome keeps a section at a fixed default height unless the extension sets one
test.describe('Aurelia pane height in the stacked Sources sidebar in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools({ preferences: { devtools: { preferences: { 'sidebar-position': '"right"' } } } }));
  });

  test.afterEach(async () => {
    await context.close();
  });

  const EXPAND_AURELIA = `(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    await UI.InspectorView.InspectorView.instance().showPanel('sources');
    const titles = [];
    const walk = (root) => {
      for (const el of root.querySelectorAll('*')) {
        if (el.classList.contains('expandable-view-title') && el.textContent.trim() === 'Aurelia') titles.push(el);
        if (el.shadowRoot) walk(el.shadowRoot);
      }
    };
    walk(document);
    if (!titles.length) return false;
    if (!titles[0].classList.contains('expanded')) titles[0].click();
    return true;
  })()`;

  for (const [name, url] of [['Aurelia 1', 'http://localhost:4175/'], ['Aurelia 2', 'http://localhost:4192/']]) {
    test(`grows with user-card's content at a pause, up to the DevTools window, on ${name}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await openPanel(port);
      await selectInPanel(panel, 'user-card');
      const page = await pageConnection(port, url);
      await pauseInPlainFunction(page, port);

      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<boolean>(EXPAND_AURELIA), { timeout: 10000 }).toBe(true);
      let target: { webSocketDebuggerUrl: string } | undefined;
      await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sources.html')))).toBeTruthy();
      const pane = await connect(target!.webSocketDebuggerUrl);
      await expect.poll(() => pane.eval<string>(PANE_NAME), { timeout: 10000 }).toBe('user-card');
      const window = await devtools.eval<number>('innerHeight');
      const sizes = () => pane.eval<{ pane: number; content: number }>(`({ pane: innerHeight, content: document.querySelector('sources-app').getBoundingClientRect().height })`);
      await expect.poll(async () => {
        const { pane: height, content } = await sizes();
        return height > 200 && Math.abs(height - Math.min(Math.max(200, Math.ceil(content)), window)) <= 2;
      }, { timeout: 10000 }).toBe(true);

      await page.send('Debugger.resume');
      page.close();
      pane.close();
      devtools.close();
      panel.close();
    });
  }
});
