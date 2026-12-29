import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { connect, connectSidebar, frontend, launchWithDevTools, PANEL_VM, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// Aurelia apps inside iframes in real DevTools: inspectedWindow.eval with frameURL only exists there.
// frames.html (v2 fixture) has no app of its own, a same-origin iframe (4192) and a cross-origin one (4174); frames-v1.html embeds the v1 fixture (4175).
// The top frame has no app, so the frame rows of the Components tree start expanded.

const js = JSON.stringify;
const SAME = 'http://localhost:4192/';
const CROSS = 'http://localhost:4174/';
const V1 = 'http://localhost:4175/';
const MOVED = `${SAME}moved`;
const INSPECTOR = '#panel-components inspector-view';
const FRAME_ROWS = `[...document.querySelectorAll('#panel-components .tree-node.frame-row')].map((r) => r.querySelector('.node-name').textContent.trim())`;
const FRAME_LABEL = `document.querySelector('.panel-bar .toolbar-frame')?.textContent.trim() ?? null`;
// A row of the frame at `frame`: rows inside a frame have the id tree-<id>@<frame URL>, and a moved frame may be named by its new path
const ROW = (frame: string, name: string) =>
  `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.id.includes(${js(`@${frame}`)}) && r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const propertyRow = (name: string) =>
  `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;

async function openFrames(context: BrowserContext, path = 'frames.html', frames = [SAME, CROSS]): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(`http://localhost:4192/${path}`);
  for (const url of frames) await expect.poll(() => app.frame({ url })?.locator('counter').count() ?? 0, { timeout: 15000 }).toBeGreaterThan(0);
  return app;
}

async function selectRow(panel: Cdp, frame: string, name: string) {
  await expect.poll(() => panel.eval<boolean>(`!!${ROW(frame, name)}`), { timeout: 15000 }).toBe(true);
  await panel.eval(`(${ROW(frame, name)}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe(name);
}

// Later announcements replace the live region text, so every announcement is recorded
const recordAnnouncements = (panel: Cdp) => panel.eval(`(() => {
  const announcer = ${PANEL_VM}.announcer;
  const said = (window.__said = []);
  const announce = announcer.announce.bind(announcer);
  announcer.announce = (text) => (said.push(text), announce(text));
  return true;
})()`);

const hookInstalled = (app: Page, url: string) => app.frame({ url })!.evaluate(() => !!(window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.__au_devtools_installed__);

async function showElementsPane(port: string): Promise<Cdp> {
  const devtools = await frontend(port);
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

test.describe('Aurelia apps in iframes in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('lists and inspects an Aurelia 1 app in an iframe as a frame row', async () => {
    await openFrames(context, 'frames-v1.html', [V1]);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(FRAME_ROWS), { timeout: 15000 }).toEqual(['iframe localhost:4175/']);
    expect(await panel.eval<string | null>(`document.querySelector('#panel-components .tree-node.frame-row .node-kind')?.textContent.trim()`)).toBe('Aurelia 1');
    await selectRow(panel, V1, 'counter');
    await expect.poll(() => panel.eval<string | null>(FRAME_LABEL)).toBe('App in localhost:4175/');
    await expect.poll(() => panel.eval<string>(`${PANEL_VM}.versionLabel`)).toBe('Aurelia 1');
    expect(await panel.eval<number>(`document.querySelectorAll('.panel-bar select').length`)).toBe(0);
    panel.close();
  });

  test('frame rows of the same-origin iframe app: inspector, editing and hover highlight inside the iframe', async () => {
    const app = await openFrames(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(FRAME_ROWS), { timeout: 15000 }).toEqual(['iframe localhost:4192/', 'iframe localhost:4174/']);
    expect(await hookInstalled(app, SAME)).toBe(true);

    await selectRow(panel, SAME, 'counter');
    await expect.poll(() => panel.eval<string | null>(FRAME_LABEL)).toBe('App in localhost:4192/');
    await panel.eval(`(${propertyRow('value')}.querySelector('.property-value').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} .property-editor')`)).toBe(true);
    await panel.eval(`(() => { const input = document.querySelector('${INSPECTOR} .property-editor'); input.value = '7'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
    const frame = app.frameLocator('iframe[title="Embedded app"]');
    await expect(frame.locator('counter .counter-value').first()).toHaveText('7');

    await panel.eval(`(${ROW(SAME, 'counter')}.dispatchEvent(new MouseEvent('mouseenter')), true)`);
    await expect(frame.locator('au-devtools-overlay')).toHaveAttribute('data-component', 'counter');
    expect(await app.locator('au-devtools-overlay').count()).toBe(0);
    panel.close();
  });

  test('inspects the cross-origin iframe and drops its row when the iframe is removed', async () => {
    const app = await openFrames(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await selectRow(panel, CROSS, 'counter');
    expect(await hookInstalled(app, CROSS)).toBe(true);
    await expect.poll(() => panel.eval<string | null>(FRAME_LABEL)).toBe('App in localhost:4174/');

    await recordAnnouncements(panel);
    await app.evaluate(() => document.querySelector('iframe[title="Embedded production app"]')!.remove());
    await expect.poll(() => panel.eval<string[]>('window.__said'), { timeout: 10000 }).toContain('The frame of the selected component is gone.');
    await expect.poll(() => panel.eval<string[]>(FRAME_ROWS)).toEqual(['iframe localhost:4192/']);
    // The top frame has no app, so the other tabs read the remaining iframe app
    await expect.poll(() => panel.eval<string | null>(FRAME_LABEL)).toBe('App in localhost:4192/');
    panel.close();
  });

  test('the Elements sidebar follows the selected element into either iframe', async () => {
    const app = await openFrames(context);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const inspect = (url: string) => panel.eval(`new Promise((r) => chrome.devtools.inspectedWindow.eval("inspect(document.querySelector('counter'))", { frameURL: ${js(url)} }, () => r(true)))`);
    await inspect(SAME);
    const devtools = await showElementsPane(port);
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

  for (const [path, url, top] of [['frames-v1.html', V1, 'localhost:4175'], ['frames.html', CROSS, 'localhost:4174']]) {
    test(`lists a cross-origin iframe app that moved with pushState by its current path, inspectable (${path})`, async () => {
      const app = await openFrames(context, path, [url]);
      await app.frame({ url })!.evaluate(() => history.pushState({}, '', '/moved'));
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string[]>(FRAME_ROWS), { timeout: 15000 }).toContain(`iframe ${top}/moved`);
      expect(await panel.eval<string[]>(FRAME_ROWS)).not.toContain(`iframe ${top}/ (cannot inspect)`);
      await selectRow(panel, url, 'counter');
      panel.close();
    });
  }

  test('Elements pane in a same-origin iframe', async () => {
    const app = await openFrames(context, 'frames.html', [SAME]);
    await app.frame({ url: SAME })!.evaluate(() => history.pushState({}, '', '/moved'));
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(FRAME_ROWS), { timeout: 15000 }).toContain('iframe localhost:4192/moved');
    // DevTools may track the frame at its pushState url; the element is inspected at the url DevTools finds it at (inspect() itself answers no value)
    const inspect = (frame: string) => panel.eval<string>(`new Promise((r) => chrome.devtools.inspectedWindow.eval("inspect(document.querySelector('user-card'))", { frameURL: ${js(frame)} }, (x, e) => r(e?.code ?? 'ok')))`);
    const inspectedAt = (await inspect(SAME)) !== 'E_NOTFOUND' ? SAME : MOVED;
    if (inspectedAt === MOVED) expect(await inspect(MOVED)).not.toBe('E_NOTFOUND');
    const devtools = await showElementsPane(port);
    const sidebar = await connectSidebar(port);
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`), { timeout: 15000 }).toBe('user-card');
    expect(await sidebar.eval<string | null>(`document.querySelector('sidebar-app').$au['au:resource:custom-element'].viewModel.debugHost.frameURL`)).toBe(inspectedAt);
    sidebar.close();
    devtools.close();
    panel.close();
  });

  for (const [path, url, version] of [['frames.html', SAME, 'Aurelia 2'], ['frames-v1.html', V1, 'Aurelia 1']]) {
    test(`a reload of the iframe alone is a new page: Caused by of an old message selects the row of its own document (${version})`, async () => {
      const app = await openFrames(context, path, [url]);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await selectRow(panel, url, 'counter');
      await expect.poll(() => panel.eval<string | null>(`${PANEL_VM}.selectedFrame`)).toBe(url);
      const frame = () => app.frame({ url })!;
      const recording = () => frame().evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.configureTimeline?.().recording === true && (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog().recording === true).catch(() => false);
      const click = () => frame().evaluate(() => (document.querySelector('counter .increment') as HTMLElement).click());
      const messagePages = () => panel.eval<number[]>(`${PANEL_VM}.messagingTab.messages.filter((m) => m.name === 'counter:changed').map((m) => m.page)`);
      const clickPages = () => panel.eval<number[]>(`${PANEL_VM}.timelineTab.items.filter((item) => item.row.title === 'click').map((item) => item.page)`);

      await expect.poll(() => panel.eval<boolean>(`!!${PANEL_VM}.messagingTab && !!${PANEL_VM}.timelineTab`)).toBe(true);
      await panel.eval(`(${PANEL_VM}.messagingTab.preserveLog = true, ${PANEL_VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(recording, { timeout: 15000 }).toBe(true);
      await click();
      await expect.poll(clickPages, { timeout: 15000 }).toEqual([0]);
      await panel.eval(`(${PANEL_VM}.activeTab = 'messaging', true)`);
      await expect.poll(messagePages, { timeout: 15000 }).toEqual([0]);

      await frame().evaluate(() => { (window as any).__beforeReload = true; setTimeout(() => location.reload()); });
      await expect.poll(() => frame().evaluate(() => !(window as any).__beforeReload && !!document.querySelector('counter .increment')).catch(() => false), { timeout: 15000 }).toBe(true);
      await expect.poll(() => panel.eval<number[]>(`[${PANEL_VM}.timelineTab.page, ${PANEL_VM}.messagingTab.page, ${PANEL_VM}.storeTab?.page ?? 1]`), { timeout: 15000 }).toEqual([1, 1, 1]);
      await expect.poll(recording, { timeout: 15000 }).toBe(true);
      await click();
      await expect.poll(messagePages, { timeout: 15000 }).toEqual([1, 0]);
      await expect.poll(clickPages, { timeout: 15000 }).toEqual([0, 1]);

      for (const [at, page] of [[1, 0], [0, 1]]) {
        await panel.eval(`(${PANEL_VM}.activeTab = 'messaging', [...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].filter((el) => el.querySelector('.messaging-message-name')?.textContent === 'counter:changed')[${at}].click(), true)`);
        await expect.poll(() => panel.eval<number | undefined>(`${PANEL_VM}.messagingTab.selectedMessage?.page`)).toBe(page);
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-messaging .cause-line button.link-btn')`)).toBe(true);
        await panel.eval(`(document.querySelector('#panel-messaging .cause-line button.link-btn').click(), true)`);
        await expect.poll(() => panel.eval<unknown[]>(`[${PANEL_VM}.activeTab, ${PANEL_VM}.timelineTab.selected?.row.title, ${PANEL_VM}.timelineTab.selected?.page]`)).toEqual(['timeline', 'click', page]);
      }
      panel.close();
    });
  }

  for (const [path, url, version] of [['frames.html', SAME, 'Aurelia 2'], ['frames-v1.html', V1, 'Aurelia 1']]) {
    test(`a reload of the iframe alone keeps the second user-card selected and ends the picker (${version})`, async () => {
      const app = await openFrames(context, path, [url]);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const cards = `[...document.querySelectorAll('#panel-components [role=treeitem]')].filter((r) => r.id.includes(${js(`@${url}`)}) && r.querySelector('.node-name').textContent.trim() === 'user-card')`;
      const selected = `${cards}.findIndex((r) => r.getAttribute('aria-selected') === 'true')`;
      const pick = `document.querySelector('.panel-bar button[aria-label="Pick a component on the page"]')`;
      await expect.poll(() => panel.eval<number>(`${cards}.length`), { timeout: 15000 }).toBeGreaterThan(1);
      await panel.eval(`(${cards}[1].querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<number>(selected)).toBe(1);
      await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
      await panel.eval(`(${pick}.click(), true)`);
      // The debug host knows the first document of the frame before that one goes
      await expect.poll(() => panel.eval<unknown[]>(`[${pick}.getAttribute('aria-pressed'), ${PANEL_VM}.debugHost.picking, ${PANEL_VM}.debugHost.frameOrigin !== null]`)).toEqual(['true', true, true]);

      await recordAnnouncements(panel);
      await app.frame({ url })!.evaluate(() => { setTimeout(() => location.reload()); });
      await expect.poll(() => panel.eval<string[]>('window.__said'), { timeout: 20000 }).toContain('Selected user-card again after the page reloaded.');
      await expect.poll(() => panel.eval<number>(selected)).toBe(1);
      await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
      expect(await panel.eval<string | null>(`${pick}.getAttribute('aria-pressed')`)).toBe('false');
      expect(await panel.eval<string[]>('window.__said')).not.toContain('The frame of the selected component is gone.');
      panel.close();
    });
  }

  for (const [path, url, version] of [['frames.html', SAME, 'Aurelia 2'], ['frames-v1.html', V1, 'Aurelia 1']]) {
    test(`ten reloads of the iframe alone never count as its removal (${version})`, async () => {
      const app = await openFrames(context, path, [url]);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await selectRow(panel, url, 'counter');
      await expect.poll(() => panel.eval<unknown[]>(`[${PANEL_VM}.selectedFrame, ${PANEL_VM}.debugHost.frameOrigin !== null]`)).toEqual([url, true]);
      await recordAnnouncements(panel);
      // Asks the frame all the time, so that some questions meet it without a document
      await panel.eval(`(window.__asking = setInterval(() => ${PANEL_VM}.debugHost.getErrorCounts(), 5), true)`);
      const frame = () => app.frame({ url })!;
      for (let i = 0; i < 10; i++) {
        await frame().evaluate(() => { (window as any).__beforeReload = true; setTimeout(() => location.reload()); });
        await expect.poll(() => frame().evaluate(() => !(window as any).__beforeReload && !!document.querySelector('counter .increment')).catch(() => false), { timeout: 15000 }).toBe(true);
      }
      await panel.eval('(clearInterval(window.__asking), true)');
      await expect.poll(() => panel.eval<number>(`${PANEL_VM}.debugHost.awaitedFrames.size`), { timeout: 15000 }).toBe(0);
      await expect.poll(() => panel.eval<boolean>(`${ROW(url, 'counter')}?.getAttribute('aria-selected') === 'true'`), { timeout: 20000 }).toBe(true);
      expect(await panel.eval<string | null>(`${PANEL_VM}.selectedFrame`)).toBe(url);
      expect(await panel.eval<string[]>('window.__said')).not.toContain('The frame of the selected component is gone.');
      panel.close();
    });
  }

  test('a page without iframes shows no frame row and no App in label', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-components [role=treeitem]').length`), { timeout: 15000 }).toBeGreaterThan(0);
    expect(await panel.eval<number>(`document.querySelectorAll('#panel-components .tree-node.frame-row').length`)).toBe(0);
    expect(await panel.eval<string | null>(FRAME_LABEL)).toBeNull();
    panel.close();
  });
});
