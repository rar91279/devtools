import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { connectSidebar, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Force a branch in real DevTools: the inspector's Force line on if, switch and promise, the forced tree badge, Restore and the Elements pane.

const js = JSON.stringify;
const TAB = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.componentsTab`;
const I = '#panel-components inspector-view';
const SIDEBAR_I = 'sidebar-app inspector-view';
const ANCHOR = `(() => { let n = document.querySelector('toggled-panel'); while (n && !(n.nodeType === 8 && n.au && n.au.controller)) n = n.nextSibling; return n; })()`;
const SELECTED_ROW = `document.querySelector('#component-tree [role=treeitem][aria-selected=true]')?.getAttribute('aria-label') ?? ''`;

/** The id of the template controller `name` that has `child` somewhere below it */
const controllerId = (app: Page, name: string, child: string) =>
  app.evaluate(([name, child]) => {
    type Node = { name: string; componentId: string; children: Node[] };
    const has = (n: Node): boolean => n.name === child || n.children.some(has);
    const find = (nodes: Node[]): string | null => {
      for (const n of nodes) {
        if (n.name === name && n.children.some(has)) return n.componentId;
        const found = find(n.children);
        if (found) return found;
      }
      return null;
    };
    // the pre-hook stands in for the hook until DevTools injects it, so the tree may not be readable yet
    return find((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getComponentTreeV2?.()?.apps ?? []);
  }, [name, child]);

async function select(panel: Cdp, id: string) {
  // showPanel returns once the panel target exists; a call before the panel app mounts throws inside eval and is lost
  await expect.poll(() => panel.eval<boolean>(`!!${TAB}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${TAB}.selectComponent(${js(id)}), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${I} .force-line')`), { timeout: 10000 }).toBe(true);
}

const choices = (cdp: Cdp, scope: string) => cdp.eval<string[]>(`[...document.querySelectorAll('${scope} .force-line .force-choice')].map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-pressed'))`);
const press = (panel: Cdp, label: string) => panel.eval(`([...document.querySelectorAll('${I} .force-line button')].find((b) => b.textContent.trim() === ${js(label)}).click(), true)`);
const pickCase = (panel: Cdp, label: string) =>
  panel.eval(`(() => {
    const select = document.querySelector('${I} .force-line select');
    select.selectedIndex = [...select.options].findIndex((o) => o.textContent.trim() === ${js(label)});
    select.dispatchEvent(new Event('change'));
    return true;
  })()`);
const restoreDisabled = (panel: Cdp) => panel.eval<boolean>(`document.querySelector('${I} .force-restore').disabled`);

test.describe('Force a branch in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Aurelia 2 promise forced Rejected and a switch case forced, then each restored, with the forced badge', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?branches');
    await expect(app.locator('role-chip', { hasText: 'first case' })).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => controllerId(app, 'promise', 'role-chip'), { timeout: 15000 }).toBeTruthy();

    const promiseId = (await controllerId(app, 'promise', 'role-chip'))!;
    try {
      await select(panel, promiseId);
      expect(await panel.eval<string>(`document.querySelector('${I} .component-kind').textContent.trim()`)).toBe('template controller');
      expect(await choices(panel, I)).toEqual(['Pending:false', 'Resolved:false', 'Rejected:false']);
      expect(await restoreDisabled(panel)).toBe(true);
      await press(panel, 'Rejected');
      await expect(app.locator('role-chip', { hasText: 'branch pending' })).toHaveCount(0);
      await expect(app.locator('role-chip', { hasText: 'branch resolved' })).toHaveCount(0);
      await expect.poll(() => choices(panel, I)).toContain('Rejected:true');
      await expect.poll(() => panel.eval<string>(SELECTED_ROW)).toContain('forced');
    } catch (error) {
      const buttons = await panel.eval<string[]>(`[...document.querySelectorAll('${I} .force-line button')].map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-pressed'))`);
      const chips = await app.evaluate(() => [...document.querySelectorAll('.branches role-chip')].map((c) => c.textContent?.trim()));
      const selected = await panel.eval<string>(`(() => { const t = ${TAB}; return JSON.stringify({ key: t.selectedKey, pending: t.pendingSelection, known: t.parents?.has(${js(promiseId)}) }); })()`);
      console.log(`FORCE-FLAKE promise=${promiseId} tab=${selected} row=${await panel.eval<string>(SELECTED_ROW)} buttons=${js(buttons)} chips=${js(chips)}`);
      throw error;
    }
    expect(await app.evaluate(() => document.querySelector('.branches')?.textContent?.includes('Forced by Aurelia DevTools'))).toBe(false);
    await press(panel, 'Restore');
    await expect(app.locator('role-chip', { hasText: 'branch pending' })).toBeVisible();
    await expect.poll(() => panel.eval<string>(SELECTED_ROW)).not.toContain('forced');
    expect(await restoreDisabled(panel)).toBe(true);

    await select(panel, (await controllerId(app, 'switch', 'role-chip'))!);
    expect(await panel.eval<string[]>(`[...document.querySelectorAll('${I} .force-line option')].map((o) => o.textContent.trim())`)).toEqual(['As the app sets it', 'first', 'second']);
    await pickCase(panel, 'second');
    await expect(app.locator('role-chip', { hasText: 'second case' })).toBeVisible();
    await expect(app.locator('role-chip', { hasText: 'first case' })).toHaveCount(0);
    await expect.poll(() => panel.eval<string>(SELECTED_ROW)).toContain('forced');
    await press(panel, 'Restore');
    await expect(app.locator('role-chip', { hasText: 'first case' })).toBeVisible();
    await expect(app.locator('role-chip', { hasText: 'second case' })).toHaveCount(0);
    panel.close();
  });

  test('Aurelia 1 if: Hide, Show and Restore three times, with no switch or promise line, and the same line in the Elements pane', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('toggled-panel')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => controllerId(app, 'if', 'toggled-panel'), { timeout: 15000 }).toBeTruthy();
    await select(panel, (await controllerId(app, 'if', 'toggled-panel'))!);
    expect(await choices(panel, I)).toEqual(['Show:false', 'Hide:false']);
    expect(await panel.eval<boolean>(`!!document.querySelector('${I} .force-line select')`)).toBe(false);

    for (let round = 0; round < 3; round++) {
      await press(panel, 'Hide');
      await expect(app.locator('toggled-panel')).toHaveCount(0);
      await press(panel, 'Show');
      await expect(app.locator('toggled-panel')).toBeVisible();
      await press(panel, 'Hide');
      await expect(app.locator('toggled-panel')).toHaveCount(0);
      await press(panel, 'Restore');
      await expect(app.locator('toggled-panel')).toBeVisible();
    }

    // The if lives on the comment Aurelia leaves in its place; selecting that comment in Elements shows the if
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<boolean>(`(async () => {
      const SDK = await import('./core/sdk/sdk.js');
      const Common = await import('./core/common/common.js');
      const UI = await import('./ui/legacy/legacy.js');
      const target = SDK.TargetManager.TargetManager.instance().primaryPageTarget();
      const context = target.model(SDK.RuntimeModel.RuntimeModel).defaultExecutionContext();
      const found = await context.evaluate({ expression: ${js(ANCHOR)}, objectGroup: 'force-e2e', includeCommandLineAPI: false, silent: true, returnByValue: false, generatePreview: false }, false, false);
      if (!found.object || found.object.subtype !== 'node') return false;
      const node = await target.model(SDK.DOMModel.DOMModel).pushObjectAsNodeToFrontend(found.object);
      if (!node) return false;
      await Common.Revealer.reveal(node);
      const Elements = await import('./panels/elements/elements.js');
      const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
      const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
      pane.selectTab(pane.tabIds().find((id) => !builtIn.includes(id)));
      return UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode)?.nodeType() === 8;
    })()`), { timeout: 10000 }).toBe(true);
    const sidebar = await connectSidebar(port);
    await expect.poll(() => choices(sidebar, SIDEBAR_I), { timeout: 10000 }).toEqual(['Show:false', 'Hide:false']);
    sidebar.close();
    devtools.close();
    panel.close();
  });
});
