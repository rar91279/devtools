import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { connect, connectSidebar, frontend, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// Aurelia apps inside iframes in real DevTools: inspectedWindow.eval with frameURL only exists there.
// frames.html (v2 fixture) has no app of its own, a same-origin iframe (4173) and a cross-origin one (4174); frames-v1.html embeds the v1 fixture (4175).

const js = JSON.stringify;
const SAME = 'http://localhost:4173/';
const CROSS = 'http://localhost:4174/';
const INSPECTOR = '#panel-components inspector-view';
const FRAME_OPTIONS = `[...(document.querySelector('.panel-bar select.frame-select')?.options ?? [])].map((o) => o.textContent.trim() + (o.disabled ? ' [disabled]' : ''))`;
const ANNOUNCED = `document.querySelector('panel-app > .sr-only[role=status]')?.textContent.trim()`;
const ROW = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const propertyRow = (name: string) =>
  `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;

async function openFrames(context: BrowserContext, path = 'frames.html', frames = [SAME, CROSS]): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(`http://localhost:4173/${path}`);
  for (const url of frames) await expect.poll(() => app.frame({ url })?.locator('counter').count() ?? 0, { timeout: 15000 }).toBeGreaterThan(0);
  return app;
}

async function chooseFrame(panel: Cdp, label: string) {
  await panel.eval(`(() => {
    const select = document.querySelector('.panel-bar select.frame-select');
    select.selectedIndex = [...select.options].findIndex((o) => o.textContent.trim() === ${js(label)});
    select.dispatchEvent(new Event('change'));
    return true;
  })()`);
  // Tabs mounting in the new frame may announce after this, so wait for the switch itself
  await expect.poll(() => panel.eval<boolean>(`document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.debugHost.frameURL !== null && !!document.querySelector('.panel-tabs')`)).toBe(true);
}

async function selectRow(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<boolean>(`!!${ROW(name)}`), { timeout: 15000 }).toBe(true);
  await panel.eval(`(${ROW(name)}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe(name);
}

const hookInstalled = (app: Page, url: string) => app.frame({ url })!.evaluate(() => !!(window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.__au_devtools_installed__);

test.describe('Aurelia apps in iframes in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('the panel inspects the same-origin iframe app: tree, inspector, editing and hover highlight', async () => {
    const app = await openFrames(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(FRAME_OPTIONS), { timeout: 15000 }).toEqual(['Top frame (no Aurelia)', 'localhost:4173/', 'localhost:4174/']);
    expect(await panel.eval<string[]>(`[document.querySelector('.frame-select').getAttribute('aria-label'), document.querySelector('.frame-select').title]`)).toEqual(['Frame', "Choose which frame's Aurelia app to inspect"]);

    await chooseFrame(panel, 'localhost:4173/');
    expect(await hookInstalled(app, SAME)).toBe(true);
    await selectRow(panel, 'counter');
    await panel.eval(`(${propertyRow('value')}.querySelector('.property-value').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} .property-editor')`)).toBe(true);
    await panel.eval(`(() => { const input = document.querySelector('${INSPECTOR} .property-editor'); input.value = '7'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
    const frame = app.frameLocator('iframe[title="Embedded app"]');
    await expect(frame.locator('counter .counter-value').first()).toHaveText('7');

    await panel.eval(`(${ROW('counter')}.dispatchEvent(new MouseEvent('mouseenter')), true)`);
    await expect(frame.locator('au-devtools-overlay')).toHaveAttribute('data-component', 'counter');
    expect(await app.locator('au-devtools-overlay').count()).toBe(0);
    panel.close();
  });

  test('the panel inspects the cross-origin iframe and falls back to the top frame when the frame is removed', async () => {
    const app = await openFrames(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(FRAME_OPTIONS), { timeout: 15000 }).toContain('localhost:4174/');
    await chooseFrame(panel, 'localhost:4174/');
    expect(await hookInstalled(app, CROSS)).toBe(true);
    await selectRow(panel, 'counter');

    await app.evaluate(() => document.querySelector('iframe[title="Embedded production app"]')!.remove());
    await expect.poll(() => panel.eval<string>(ANNOUNCED), { timeout: 10000 }).toBe('The selected frame is gone. Showing the top frame.');
    await expect.poll(() => panel.eval<string[]>(FRAME_OPTIONS)).toEqual(['Top frame (no Aurelia)', 'localhost:4173/']);
    expect(await panel.eval<string>(`document.querySelector('.frame-select').selectedOptions[0].textContent.trim()`)).toBe('Top frame (no Aurelia)');
    panel.close();
  });

  test('the Elements sidebar follows the selected element into either iframe', async () => {
    const app = await openFrames(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const inspect = (url: string) => panel.eval(`new Promise((r) => chrome.devtools.inspectedWindow.eval("inspect(document.querySelector('counter'))", { frameURL: ${js(url)} }, () => r(true)))`);
    await inspect(SAME);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<number>(`(async () => {
      const Elements = await import('./panels/elements/elements.js');
      const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
      const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
      const ids = pane.tabIds().filter((id) => !builtIn.includes(id));
      if (ids.length) pane.selectTab(ids[0]);
      return ids.length;
    })()`), { timeout: 10000 }).toBe(1);
    let target: { webSocketDebuggerUrl: string } | undefined;
    await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sidebar.html')))).toBeTruthy();
    const sidebar = await connect(target!.webSocketDebuggerUrl);
    const sidebarFrame = () => sidebar.eval<string | null>(`document.querySelector('sidebar-app').$au['au:resource:custom-element'].viewModel.debugHost.frameURL`);
    const shown = () => sidebar.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`);
    await expect.poll(shown, { timeout: 15000 }).toBe('counter');
    expect(await sidebarFrame()).toBe(SAME);
    await expect.poll(() => hookInstalled(app, SAME)).toBe(true);

    await inspect(CROSS);
    await expect.poll(sidebarFrame, { timeout: 15000 }).toBe(CROSS);
    await expect.poll(shown).toBe('counter');
    await expect.poll(() => hookInstalled(app, CROSS)).toBe(true);
    sidebar.close();
    devtools.close();
    panel.close();
  });

  for (const [path, url, top] of [['frames.html', CROSS, 'localhost:4174'], ['frames-v1.html', 'http://localhost:4175/', 'localhost:4175']]) {
    test(`lists a cross-origin iframe app that moved with pushState by its current path, inspectable (${path})`, async () => {
      const app = await openFrames(context, path, [url]);
      await app.frame({ url })!.evaluate(() => history.pushState({}, '', '/moved'));
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string[]>(FRAME_OPTIONS), { timeout: 15000 }).toContain(`${top}/moved`);
      expect(await panel.eval<string[]>(FRAME_OPTIONS)).not.toContain(`${top}/ (cannot inspect)`);
      await chooseFrame(panel, `${top}/moved`);
      await selectRow(panel, 'counter');
      panel.close();
    });
  }

  test('Open in Aurelia panel in the Elements pane switches the panel to the iframe of the component', async () => {
    const app = await openFrames(context, 'frames.html', [SAME]);
    await app.frame({ url: SAME })!.evaluate(() => history.pushState({}, '', '/moved'));
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(FRAME_OPTIONS), { timeout: 15000 }).toContain('localhost:4173/moved');
    expect(await panel.eval<string>(`document.querySelector('.frame-select').selectedOptions[0].textContent.trim()`)).toBe('Top frame (no Aurelia)');
    await panel.eval(`new Promise((r) => chrome.devtools.inspectedWindow.eval("inspect(document.querySelector('user-card'))", { frameURL: ${js(SAME)} }, () => r(true)))`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<number>(`(async () => {
      const Elements = await import('./panels/elements/elements.js');
      const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
      const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
      const ids = pane.tabIds().filter((id) => !builtIn.includes(id));
      if (ids.length) pane.selectTab(ids[0]);
      return ids.length;
    })()`), { timeout: 10000 }).toBe(1);
    const sidebar = await connectSidebar(port);
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`), { timeout: 15000 }).toBe('user-card');
    expect(await sidebar.eval<string | null>(`document.querySelector('sidebar-app').$au['au:resource:custom-element'].viewModel.debugHost.frameURL`)).toBe(SAME);
    await sidebar.eval(`(document.querySelector('.open-panel-link').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('.frame-select').selectedOptions[0].textContent.trim()`), { timeout: 15000 }).toBe('localhost:4173/moved');
    await expect.poll(() => panel.eval<string>(`${ROW('user-card')}?.getAttribute('aria-selected')`), { timeout: 15000 }).toBe('true');
    sidebar.close();
    devtools.close();
    panel.close();
  });

  test('lists and inspects an Aurelia 1 app in an iframe', async () => {
    const V1 = 'http://localhost:4175/';
    await openFrames(context, 'frames-v1.html', [V1]);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(FRAME_OPTIONS), { timeout: 15000 }).toEqual(['Top frame (no Aurelia)', 'localhost:4175/']);
    await chooseFrame(panel, 'localhost:4175/');
    await selectRow(panel, 'counter');
    await expect.poll(() => panel.eval<string>(`document.querySelector('.panel-bar .toolbar-version')?.textContent.trim()`)).toBe('Aurelia 1');
    panel.close();
  });
});
