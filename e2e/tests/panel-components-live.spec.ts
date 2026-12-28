import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

// chrome.devtools cannot run in Playwright, so the panel's hook calls and the hook's batches are
// bridged to a real fixture page; everything else is the real panel and the real hook.
async function openBridgedPanel(context: BrowserContext, extensionId: string) {
  const app = await context.newPage();
  await app.goto('/');
  await waitForAureliaDetection(app);
  await injectHook(app);

  const panel = await context.newPage();
  await panel.setViewportSize({ width: 1280, height: 720 });
  await panel.exposeFunction('__hookCall', (method: string, args: unknown[]) =>
    app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args }));
  await app.exposeFunction('__forwardBatch', (batch: { events: unknown[]; dropped: number }) =>
    panel.evaluate((b) => (window as any).__vm?.onHookEvents(b.events, b.dropped), batch));
  await app.evaluate(() => {
    window.addEventListener('message', (e) => {
      if (e.data?.source === 'aurelia-devtools-hook') void (window as any).__forwardBatch(e.data);
    });
    (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true);
  });

  await panel.goto(`chrome-extension://${extensionId}/panel.html`);
  await panel.waitForSelector('panel-app', { timeout: 10000 });
  await panel.evaluate(() => {
    const w = window as any;
    const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
    const call = (method: string) => (...args: unknown[]) => w.__hookCall(method, args);
    w.__vm = vm;
    Object.assign(vm.debugHost, {
      getComponentTreeV2: call('getComponentTreeV2'),
      watchComponent: (id: string) => call('watchComponent')(id).then((r: unknown) => r === true),
      unwatchComponent: call('unwatchComponent'),
      setPropertyById: call('setPropertyById'),
      getPendingActivation: call('getPendingActivation'),
      selectComponentByKey: (key: string) =>
        call('getComponentByKey')(key).then((info: unknown) => vm.onElementPicked(info ? { customElementInfo: info, customAttributesInfo: [] } : null)),
    });
    vm.status.state = 'detected';
  });
  await panel.waitForSelector('[role=tree][aria-label=Components] [role=treeitem]');
  return { app, panel };
}

const idsByName = (app: Page) =>
  app.evaluate(() => {
    const ids: Record<string, string[]> = {};
    const visit = (nodes: any[]) => nodes.forEach((n) => ((ids[n.name] ??= []).push(n.componentId), visit(n.children)));
    visit((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2().apps);
    return ids;
  });

const level = (panel: Page, id: string) => panel.locator(`#tree-${id}`).getAttribute('aria-level').then(Number);

test.describe('Panel Components tab on the real fixture hook', () => {
  test('shows the containerless, if/repeat and shadow-DOM components under their parents', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const ids = await idsByName(app);
    const appLevel = await level(panel, ids.app[0]);

    for (const name of ['plain-note', 'if', 'repeat', 'shadow-card']) expect(await level(panel, ids[name][0])).toBe(appLevel + 1);
    expect(await level(panel, ids['toggled-panel'][0])).toBe(appLevel + 2);
    for (const id of ids['user-card']) expect(await level(panel, id)).toBe(appLevel + 2);
    expect(await level(panel, ids['shadow-child'][0])).toBe(appLevel + 2);
    await expect(panel.locator(`#tree-${ids['plain-note'][0]}`)).toHaveAttribute('aria-label', /no host element/);
    await expect(panel.locator(`#tree-${ids['shadow-child'][0]}`)).toHaveAttribute('aria-label', /shadow DOM/);
    expect(Object.values(ids).flat().every((id) => /^aui-\d+$/.test(id))).toBe(true);
    await expect(panel.locator(`#tree-${ids.if[0]} .node-kind`)).toHaveCount(0);
    await expect(panel.locator(`#tree-${ids.repeat[0]} .node-kind`).first()).toHaveText(/^(1 item|\d+ items)$/);
    const kinds = await app.evaluate(() => {
      const counts = { elements: 0, attributes: 0 };
      const visit = (nodes: any[]) => nodes.forEach((n) => (n.kind === 'custom-element' ? counts.elements++ : n.kind === 'custom-attribute' && !['href', 'load'].includes(n.name) && counts.attributes++, visit(n.children)));
      visit((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2().apps);
      return counts;
    });
    await expect(panel.locator('footer[aria-label="Status"] .status-item')).toHaveText([`${kinds.elements} components`, ...(kinds.attributes ? [`${kinds.attributes} attribute${kinds.attributes === 1 ? '' : 's'}`] : [])]);
  });

  test('the inspector header shows Elements, Sources and Editor as words and the menu holds the rest', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    await panel.setViewportSize({ width: 1200, height: 720 });
    await panel.locator(`#tree-${(await idsByName(app)).counter[0]}`).click();
    const header = panel.locator('inspector-view .header-actions');
    await expect(header.locator('.action-label')).toHaveText(['Elements', 'Sources', 'Editor']);
    await expect(header.getByRole('button', { name: 'Open in Sources' })).toBeVisible();
    await panel.getByRole('button', { name: 'More actions', exact: true }).click();
    await expect(panel.getByRole('menuitem')).toHaveText(['Log to console', 'Scroll into view', 'Copy as JSON', 'Show in Services']);
  });

  test('the inspector follows the counter live and edits write back to the page', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const counterId = (await idsByName(app)).counter[0];
    await panel.locator(`#tree-${counterId}`).click();
    const value = panel.locator('inspector-view .property-row', { hasText: /^\s*value/ }).first();
    await expect(value.locator('.property-value')).toHaveText('0');

    await app.click('.increment-btn');
    await expect(value.locator('.property-value')).toHaveText('1', { timeout: 500 });
    await app.locator('counter').first().locator('.increment').click();
    await expect(value.locator('.property-value')).toHaveText('2', { timeout: 500 });

    await value.focus();
    await panel.keyboard.press('Enter');
    await panel.keyboard.press('Control+a');
    await panel.keyboard.type('42');
    await panel.keyboard.press('Enter');
    await expect(app.locator('counter').first().locator('.counter-value')).toHaveText('42');
    await expect(value.locator('.property-value')).toHaveText('42');
  });

  test('the tree follows if toggles and Add User without a refresh and keeps the selection', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const ids = await idsByName(app);
    const panelRow = () => panel.locator(`[role=treeitem][aria-label^="toggled-panel"]`);
    const secondUser = panel.locator(`#tree-${ids['user-card'][1]}`);
    await secondUser.click();
    await expect(secondUser).toHaveAttribute('aria-selected', 'true');

    await app.click('.toggle-panel-btn');
    await expect(panelRow()).toHaveCount(0);
    await app.click('.toggle-panel-btn');
    await expect(panelRow()).toHaveCount(1);

    await app.click('.add-user-btn');
    await expect(panel.locator('[role=treeitem][aria-label^="user-card"]')).toHaveCount(3);
    await expect(secondUser).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('[role=treeitem][tabindex="0"]')).toHaveCount(1);
  });

  test('a selected component removed by the if shows the stale header and Select parent picks the if', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const ids = await idsByName(app);
    await panel.locator(`#tree-${ids['toggled-panel'][0]}`).click();

    await app.click('.toggle-panel-btn');
    await expect(panel.locator('.notice-title', { hasText: 'This component is no longer on the page.' })).toBeVisible();
    await app.click('.toggle-panel-btn');
    await expect(panel.locator(`#tree-${ids['toggled-panel'][0]}`)).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('.notice-title', { hasText: 'This component is no longer on the page.' })).toHaveCount(0);

    await app.click('.toggle-panel-btn');
    await expect(panel.locator('.notice-title', { hasText: 'This component is no longer on the page.' })).toBeVisible();
    await panel.getByRole('button', { name: 'Select parent' }).click();
    await expect(panel.locator(`#tree-${ids.if[0]}`)).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => panel.evaluate(() => document.activeElement?.id)).toBe(`tree-${ids.if[0]}`);
  });

  test('Find component: typing card and pressing Enter twice goes to the second match', async ({ context, extensionId }) => {
    const { panel } = await openBridgedPanel(context, extensionId);
    const searchBox = panel.getByRole('searchbox', { name: 'Find component' });
    await searchBox.fill('card');
    await expect(panel.locator('components-tab .tree-search .search-count')).toHaveText(/^[2-9] matches$/);
    await searchBox.press('Enter');
    await searchBox.press('Enter');
    await expect(panel.locator('components-tab .tree-search .search-count')).toHaveText(/^2 of /);
    const second = await panel.evaluate(() => (window as any).__vm.componentsTab.searchMatches[1]);
    await expect(panel.locator(`#tree-${second}`)).toHaveAttribute('aria-selected', 'true');
    await expect(searchBox).toBeFocused();
  });

  test('Narrow dock: at 340 px the count stands in the search row, the status bar shows the components and Refresh, and nothing scrolls sideways', async ({ context, extensionId }) => {
    const { panel } = await openBridgedPanel(context, extensionId);
    await panel.setViewportSize({ width: 340, height: 720 });
    await panel.getByRole('searchbox', { name: 'Find component' }).fill('card');
    const items = panel.locator('footer[aria-label="Status"] .status-item');
    await expect(panel.locator('components-tab .tree-search .search-count')).toHaveText(/^[2-9] matches$/);
    await expect(items.first()).toHaveText(/^\d+ components$/);
    await expect(items.nth(1)).toBeHidden();
    await expect(panel.locator('footer[aria-label="Status"]').getByRole('button', { name: 'Refresh components' })).toBeVisible();
    await expect(panel.locator('footer[aria-label="Status"]')).toHaveAttribute('title', /^\d+ components/);
    const sizes = await panel.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
    expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
  });

  test('the inspector filter narrows counter properties, keeps live values and resets on a new selection', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const ids = await idsByName(app);
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    const filter = panel.getByRole('searchbox', { name: 'Filter properties' });
    await expect(panel.locator('inspector-view .property-row', { hasText: /^\s*label/ })).toHaveCount(1);

    await panel.locator('inspector-view .section-header').first().focus();
    await panel.keyboard.press('Control+f');
    await expect(filter).toBeFocused();
    await panel.keyboard.type('val');
    const bindables = panel.locator('inspector-view .section-header', { hasText: 'Bindables' });
    await expect(bindables.locator('.section-count')).toHaveText('1 of 2');
    await expect(panel.locator('inspector-view .property-row', { hasText: /^\s*label/ })).toHaveCount(0);
    await expect(panel.locator('inspector-view .section-title', { hasText: 'Properties' })).toHaveCount(0);
    await app.click('.increment-btn');
    await expect(panel.locator('inspector-view .property-row', { hasText: /^\s*value/ }).locator('.property-value')).toHaveText('1');

    await filter.fill('zzz');
    await expect(panel.getByText('No properties match "zzz".')).toBeVisible();
    await panel.getByRole('button', { name: 'Clear filter' }).click();
    await expect(filter).toHaveValue('');
    await filter.fill('val');
    await filter.press('Escape');
    await expect(filter).toHaveValue('');

    await filter.fill('val');
    await panel.locator(`#tree-${ids['user-card'][0]}`).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('user-card');
    await expect(filter).toHaveValue('');
  });

  test('the inspector filter keeps the user-card email by its value and marks the match', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const ids = await idsByName(app);
    await panel.locator(`#tree-${ids['user-card'][0]}`).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('user-card');
    await panel.getByRole('searchbox', { name: 'Filter properties' }).fill('example.COM');
    const bindables = panel.locator('inspector-view section', { has: panel.locator('.section-title', { hasText: 'Bindables' }) });
    await expect(bindables.locator('.property-name')).toHaveText(['email']);
    await expect(bindables.locator('.section-count')).toHaveText('1 of 3');
    await expect(bindables.locator('.property-value mark')).toHaveText('example.com');
  });

  test('a slow binding() shows an activating badge, Still activating keeps its ancestors and goes when it settles, and the promise row shows its branch', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const promiseRow = panel.locator('[role=treeitem][aria-label^="promise"]');
    await expect(promiseRow).toHaveAttribute('aria-label', /promise pending/);
    await expect(promiseRow.locator('.node-kind', { hasText: /^pending$/ })).toHaveAttribute('title', 'Promise state as shown by promise.bind');

    const toggle = panel.getByRole('button', { name: /^Still activating \(\d+\): show only these components$/ });
    await expect(toggle).toHaveCount(0);
    await app.click('.show-slow-btn');
    const slowRow = panel.locator('[role=treeitem][aria-label^="slow-panel"]');
    const badge = slowRow.locator('.node-kind.pending');
    await expect(badge).toHaveText(/^activating \d+\.\d s$/, { timeout: 3000 });
    await expect(badge).toHaveAttribute('title', /^Still activating after \d+\.\d s\. A lifecycle hook/);
    await slowRow.click();
    await expect(panel.locator('inspector-view .activation-pending')).toHaveText(/Still activating \(\d+\.\d s\)\./);

    await expect(toggle).toHaveText(/^Still activating \(\d+\)$/);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    const shown = panel.locator('[role=tree][aria-label=Components] [role=treeitem]');
    await expect.poll(() => shown.evaluateAll((rows) => rows.map((row) => row.getAttribute('aria-label')!.split(',')[0]))).toEqual(['app', 'if', 'if', 'slow-panel']);

    const field = panel.getByRole('searchbox', { name: 'Find component' });
    await panel.setViewportSize({ width: 280, height: 720 });
    await field.fill('slow');
    await expect(panel.getByRole('button', { name: 'Components only' })).toBeVisible();
    await expect(toggle).toBeVisible();
    await expect(toggle.locator('.switch-word')).toBeHidden();
    const row = await panel.locator('components-tab .tree-search').boundingBox();
    const chip = await toggle.boundingBox();
    expect(chip!.x + chip!.width).toBeLessThanOrEqual(row!.x + row!.width);
    expect((await field.boundingBox())!.width).toBeGreaterThanOrEqual(80);
    await toggle.click();
    await expect(toggle).toBeVisible();
    await field.fill('');
    await toggle.click();
    await panel.setViewportSize({ width: 1280, height: 720 });
    await expect(toggle.locator('.switch-word')).toBeVisible();

    await app.click('.finish-loading-btn');
    await expect(badge).toHaveCount(0);
    await expect(toggle).toHaveCount(0);
    await expect.poll(() => shown.count()).toBeGreaterThan(4);
    await expect(panel.locator('inspector-view .activation-pending')).toHaveCount(0);

    await app.click('.resolve-load-btn');
    await expect(promiseRow).toHaveAttribute('aria-label', /promise resolved/);
  });
});
