import fs from 'fs';
import path from 'path';
import type { BrowserContext, Page } from '@playwright/test';
import { test as extensionTest, expect } from '../helpers/extension-fixture';
import { test as plainTest } from '@playwright/test';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { type Cdp, connect, connectSidebar, frontend, inspectInElements, launchWithDevTools, showPanel, targets } from '../helpers/devtools-cdp';

// Writes the screenshots of the Antora user docs (docs/antora/modules/ROOT/images); see e2e/docs/playwright.config.ts.

const IMAGES = path.join(__dirname, '..', '..', 'docs', 'antora', 'modules', 'ROOT', 'images');
// STORE=1 writes only the Chrome Web Store images (docs/store) instead of the guide images
const STORE = !!process.env.STORE;
// The shots show a panel that has been used: no first-run hint on Overview
const hideFirstRunHint = () => {
  if (location.pathname === '/panel.html') localStorage.setItem('au-devtools.panel.first-run-hint', 'false');
};
const STORE_DIR = path.join(__dirname, '..', '..', 'docs', 'store');
const shot = (panel: Page, name: string) => panel.screenshot({ path: path.join(IMAGES, `${name}.png`) });
const tab = (panel: Page, id: string) => panel.locator(`#panel-${id}`);

async function open(context: BrowserContext, extensionId: string, tabId: string, url?: string) {
  const opened = await openBridgedPanel(context, extensionId, { tab: tabId, url });
  await opened.panel.evaluate(() => {
    const w = window as any;
    w.__vm.debugHost.watchComponent = (id: string) => w.__hookCall('watchComponent', [id]).then((r: unknown) => r === true);
    w.__vm.debugHost.unwatchComponent = (id: string) => w.__hookCall('unwatchComponent', [id]);
    w.__vm.debugHost.getEnhancedDISnapshot = (key: string) => w.__hookCall('getEnhancedDISnapshot', [key]);
    w.__vm.debugHost.selectComponentByKey = async (key: string) => {
      const info = await w.__hookCall('getComponentByKey', [key]);
      w.__vm.onElementPicked({ customElementInfo: info, customAttributesInfo: [] });
    };
  });
  await opened.panel.evaluate(async (href) => {
    const w = window as any;
    w.__vm.debugHost.getPageUrl = async () => href;
    await w.__vm.refreshStars();
  }, opened.app.url());
  return opened;
}

async function selectComponent(panel: Page, name: string) {
  await panel.locator(`#panel-components [role="treeitem"][aria-label^="${name}"]`).first().click();
  await expect(panel.locator('#panel-components inspector-view .component-name').first()).toHaveText(name);
}

async function devtoolsShot(devtools: Cdp, name: string) {
  await new Promise((resolve) => setTimeout(resolve, 1500));
  const clip = await devtools.eval<{ x: number; y: number; width: number; height: number }>(`(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    const { x, y, width, height } = UI.InspectorView.InspectorView.instance().tabbedPane.element.getBoundingClientRect();
    return { x, y, width, height };
  })()`);
  const { data } = (await devtools.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 1 } })).result;
  fs.writeFileSync(path.join(IMAGES, `${name}.png`), Buffer.from(data, 'base64'));
}

async function componentsScene(context: BrowserContext, extensionId: string) {
  const { panel } = await open(context, extensionId, 'components');
  await selectComponent(panel, 'user-card');
  const star = panel.locator('#panel-components inspector-view .star-btn');
  if ((await star.getAttribute('aria-pressed')) !== 'true') await star.click();
  await expect(panel.locator('#panel-components .node-kind.starred').first()).toBeVisible();
  return panel;
}

async function timelineScene(context: BrowserContext, extensionId: string) {
  const { app, panel } = await open(context, extensionId, 'timeline');
  await tab(panel, 'timeline').locator('.record-btn').click();
  await clickInPage(app, 'counter .increment');
  await clickInPage(app, '.nav-about');
  await app.waitForTimeout(300);
  await clickInPage(app, 'counter .increment');
  await clickInPage(app, '.add-user-btn');
  const rows = tab(panel, 'timeline').getByRole('option');
  await expect.poll(() => rows.count()).toBeGreaterThan(4);
  await rows.filter({ hasText: 'counter:changed' }).first().click();
  return panel;
}

async function profilerScene(context: BrowserContext, extensionId: string) {
  const { app, panel } = await open(context, extensionId, 'profiler');
  const profiler = tab(panel, 'profiler');
  const record = profiler.locator('button.record-btn');
  await record.click();
  await expect(record).toHaveAttribute('aria-pressed', 'true');
  await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
  await expect(app.locator('p.user-name')).not.toBeEmpty();
  await app.waitForTimeout(300);
  await record.click();
  await profiler.getByRole('tree', { name: 'Waterfall' }).getByRole('treeitem', { name: /^user-detail loading\(\)/ }).click();
  await expect(profiler.locator('.profiler-detail-heading')).toHaveText('user-detail');
  await expect(profiler.locator('.profiler-detail-text').first()).toContainText('waits for GET /users/1.json');
  return panel;
}

async function leakCheckScene(context: BrowserContext, extensionId: string) {
  const { app, panel } = await open(context, extensionId, 'memory', '/?leak');
  // The bridged panel has no queryObjects; a CDP evaluate with the Command Line API runs the same garbage collection as real DevTools
  const cdp = await context.newCDPSession(app);
  const call = (method: string, gc: string) =>
    `(() => { ${gc} return window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.${method}({ window: getEventListeners(window), document: getEventListeners(document) }); })()`;
  await panel.exposeFunction('__leakCall', async (method: string) => {
    const expression = method === 'next' ? call('nextLeakCheck', '') : call('finishLeakCheck.bind(null, true)', 'queryObjects(function AureliaDevtoolsGc() {});');
    return (await cdp.send('Runtime.evaluate', { expression, includeCommandLineAPI: true, returnByValue: true })).result.value;
  });
  await panel.evaluate(() => {
    const w = window as any;
    w.__vm.debugHost.startLeakCheck = () => w.__hookCall('startLeakCheck', []);
    w.__vm.debugHost.nextLeakCheck = () => w.__leakCall('next');
    w.__vm.debugHost.finishLeakCheck = () => w.__leakCall('finish');
  });
  const memory = tab(panel, 'memory');
  const toggleTwice = async () => {
    await clickInPage(app, '.toggle-leaky');
    await expect(app.locator('.leaky-panel')).toHaveCount(0);
    await clickInPage(app, '.toggle-leaky');
    await expect(app.locator('.leaky-panel')).toBeVisible();
  };
  await memory.getByRole('button', { name: 'Check for leaks' }).click();
  await memory.getByRole('button', { name: 'Start' }).click();
  await expect(memory.locator('.leak-step-heading')).toHaveText('Step 2 of 3');
  await toggleTwice();
  await memory.getByRole('button', { name: 'Next' }).click();
  await expect(memory.locator('.leak-step-heading')).toHaveText('Step 3 of 3');
  await toggleTwice();
  await memory.getByRole('button', { name: 'Check', exact: true }).click();
  await expect(memory.locator('.leak-result-heading')).toHaveText('1 removed component is still in memory');
  return panel;
}

/** Real DevTools on the v2 fixture, user-card selected in Elements, the Aurelia pane shown in its sidebar. */
async function elementsPaneScene(port: string) {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  panel.close();
  return inspectInElements(port, 'user-card');
}

extensionTest.describe('docs screenshots (Aurelia panel)', () => {
  extensionTest.skip(STORE, 'STORE=1 writes only the store images');
  extensionTest.beforeEach(({ context }) => context.addInitScript(hideFirstRunHint));

  extensionTest('components, light and dark', async ({ context, extensionId }) => {
    const panel = await componentsScene(context, extensionId);
    await panel.waitForTimeout(500);
    await shot(panel, 'components');
    await panel.emulateMedia({ colorScheme: 'dark' });
    await expect(panel.locator('html')).toHaveClass(/dark/);
    await panel.waitForTimeout(300);
    await shot(panel, 'components-dark');
  });

  extensionTest('reactivity', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'components');
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.getDataFlow = (id: string) => w.__hookCall('getDataFlow', [id]);
    });
    await selectComponent(panel, 'counter');
    const section = panel.locator('#panel-components section.reactivity');
    const header = section.locator('[data-section="reactivity"]');
    if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
    await expect(section.locator('[data-flow-property="value"] .flow-from .flow-link')).toHaveText('app · counter');
    await panel.waitForTimeout(300);
    await section.screenshot({ path: path.join(IMAGES, 'reactivity.png') });
    await section.locator('[data-flow-property="value"]').getByRole('button', { name: 'Show graph of value' }).click();
    await expect(panel.locator('.graph-box')).toHaveCount(8);
    await panel.locator('.graph-box[data-id="own:value"]').click();
    await panel.waitForTimeout(300);
    await shot(panel, 'reactivity-graph');
  });

  extensionTest('computed', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'components');
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.getComputedProperties = (key: string) => w.__hookCall('getComputedProperties', [key]);
      w.__vm.debugHost.readComputed = (key: string, name: string) => w.__hookCall('readComputed', [key, name]);
    });
    await selectComponent(panel, 'user-card');
    const internals = panel.locator('#panel-components [data-section="internals"]');
    if ((await internals.getAttribute('aria-expanded')) !== 'true') await internals.click();
    const section = panel.locator('#panel-components section:has(> [data-section="computed"])');
    const header = section.locator('[data-section="computed"]');
    if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
    await section.getByRole('button', { name: 'Read displayName' }).click();
    await expect(section.locator('.computed-row.setter .property-value').first()).toHaveText('"John Doe"');
    await expect(section.getByRole('button', { name: 'Read contact' })).toBeVisible();
    await panel.mouse.move(0, 0);
    await panel.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await panel.waitForTimeout(300);
    await section.screenshot({ path: path.join(IMAGES, 'computed.png') });
  });

  extensionTest('lifecycle hooks', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'components', '/users/1');
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.getLifecycleHooks = (key: string) => w.__hookCall('getLifecycleHooks', [key]);
    });
    await selectComponent(panel, 'user-detail');
    const internals = panel.locator('#panel-components [data-section="internals"]');
    if ((await internals.getAttribute('aria-expanded')) !== 'true') await internals.click();
    const section = panel.locator('#panel-components section:has(> [data-section="lifecycle"])');
    const header = section.locator('[data-section="lifecycle"]');
    if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
    await expect(section.locator('.hook-class-row')).toHaveText('also runs AuditHooks.loading()');
    await panel.waitForTimeout(300);
    await section.screenshot({ path: path.join(IMAGES, 'lifecycle-hooks.png') });
  });

  extensionTest('startup', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'components');
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.getLifecycleHooks = (key: string) => w.__hookCall('getLifecycleHooks', [key]);
      return w.__vm.profilerTab.start();
    });
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
    await expect(app.locator('p.user-name')).not.toBeEmpty();
    await app.waitForTimeout(300);
    await panel.evaluate(() => (window as any).__vm.profilerTab.stop());
    await selectComponent(panel, 'user-detail');
    const internals = panel.locator('#panel-components [data-section="internals"]');
    if ((await internals.getAttribute('aria-expanded')) !== 'true') await internals.click();
    const section = panel.locator('#panel-components section:has(> [data-section="lifecycle"])');
    const header = section.locator('[data-section="lifecycle"]');
    if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
    await expect(section.locator('.startup-total')).toBeVisible();
    await panel.waitForTimeout(300);
    await section.locator('startup-line').screenshot({ path: path.join(IMAGES, 'startup.png') });
  });

  extensionTest('declared in', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'components', '/?slots');
    const frameBox = panel.locator('#panel-components [role="treeitem"][aria-label^="frame-box"]');
    await frameBox.click();
    await panel.locator('#panel-components [role="treeitem"][aria-label^="frame-box"] ~ [role="treeitem"][aria-label^="user-card"]').first().click();
    await expect(panel.locator('#panel-components inspector-view .declared-in')).toContainText('Declared in app');
    await panel.waitForTimeout(300);
    await panel.locator('#panel-components inspector-view .component-header').screenshot({ path: path.join(IMAGES, 'declared-in.png') });
  });

  extensionTest('date editing', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'components');
    await selectComponent(panel, 'plain-note');
    const name = panel.locator('.property-name', { hasText: /^createdAt$/ });
    const row = panel.locator('#panel-components inspector-view .property-row', { has: name });
    await row.locator('.property-value').click();
    await expect(row.locator('input[type="datetime-local"]')).toBeFocused();
    await expect(row.locator('.date-zone')).toHaveText(/^\(UTC/);
    await panel.waitForTimeout(300);
    await row.locator('xpath=ancestor::section[1]').screenshot({ path: path.join(IMAGES, 'date-editing.png') });
  });

  extensionTest('more actions with open template', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'components');
    // the bridged panel has no DevTools resources to search; real DevTools finds this file (open-template-devtools.spec.ts),
    // and in a build it holds only the compiled template module, so there is no Sources url
    await panel.evaluate(() => {
      (window as any).__vm.debugHost.findTemplate = async () => ({ file: { relative: 'src/components/user-card.html' }, line: 1, column: 1 });
    });
    await selectComponent(panel, 'user-card');
    await panel.locator('#panel-components inspector-view button[aria-label="More actions"]').click();
    await expect(panel.locator('#panel-components inspector-view [role="menuitem"]', { hasText: 'Open template in editor' })).toBeVisible();
    await panel.waitForTimeout(300);
    await shot(panel, 'more-actions');
  });

  extensionTest('cached component', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'components');
    await panel.evaluate(() => (window as any).__vm.applySetting('treeCached', true));
    await clickInPage(app, '.toggle-panel-btn');
    await expect(app.locator('toggled-panel')).toHaveCount(0);
    // the bridged panel gets no tree-changed push, so the tree is read again by hand
    await panel.evaluate(() => (window as any).__vm.componentsTab.loadComponentTree());
    const cached = panel.locator('#panel-components [role="treeitem"][aria-label="toggled-panel, cached"]');
    await expect(cached).toBeVisible();
    await cached.click();
    await expect(panel.locator('#panel-components .inspector-note')).toHaveText('Hidden by if: shows again when its condition is true.');
    await panel.waitForTimeout(500);
    await shot(panel, 'cached-component');
  });

  extensionTest('cached rows, dark', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'components', '/?branches');
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.applySetting('treeCached', true);
      w.__vm.debugHost.getTemplateSnapshot = (key: string) => w.__hookCall('getTemplateSnapshot', [key]);
    });
    await clickInPage(app, '.next-case-btn');
    await clickInPage(app, '.resolve-branch-btn');
    await panel.evaluate(() => (window as any).__vm.componentsTab.loadComponentTree());
    const cached = panel.locator('#panel-components [role="treeitem"][aria-label*="cached"]').last();
    await expect(cached).toBeVisible();
    await selectComponent(panel, 'app');
    for (const section of ['internals', 'template']) {
      const header = panel.locator(`#panel-components inspector-view [data-section="${section}"]`);
      if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
    }
    const inactive = panel.locator('#panel-components inspector-view .controller-row.inactive').first();
    await inactive.scrollIntoViewIfNeeded();
    await cached.scrollIntoViewIfNeeded();
    await panel.emulateMedia({ colorScheme: 'dark' });
    await expect(panel.locator('html')).toHaveClass(/dark/);
    await panel.waitForTimeout(500);
    await shot(panel, 'cached-rows-dark');
  });

  extensionTest('force branch', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'components', '/?branches');
    const id = await app.evaluate(() => {
      type Node = { name: string; componentId: string; children: Node[] };
      const chip = (n: Node): boolean => n.name === 'role-chip' || n.children.some(chip);
      const find = (nodes: Node[]): string | null => nodes.reduce<string | null>((found, n) => found ?? (n.name === 'promise' && n.children.some(chip) ? n.componentId : find(n.children)), null);
      return find((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2().apps);
    });
    await panel.evaluate((componentId) => (window as any).__vm.componentsTab.selectComponent(componentId), id!);
    const line = panel.locator('#panel-components inspector-view .force-line');
    await line.getByRole('button', { name: 'Rejected' }).click();
    await expect(line.getByRole('button', { name: 'Rejected' })).toHaveAttribute('aria-pressed', 'true');
    await panel.evaluate(() => (window as any).__vm.componentsTab.loadComponentTree());
    await expect(panel.locator('#panel-components [role="treeitem"][aria-selected="true"]')).toHaveAttribute('aria-label', /forced/);
    await panel.waitForTimeout(500);
    await shot(panel, 'force-branch');
  });

  extensionTest('components sort:updates', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'components');
    await panel.evaluate(() => (window as any).__vm.applySetting('updateHighlight', true));
    for (let n = 0; n < 5; n++) await clickInPage(app, 'counter button.increment');
    await expect(panel.locator('#panel-components .node-kind.count').first()).toBeVisible();
    await panel.locator('#panel-components .tree-search input').fill('sort:updates');
    await expect(panel.locator('#panel-components [role="treeitem"]').first()).toHaveAttribute('aria-label', /^counter,/);
    await panel.waitForTimeout(500);
    await shot(panel, 'components-sort-updates');
  });

  extensionTest('timeline', async ({ context, extensionId }) => {
    const panel = await timelineScene(context, extensionId);
    await panel.waitForTimeout(500);
    await shot(panel, 'timeline');
  });

  extensionTest('timeline columns', async ({ context, extensionId }) => {
    const panel = await timelineScene(context, extensionId);
    const timeline = tab(panel, 'timeline');
    const type = timeline.getByRole('separator', { name: 'Type column width' });
    await type.focus();
    for (let i = 0; i < 4; i++) await type.press('ArrowRight');
    await timeline.locator('.timeline-header .column-menu-btn').click();
    await expect(panel.getByRole('menu', { name: 'Columns' })).toBeVisible();
    await panel.waitForTimeout(300);
    await shot(panel, 'timeline-columns');
  });

  extensionTest('profiler, light, dark and narrow', async ({ context, extensionId }) => {
    const panel = await profilerScene(context, extensionId);
    await panel.waitForTimeout(500);
    await shot(panel, 'profiler');
    await panel.emulateMedia({ colorScheme: 'dark' });
    await expect(panel.locator('html')).toHaveClass(/dark/);
    await panel.waitForTimeout(300);
    await shot(panel, 'profiler-dark');
    await panel.emulateMedia({ colorScheme: 'light' });
    await panel.setViewportSize({ width: 360, height: 720 });
    await panel.waitForTimeout(500);
    await shot(panel, 'profiler-narrow');
  });

  extensionTest('profiler drag zoom', async ({ context, extensionId }) => {
    const panel = await profilerScene(context, extensionId);
    const ruler = tab(panel, 'profiler').locator('.wf-ruler .wf-track');
    await ruler.scrollIntoViewIfNeeded();
    const box = (await ruler.boundingBox())!;
    const y = box.y + box.height / 2;
    await panel.mouse.move(box.x + box.width * 0.45, y);
    await panel.mouse.down();
    await panel.mouse.move(box.x + box.width * 0.7, y, { steps: 5 });
    await expect(tab(panel, 'profiler').locator('.wf-band')).toBeVisible();
    await panel.waitForTimeout(300);
    await shot(panel, 'profiler-drag-zoom');
    await panel.mouse.up();
  });

  extensionTest('profiler request read', async ({ context, extensionId }) => {
    const panel = await profilerScene(context, extensionId);
    const profiler = tab(panel, 'profiler');
    await profiler.getByRole('tree', { name: 'Waterfall' }).getByRole('treeitem', { name: /^GET \/users\/1\.json, / }).click();
    await expect(profiler.locator('.profiler-detail-meta')).toContainText('read');
    await panel.waitForTimeout(500);
    await shot(panel, 'profiler-request-read');
  });

  extensionTest('profiler bindings', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'profiler');
    const profiler = tab(panel, 'profiler');
    const record = profiler.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await app.bringToFront();
    await app.locator('counter .increment').first().scrollIntoViewIfNeeded();
    await app.locator('counter .increment').first().click();
    await app.waitForTimeout(300);
    await panel.bringToFront();
    await record.click();
    await profiler.getByRole('tree', { name: 'Waterfall' }).getByRole('treeitem', { name: /^counter: / }).click();
    await expect(profiler.locator('.profiler-detail-text').first()).toContainText(' → ');
    await panel.waitForTimeout(500);
    await shot(panel, 'profiler-bindings');
  });

  extensionTest('profiler slow interactions', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'profiler');
    const profiler = tab(panel, 'profiler');
    const record = profiler.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await app.bringToFront();
    await app.locator('.slow-click-btn').scrollIntoViewIfNeeded();
    await app.locator('.slow-click-btn').click();
    await app.waitForTimeout(500);
    await panel.bringToFront();
    await record.click();
    await profiler.getByRole('option', { name: 'Slow interactions (1)' }).click();
    await expect(profiler.locator('.profiler-detail-heading')).toHaveText('click on button "Slow click" in app');
    await panel.waitForTimeout(500);
    await shot(panel, 'profiler-interactions');
  });

  extensionTest('profiler long frames', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'profiler', '/?slowscript');
    const profiler = tab(panel, 'profiler');
    const record = profiler.locator('button.record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await app.bringToFront();
    await app.locator('.slow-script-btn').scrollIntoViewIfNeeded();
    await app.locator('.slow-script-btn').click();
    await app.waitForTimeout(500);
    await panel.bringToFront();
    await record.click();
    await expect.poll(() => panel.evaluate(() => (document.querySelector('#panel-profiler profiler-tab') as any).$au['au:resource:custom-element'].viewModel.profile?.activities.some((a: any) => a.frames?.some((f: any) => f.script?.url)) ?? false)).toBe(true);
    await panel.evaluate(() => {
      const vm = (document.querySelector('#panel-profiler profiler-tab') as any).$au['au:resource:custom-element'].viewModel;
      vm.selectActivity(vm.profile.activities.findIndex((a: any) => a.frames?.some((f: any) => f.script?.url)));
    });
    await expect(profiler.locator('.profiler-frame-text').first()).toContainText('Longest script: busyScript');
    await panel.waitForTimeout(500);
    await shot(panel, 'profiler-long-frames');
  });

  extensionTest('profiler compare', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'profiler');
    const profiler = tab(panel, 'profiler');
    const record = profiler.locator('button.record-btn');
    const recordUser1 = async () => {
      await record.click();
      await expect(record).toHaveAttribute('aria-pressed', 'true');
      await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('users/1'));
      await expect(app.locator('p.user-name')).not.toBeEmpty();
      await app.waitForTimeout(300);
      await record.click();
      await expect(profiler.getByRole('option', { name: /^Navigation to \/users\/1/ })).toBeVisible();
    };
    await recordUser1();
    const more = profiler.getByRole('button', { name: 'More actions' });
    await more.click();
    const [download] = await Promise.all([panel.waitForEvent('download'), profiler.getByRole('menuitem', { name: 'Save' }).click()]);
    const name = download.suggestedFilename();
    const buffer = fs.readFileSync(await download.path());
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('about'));
    await app.waitForTimeout(300);
    await recordUser1();
    await profiler.getByRole('option', { name: /^Navigation to \/users\/1/ }).click();
    await more.click();
    const [chooser] = await Promise.all([panel.waitForEvent('filechooser'), profiler.getByRole('menuitem', { name: 'Compare…' }).click()]);
    await chooser.setFiles({ name, mimeType: 'application/json', buffer });
    await expect(profiler.getByRole('table', { name: 'Differences' })).toBeVisible();
    await panel.waitForTimeout(500);
    await shot(panel, 'profiler-compare');
  });

  extensionTest('memory, light and dark', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'memory');
    // The bridged panel has no Command Line API; a CDP evaluate with it gives the counts real DevTools shows
    const cdp = await context.newCDPSession(app);
    const counts = `(() => { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; return h.getMemoryCounts({ window: getEventListeners(window), document: getEventListeners(document) }); })()`;
    await panel.exposeFunction('__memoryCounts', async () => (await cdp.send('Runtime.evaluate', { expression: counts, includeCommandLineAPI: true, returnByValue: true })).result.value);
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.getMemoryCounts = () => w.__memoryCounts();
      (document.querySelector('memory-tab') as any).$au['au:resource:custom-element'].viewModel.canCollectGarbage = true;
    });
    const memory = tab(panel, 'memory');
    const take = memory.getByRole('button', { name: 'Take snapshot' });
    await take.click();
    await expect(memory.locator('thead th')).toHaveCount(3);
    await clickInPage(app, '.add-user-btn');
    await app.waitForTimeout(300);
    await expect(take).toBeEnabled();
    await take.click();
    await expect(memory.locator('tbody tr').first().locator('td').last()).toHaveText('+1');
    await panel.waitForTimeout(500);
    await shot(panel, 'memory');
    await panel.emulateMedia({ colorScheme: 'dark' });
    await expect(panel.locator('html')).toHaveClass(/dark/);
    await panel.waitForTimeout(300);
    await shot(panel, 'memory-dark');
  });

  extensionTest('memory creations', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'memory');
    await panel.evaluate(() => {
      const w = window as any;
      w.__vm.debugHost.startCreations = () => w.__pluginCall('startCreations', []);
      w.__vm.debugHost.stopCreations = () => w.__pluginCall('stopCreations', []);
      w.__vm.debugHost.getCreations = () => w.__pluginCall('getCreations', [false]);
    });
    const memory = tab(panel, 'memory');
    const record = memory.locator('.memory-record-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    for (let i = 0; i < 3; i++) await clickInPage(app, '.add-user-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'false');
    const frame = memory.locator('creation-flame [role=treeitem][data-name$="addUser"]');
    await frame.click();
    await expect(memory.locator('.flame-detail')).toBeVisible();
    await panel.waitForTimeout(300);
    await shot(panel, 'memory-creations');
  });

  extensionTest('memory leak check', async ({ context, extensionId }) => {
    const panel = await leakCheckScene(context, extensionId);
    await panel.waitForTimeout(300);
    await shot(panel, 'memory-leak-check');
  });

  extensionTest('overview', async ({ context, extensionId }) => {
    const { panel } = await openBridgedPanel(context, extensionId, { url: '/?twoApps', tab: 'overview' });
    await expect(tab(panel, 'overview').locator('.overview-app')).toHaveCount(2);
    await expect(tab(panel, 'overview').getByRole('button', { name: /^Routes, \d+/ })).toBeVisible();
    await panel.waitForTimeout(300);
    await shot(panel, 'overview');
  });

  extensionTest('command palette', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'components');
    await expect(panel.locator('#panel-components [role="treeitem"][aria-label^="user-card"]').first()).toBeVisible();
    await panel.keyboard.press('Control+k');
    const field = panel.locator('command-palette [role="combobox"]');
    await expect(field).toBeFocused();
    await field.pressSequentially('user');
    await expect(panel.locator('command-palette .palette-label', { hasText: 'user-card' }).first()).toBeVisible();
    await panel.waitForTimeout(300);
    await shot(panel, 'command-palette');
  });

  extensionTest('plugins', async ({ context, extensionId }) => {
    const { panel } = await openBridgedPanel(context, extensionId, { url: '/?plugins', tab: 'plugins' });
    await panel.evaluate(() => (window as any).__vm.refreshOptionalTabs());
    const plugins = tab(panel, 'plugins');
    await plugins.getByRole('option', { name: /^Cart/ }).click();
    await expect(plugins.getByRole('button', { name: 'Add item' })).toBeVisible();
    await panel.waitForTimeout(500);
    await shot(panel, 'plugins');
  });

  extensionTest('i18n', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/forms?plugins', tab: 'i18n' });
    await panel.evaluate(() => (window as any).__vm.refreshOptionalTabs());
    await expect(app.locator('.forms-page')).toBeVisible();
    const i18n = tab(panel, 'i18n');
    await i18n.locator('.i18n-key', { hasText: /^forms\.subtitle$/ }).click();
    await expect(i18n.locator('.i18n-detail-key')).toHaveText('forms.subtitle');
    await panel.waitForTimeout(500);
    await shot(panel, 'i18n');
  });

  extensionTest('validation', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/forms?plugins', tab: 'validation' });
    await panel.evaluate(() => (window as any).__vm.refreshOptionalTabs());
    await expect(app.locator('.forms-page')).toBeVisible();
    const validation = tab(panel, 'validation');
    await validation.getByRole('button', { name: 'Validate', exact: true }).click();
    await expect(validation.locator('.validation-errors tbody tr')).toHaveCount(1);
    await panel.waitForTimeout(500);
    await shot(panel, 'validation');
  });

  extensionTest('plugins dialogs', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/forms?plugins', tab: 'plugins' });
    await panel.evaluate(() => (window as any).__vm.refreshOptionalTabs());
    await expect(app.locator('.forms-page')).toBeVisible();
    const plugins = tab(panel, 'plugins');
    await plugins.getByRole('option', { name: /^Dialogs/ }).click();
    await clickInPage(app, '.open-dialog');
    await expect(app.locator('.fixture-dialog')).toBeVisible();
    const row = plugins.locator('table.plugin-table tbody td').first();
    await expect.poll(async () => {
      await panel.locator('footer[aria-label="Status"]').getByRole('button', { name: 'Refresh plugin data' }).click();
      return (await row.count()) ? row.textContent() : '';
    }).toBe('fixture-dialog');
    await panel.waitForTimeout(500);
    await shot(panel, 'plugins-dialogs');
  });

  extensionTest('timeline errors', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'timeline');
    await tab(panel, 'timeline').locator('.record-btn').click();
    await clickInPage(app, '.throw-btn');
    await clickInPage(app, '.break-widget input');
    const rows = tab(panel, 'timeline').getByRole('option');
    await expect.poll(() => rows.count()).toBeGreaterThan(2);
    await rows.filter({ hasText: 'AUR0000' }).first().click();
    await panel.waitForTimeout(500);
    await shot(panel, 'timeline-errors');
  });

  extensionTest('timeline warnings', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'timeline');
    await tab(panel, 'timeline').locator('.record-btn').click();
    await clickInPage(app, '.warn-btn');
    const warning = tab(panel, 'timeline').locator('.timeline-row.layer-warnings');
    await expect(warning.locator('.timeline-title')).toHaveText('Fixture warning: check (2 times)');
    await warning.click();
    await panel.waitForTimeout(500);
    await shot(panel, 'timeline-warnings');
  });

  extensionTest('problems', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'timeline', '/?nostore');
    await tab(panel, 'timeline').locator('.record-btn').click();
    await clickInPage(app, '.warn-btn');
    await clickInPage(app, '.break-widget input');
    await panel.locator('#tab-problems').click();
    const rows = tab(panel, 'problems').getByRole('option');
    await expect(rows.last()).toHaveAttribute('aria-label', /^Unregistered element/);
    await rows.filter({ hasText: 'AUR0000' }).first().click();
    await panel.waitForTimeout(500);
    await shot(panel, 'problems');
  });

  extensionTest('warning badge', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'timeline');
    await tab(panel, 'timeline').locator('.record-btn').click();
    await clickInPage(app, '.warn-btn');
    await expect(tab(panel, 'timeline').locator('.timeline-row.layer-warnings')).toHaveCount(1);
    await panel.locator('#tab-components').click();
    await expect(tab(panel, 'components').locator('.node-kind.warnings').first()).toHaveText('2 warnings');
    await panel.waitForTimeout(300);
    await shot(panel, 'warning-badge');
  });

  extensionTest('app switcher', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'components', '/?twoApps');
    const switcher = panel.locator('.panel-bar .app-switcher-btn');
    // the bridge sets the detected state directly, so it reads the app list the way detection does
    await expect.poll(async () => {
      await panel.evaluate(() => (window as any).__vm.refreshOptionalTabs());
      return switcher.count();
    }, { timeout: 15000 }).toBe(1);
    await expect(switcher).toHaveAttribute('aria-label', 'App: All apps', { timeout: 15000 });
    await switcher.click();
    await expect(panel.locator('.app-menu [role="menuitemradio"]')).toHaveCount(3);
    await panel.waitForTimeout(300);
    await shot(panel, 'app-switcher');
  });

  extensionTest('router routes and history', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'router');
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/old-users'));
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/about'));
    const router = tab(panel, 'router');
    await router.locator('[role="treeitem"][aria-label^="about"]').first().click();
    await panel.waitForTimeout(500);
    await shot(panel, 'router');
    await router.getByRole('tab', { name: /^History/ }).click();
    await panel.waitForTimeout(300);
    await shot(panel, 'router-history');
  });

  extensionTest('services', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'services');
    await clickInPage(app, '.login-btn');
    const name = await app.evaluate(() => (window as any).__fixtureServiceNames.AuthService as string);
    const services = tab(panel, 'services');
    await services.locator(`[role="option"][title="${name}"]`).click();
    await expect(services.getByRole('region', { name: 'State' })).toBeVisible();
    await panel.waitForTimeout(500);
    await shot(panel, 'services');
  });

  extensionTest('resources', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'resources');
    const resources = tab(panel, 'resources');
    await resources.locator('[role="treeitem"][aria-label^="user-card,"]').click();
    await expect(resources.locator('.facts')).toContainText('UserCard');
    await expect(resources.locator('.resources-used-list')).toContainText('app');
    await panel.waitForTimeout(500);
    await shot(panel, 'resources');
  });

  extensionTest('store', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'store');
    await panel.evaluate(() => ((window as any).__vm.status.hasPreHook = true));
    await clickInPage(app, '.store-increment-btn');
    await clickInPage(app, '.store-add-btn');
    await clickInPage(app, '.store-increment-btn');
    const store = tab(panel, 'store');
    await expect(store.getByRole('option')).toHaveCount(4);
    await store.getByRole('option').nth(1).click();
    await panel.waitForTimeout(500);
    await shot(panel, 'store');
  });

  extensionTest('store pinned path', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'store');
    await panel.evaluate(() => ((window as any).__vm.status.hasPreHook = true));
    const store = tab(panel, 'store');
    await expect(store.getByRole('option')).toHaveCount(1);
    await store.getByRole('button', { name: 'More actions for count' }).click();
    await store.getByRole('menuitem', { name: 'Pin count in the log' }).click();
    await expect(store.locator('.store-pin-chip')).toContainText('count');
    await clickInPage(app, '.store-increment-btn');
    await clickInPage(app, '.store-add-btn');
    await clickInPage(app, '.store-increment-btn');
    await expect(store.locator('.store-row .store-pinned')).toHaveText(['2', '1', '1', '0']);
    await panel.waitForTimeout(500);
    await shot(panel, 'store-pinned');
    await panel.emulateMedia({ colorScheme: 'dark' });
    await expect(panel.locator('html')).toHaveClass(/dark/);
    await panel.waitForTimeout(300);
    await shot(panel, 'store-pinned-dark');
  });

  extensionTest('store keep on reload', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'store');
    await panel.evaluate(() => ((window as any).__vm.status.hasPreHook = true));
    const store = tab(panel, 'store');
    await expect(store.getByRole('option')).toHaveCount(1);
    await store.getByRole('checkbox', { name: 'Preserve log' }).check();
    await clickInPage(app, '.store-add-btn');
    await clickInPage(app, '.store-add-btn');
    await expect(store.getByRole('option')).toHaveCount(3);
    await app.reload();
    // the bridged panel has no chrome.devtools navigation event: inject and stream again as devtools.ts would
    await waitForAureliaDetection(app);
    await injectHook(app);
    await app.evaluate(() => {
      window.addEventListener('message', (e) => {
        if (e.data?.source === 'aurelia-devtools-hook') void (window as any).__forwardBatch(e.data);
      });
      (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true);
    });
    await panel.evaluate(() => (window as any).__vm.pageListeners.forEach((listener: () => void) => listener()));
    await expect(store.locator('.store-divider')).toBeVisible();
    await expect(store.getByRole('option')).toHaveCount(4);
    await clickInPage(app, '.store-increment-btn');
    await expect(store.getByRole('option')).toHaveCount(5);
    await store.getByRole('option').nth(3).click();
    await panel.waitForTimeout(500);
    await shot(panel, 'store-keep-on-reload');
  });

  extensionTest('messaging messages and subscribers', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'messaging');
    await clickInPage(app, '.nav-about');
    await app.waitForTimeout(500);
    await clickInPage(app, 'counter .increment');
    await clickInPage(app, 'counter .increment');
    await app.evaluate(() => (window as any).__fixtureEa.publish(new (window as any).__fixtureMessages.CounterChanged(2)));
    const messaging = tab(panel, 'messaging');
    const messages = messaging.getByRole('listbox', { name: 'Messages, newest first' }).getByRole('option');
    await expect.poll(() => messages.count()).toBeGreaterThan(2);
    await messages.filter({ hasText: 'counter:changed' }).first().click();
    await panel.waitForTimeout(700);
    await shot(panel, 'messaging');
    await panel.evaluate(() => ((window as any).__vm.messagingTab.subTab = 'subscribers'));
    const tree = messaging.getByRole('tree', { name: 'Channels and signals' });
    await tree.locator('[role="treeitem"][aria-label^="counter:changed"]').first().click();
    await expect(messaging.locator('.messaging-listeners [role="option"]').first()).toBeVisible();
    await panel.waitForTimeout(500);
    await shot(panel, 'messaging-subscribers');
  });

  extensionTest('messaging child aggregator', async ({ context, extensionId }) => {
    const { app, panel } = await open(context, extensionId, 'messaging');
    await clickInPage(app, 'service-scope .scope-ping');
    await panel.evaluate(() => ((window as any).__vm.messagingTab.subTab = 'subscribers'));
    const messaging = tab(panel, 'messaging');
    const tree = messaging.getByRole('tree', { name: 'Channels and signals' });
    await tree.locator('[role="treeitem"][aria-label^="scope:ping"]').click();
    await expect(messaging.locator('.messaging-listeners [role="option"]').first()).toBeVisible();
    await panel.waitForTimeout(500);
    await shot(panel, 'messaging-child-aggregator');
  });

  extensionTest('settings', async ({ context, extensionId }) => {
    const { panel } = await open(context, extensionId, 'components');
    await selectComponent(panel, 'counter');
    // The bridged panel cannot evaluate in the page, so the dev server folder is set as detection would
    await panel.evaluate(() => ((window as any).__vm.editor.detectedRoot = 'C:\\dev\\my-app'));
    // Two stand-in IDEs for the IDE list; every other JetBrains port stays closed by the fixture
    const products: Record<string, string> = { 63342: 'WebStorm', 63343: 'RustRover' };
    await context.route(/:6334[23]\/api\/about$/, (route) => route.fulfill({ json: { productName: products[new URL(route.request().url()).port] } }));
    await panel.getByRole('button', { name: 'Settings' }).first().click();
    await expect(panel.getByRole('region', { name: 'Settings' })).toBeVisible();
    await panel.getByRole('button', { name: 'Search again' }).click();
    await expect(panel.getByRole('combobox', { name: 'IDE' })).toContainText('RustRover (port 63343)');
    await panel.getByRole('textbox', { name: 'Name pattern' }).fill('^ux-');
    await panel.getByRole('checkbox', { name: 'Hide components whose name matches' }).check();
    await panel.waitForTimeout(400);
    await shot(panel, 'settings');
    await panel.setViewportSize({ width: 360, height: 720 });
    await panel.waitForTimeout(300);
    await shot(panel, 'settings-narrow');
  });
});

plainTest.describe('docs screenshots (real DevTools)', () => {
  plainTest.skip(STORE, 'STORE=1 writes only the store images');

  plainTest('aurelia 1 components', async () => {
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto('http://localhost:4175/');
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const row = `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'counter')`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${row}.querySelector('.node-name').click(), true)`);
      panel.close();
      const devtools = await frontend(port);
      await devtoolsShot(devtools, 'aurelia1-components');
      devtools.close();
    } finally {
      await context.close();
    }
  });

  plainTest('updates with their cause', async ({ baseURL }) => {
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${baseURL}/`);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const vm = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
      const inspector = '#panel-components inspector-view';
      const row = `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'counter')`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${row}.querySelector('.node-name').click(), true)`);
      const header = `document.querySelector('${inspector} [data-section="updates"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${header}`), { timeout: 10000 }).toBe(true);
      if ((await panel.eval<string>(`${header}.getAttribute('aria-expanded')`)) === 'false') await panel.eval(`(${header}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${inspector} .recent-updates button[aria-label="Turn on Track updates"]')`)).toBe(true);
      await panel.eval(`(document.querySelector('${inspector} .recent-updates button[aria-label="Turn on Track updates"]').click(), true)`);
      await panel.eval(`(${vm}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording as boolean)).toBe(true);
      await panel.eval(`(${vm}.activeTab = 'components', true)`);
      await app.locator('counter .increment').first().click();
      await app.locator('counter .increment').first().click();
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll('${inspector} .recent-update-cause').length`), { timeout: 10000 }).toBeGreaterThan(0);
      await panel.eval(`(document.querySelector('${inspector} .recent-updates').scrollIntoView({ block: 'center' }), true)`);
      panel.close();
      const devtools = await frontend(port);
      await devtoolsShot(devtools, 'updates');
      devtools.close();
    } finally {
      await context.close();
    }
  });

  plainTest('elements pane', async ({ baseURL }) => {
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${baseURL}/`);
      const devtools = await elementsPaneScene(port);
      await devtoolsShot(devtools, 'elements-pane');
      devtools.close();
    } finally {
      await context.close();
    }
  });

  plainTest('elements pane, narrow and dark', async ({ baseURL }) => {
    const { context, port } = await launchWithDevTools({ preferences: { devtools: { preferences: { 'sidebar-position': '"right"' } } } });
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${baseURL}/`);
      const devtools = await elementsPaneScene(port);
      await devtools.eval(`(async () => {
        const Common = await import('./core/common/common.js');
        const Elements = await import('./panels/elements/elements.js');
        Common.Settings.Settings.instance().moduleSetting('ui-theme').set('dark');
        Elements.ElementsPanel.ElementsPanel.instance().splitWidget.setSidebarSize(260);
        return true;
      })()`);
      const sidebar = await connectSidebar(port);
      await expect.poll(() => sidebar.eval<string>('document.documentElement.className')).toBe('dark');
      sidebar.close();
      await devtoolsShot(devtools, 'elements-pane-narrow-dark');
      devtools.close();
    } finally {
      await context.close();
    }
  });

  plainTest('sources pane', async ({ baseURL }) => {
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${baseURL}/`);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const row = `document.querySelector('#panel-components [role=treeitem] .node-name')`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${row}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`)).toBeTruthy();
      panel.close();
      // Paused in the app's increment() through the test's own connection to the page
      const target = (await targets(port)).find((t) => t.url.startsWith(baseURL!));
      const page = await connect(target!.webSocketDebuggerUrl);
      await page.send('Debugger.enable');
      const increment = `[...document.querySelectorAll('*')].map((el) => el.$au?.['au:resource:custom-element']?.viewModel).find((vm) => vm && typeof vm.increment === 'function' && 'counter' in vm).increment`;
      const { result } = await page.send('Runtime.evaluate', { expression: increment });
      await page.send('Debugger.setBreakpointOnFunctionCall', { objectId: result.result.objectId });
      const paused = new Promise((resolve) => page.on('Debugger.paused', resolve));
      void page.send('Runtime.evaluate', { expression: `document.querySelector('.increment-btn').click()` });
      await paused;
      const devtools = await frontend(port);
      // Wide enough that Sources keeps its sidebar beside the editor
      await devtools.send('Emulation.setDeviceMetricsOverride', { width: 1100, height: 700, deviceScaleFactor: 1, mobile: false });
      await expect.poll(() => devtools.eval<boolean>(`(async () => {
        await (await import('./ui/legacy/legacy.js')).InspectorView.InspectorView.instance().showPanel('sources');
        const tabs = (await import('./panels/sources/sources.js')).SourcesPanel.SourcesPanel.instance().extensionSidebarPanesContainer?.tabbedPane?.();
        if (!tabs?.tabIds().includes('aurelia')) return false;
        tabs.selectTab('aurelia');
        return true;
      })()`), { timeout: 10000 }).toBe(true);
      await expect.poll(async () => !!(await targets(port)).find((t) => t.url.endsWith('/sources.html'))).toBe(true);
      await devtoolsShot(devtools, 'sources-pane');
      await page.send('Debugger.resume');
      page.close();
      devtools.close();
    } finally {
      await context.close();
    }
  });
  plainTest('console formatter', async ({ baseURL }) => {
    const { context, port } = await launchWithDevTools({ preferences: { devtools: { preferences: { 'custom-formatters': 'true' } } } });
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${baseURL}/`);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const row = `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'user-card')`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${row}.querySelector('.node-name').click(), true)`);
      panel.close();
      await expect.poll(() => app.evaluate(() => (window as any).$au0?.constructor?.name)).toBe('UserCard');
      const devtools = await frontend(port);
      await devtools.eval(`(async () => (await import('./ui/legacy/legacy.js')).InspectorView.InspectorView.instance().showPanel('console'))()`);
      await app.evaluate(() => {
        console.clear();
        console.log((window as any).$au0);
      });
      // DevTools renders custom formatters into shadow roots
      const expand = `(() => {
        const walk = (root) => [...root.querySelectorAll('*')].flatMap((el) => el.shadowRoot ? [el, ...walk(el.shadowRoot)] : [el]);
        const header = walk(document).find((el) => el.classList.contains('custom-expandable-section-header'));
        header?.click();
        return !!header;
      })()`;
      await expect.poll(() => devtools.eval<boolean>(expand), { timeout: 10000 }).toBe(true);
      await devtoolsShot(devtools, 'console-formatter');
      devtools.close();
    } finally {
      await context.close();
    }
  });
});

const STORE_SIZE = { width: 1280, height: 800 };
const pngSize = (file: string) => {
  const header = fs.readFileSync(file);
  return { width: header.readUInt32BE(16), height: header.readUInt32BE(20) };
};

async function storeShot(panel: Page, name: string) {
  await panel.setViewportSize(STORE_SIZE);
  await panel.waitForTimeout(500);
  const file = path.join(STORE_DIR, `${name}.png`);
  await panel.screenshot({ path: file });
  expect(pngSize(file)).toEqual(STORE_SIZE);
}

extensionTest.describe('store images (Aurelia panel)', () => {
  extensionTest.skip(!STORE, 'only with STORE=1');
  extensionTest.beforeEach(({ context }) => context.addInitScript(hideFirstRunHint));

  extensionTest('1 components', async ({ context, extensionId }) => {
    await storeShot(await componentsScene(context, extensionId), '1-components');
  });

  extensionTest('2 timeline', async ({ context, extensionId }) => {
    await storeShot(await timelineScene(context, extensionId), '2-timeline');
  });

  extensionTest('3 profiler', async ({ context, extensionId }) => {
    await storeShot(await profilerScene(context, extensionId), '3-profiler');
  });

  extensionTest('4 memory', async ({ context, extensionId }) => {
    await storeShot(await leakCheckScene(context, extensionId), '4-memory');
  });
});

plainTest.describe('store images (real DevTools and promo tile)', () => {
  plainTest.skip(!STORE, 'only with STORE=1');

  plainTest('5 elements pane', async ({ baseURL }) => {
    // No language infobar; light theme and undocked below, so the whole DevTools window is the screenshot
    const preferences = { devtools: { preferences: { 'disable-locale-info-bar': 'true' } } };
    const { context, port } = await launchWithDevTools({ preferences });
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${baseURL}/`);
      const devtools = await elementsPaneScene(port);
      await devtools.eval(`(async () => {
        const UI = await import('./ui/legacy/legacy.js');
        const Common = await import('./core/common/common.js');
        Common.Settings.Settings.instance().moduleSetting('ui-theme').set('light');
        UI.DockController.DockController.instance().setDockSide('undocked');
        return true;
      })()`);
      await devtools.send('Emulation.setDeviceMetricsOverride', { ...STORE_SIZE, deviceScaleFactor: 1, mobile: false });
      // Undocking reloads the pane, which then looks for Aurelia again
      const paneShows = async () => {
        const sidebar = await connectSidebar(port);
        try {
          return await sidebar.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim() ?? ''`);
        } finally {
          sidebar.close();
        }
      };
      await expect.poll(paneShows, { timeout: 20000 }).toBe('user-card');
      await new Promise((resolve) => setTimeout(resolve, 1000));
      const { data } = (await devtools.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, ...STORE_SIZE, scale: 1 } })).result;
      const file = path.join(STORE_DIR, '5-elements-pane.png');
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      expect(pngSize(file)).toEqual(STORE_SIZE);
      devtools.close();
    } finally {
      await context.close();
    }
  });

  plainTest('small promo tile', async ({ page }) => {
    const icon = fs.readFileSync(path.join(__dirname, '..', '..', 'images', '128.png')).toString('base64');
    await page.setViewportSize({ width: 440, height: 280 });
    await page.setContent(`<!DOCTYPE html>
      <body style="margin:0;width:440px;height:280px;display:flex;align-items:center;gap:20px;padding:0 28px;box-sizing:border-box;background:#f3f3f3;border-top:6px solid #b6307f;font-family:'Segoe UI',system-ui,sans-serif;color:#1f1f1f">
        <img src="data:image/png;base64,${icon}" width="96" height="96" alt="">
        <div>
          <div style="font-size:30px;font-weight:600">Aurelia DevTools</div>
          <div style="font-size:15px;margin-top:8px;color:#474747">Inspect Aurelia 1 and 2 apps in Chrome DevTools</div>
        </div>
      </body>`);
    const file = path.join(STORE_DIR, 'promo-small.png');
    await page.screenshot({ path: file });
    expect(pngSize(file)).toEqual({ width: 440, height: 280 });
  });
});
