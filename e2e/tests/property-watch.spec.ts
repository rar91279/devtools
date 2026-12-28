import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { openBridgedPanel, clickInPage } from '../helpers/panel-bridge';
import type { BrowserContext, Page } from '@playwright/test';

async function setup(page: Page, url: string) {
  await page.goto(url);
  await waitForAureliaDetection(page);
  await injectHook(page);
  return page.evaluate(() => {
    const w = window as any;
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.setStreaming(true);
    const ids: Record<string, string[]> = {};
    const visit = (nodes: any[]) => nodes.forEach((n) => {
      (ids[n.name] ??= []).push(n.componentId);
      visit(n.children);
    });
    visit(hook.getComponentTreeV2().apps);
    w.__vmOf = (id: string) => hook.getComponentHost(id).$au['au:resource:custom-element'].viewModel;
    return ids;
  });
}

const subsCount = (page: Page, id: string, prop: string) =>
  page.evaluate(([i, p]) => (window as any).__vmOf(i).$observers[p].subs.count, [id, prop]);

const setWatch = (page: Page, id: string, prop: string, state: { log: boolean; break: boolean }, create?: boolean) =>
  page.evaluate(([i, p, s, c]) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setPropertyWatch(i, p, s, c), [id, prop, state, create] as const);

for (const [build, url] of [['default build', 'http://localhost:4192/'], ['production build', 'http://localhost:4174/']]) {
  test.describe(`Property watch hook contract (${build})`, () => {
    test('a watch adds one subscriber to the observer and off removes it', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];
      const before = await subsCount(page, counterId, 'value');

      expect(await setWatch(page, counterId, 'value', { log: true, break: false })).toEqual({ log: true, break: false });
      expect(await setWatch(page, counterId, 'value', { log: true, break: false })).toEqual({ log: true, break: false });
      expect(await subsCount(page, counterId, 'value')).toBe(before + 1);

      expect(await setWatch(page, counterId, 'value', { log: false, break: false })).toEqual({ log: false, break: false });
      expect(await subsCount(page, counterId, 'value')).toBe(before);
    });

    test('switching from Watch to Break keeps exactly one subscriber', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];
      const before = await subsCount(page, counterId, 'value');

      await setWatch(page, counterId, 'value', { log: true, break: false });
      expect(await setWatch(page, counterId, 'value', { log: false, break: true })).toEqual({ log: false, break: true });
      expect(await subsCount(page, counterId, 'value')).toBe(before + 1);
      expect(await setWatch(page, counterId, 'value', { log: false, break: false })).toEqual({ log: false, break: false });
      expect(await subsCount(page, counterId, 'value')).toBe(before);
    });

    test('an unobserved field is left a data property until the user asks for its watch', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];

      expect(await setWatch(page, counterId, 'note', { log: true, break: false })).toEqual({ error: 'note is not observed yet' });
      const descriptor = await page.evaluate((id) => {
        const d = Object.getOwnPropertyDescriptor((window as any).__vmOf(id), 'note');
        return { data: !!d && 'value' in d, getter: typeof d?.get };
      }, counterId);
      expect(descriptor).toEqual({ data: true, getter: 'undefined' });

      expect(await setWatch(page, counterId, 'note', { log: true, break: false }, true)).toEqual({ log: true, break: false });
      expect(await subsCount(page, counterId, 'note')).toBe(1);
      await setWatch(page, counterId, 'note', { log: false, break: false });
      expect(await subsCount(page, counterId, 'note')).toBe(0);
    });

    test('snapshot rows carry the watch fields', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];
      await setWatch(page, counterId, 'value', { log: true, break: false });

      const rows = await page.evaluate(() => {
        const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        const info = hook.getCustomElementInfo(document.querySelector('counter'), false).customElementInfo;
        const pick = (r: any) => ({ name: r.name, watchable: r.watchable, watch: r.watch, watchReason: r.watchReason });
        return [...info.bindables, ...info.properties].map(pick);
      });
      expect(rows).toContainEqual({ name: 'value', watchable: true, watch: { log: true, break: false }, watchReason: undefined });
      expect(rows).toContainEqual({
        name: 'note',
        watchable: true,
        watch: null,
        watchReason: undefined,
      });
    });

    test('a detached component releases its watch', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const panelId = ids['toggled-panel'][0];
      await page.evaluate((id) => { (window as any).__panelVm = (window as any).__vmOf(id); }, panelId);

      expect(await setWatch(page, panelId, 'title', { log: true, break: false })).toEqual({ log: true, break: false });
      await page.click('.toggle-panel-btn');

      await expect.poll(() => page.evaluate(() => (window as any).__panelVm.$observers.title.subs.count), { timeout: 1000, intervals: [25] }).toBe(0);
      expect(await setWatch(page, panelId, 'title', { log: true, break: false })).toEqual({ error: 'This component is no longer on the page.' });

      const logs: string[] = [];
      page.on('console', (m) => logs.push(m.text()));
      await page.evaluate(() => { (window as any).__panelVm.title = 'written after detach'; });
      // a check that a detached component logs nothing: give a late log time to show
      await page.waitForTimeout(200);
      expect(logs.filter((l) => l.includes('[Aurelia DevTools]'))).toEqual([]);
    });
  });
}

const treeIds = (app: Page) =>
  app.evaluate(() => {
    const ids: Record<string, string[]> = {};
    const visit = (nodes: any[]) => nodes.forEach((n) => ((ids[n.name] ??= []).push(n.componentId), visit(n.children)));
    visit((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2().apps);
    return ids;
  });

async function openPanel(context: BrowserContext, extensionId: string) {
  const { app, panel } = await openBridgedPanel(context, extensionId);
  await panel.evaluate(() => {
    const w = window as any;
    w.__vm.debugHost.selectComponentByKey = (key: string) =>
      w.__hookCall('getComponentByKey', [key]).then((info: unknown) => w.__vm.onElementPicked(info ? { customElementInfo: info, customAttributesInfo: [] } : null));
  });
  await panel.waitForSelector('[role=tree][aria-label=Components] [role=treeitem]');
  return { app, panel, ids: await treeIds(app) };
}

async function openSidebar(context: BrowserContext, extensionId: string, width: number) {
  const app = await context.newPage();
  await app.goto('/');
  await waitForAureliaDetection(app);
  await injectHook(app);
  const sidebar = await context.newPage();
  await sidebar.setViewportSize({ width, height: 600 });
  await sidebar.exposeFunction('__evalOnApp', (code: string) => app.evaluate((c) => (0, eval)(c), code).catch(() => undefined));
  await sidebar.goto(`chrome-extension://${extensionId}/sidebar.html`);
  await sidebar.waitForSelector('sidebar-app', { timeout: 10000 });
  await sidebar.evaluate(() => {
    const w = window as any;
    w.__vm = (document.querySelector('sidebar-app') as any).$au['au:resource:custom-element'].viewModel;
    w.chrome.devtools = {
      inspectedWindow: { eval: (code: string, cb?: (r: unknown) => void) => void w.__evalOnApp(code).then((r: unknown) => cb?.(r)) },
    };
    w.__vm.status.state = 'detected';
  });
  const ids = await treeIds(app);
  await sidebar.evaluate((id) => (window as any).__vm.onComponentPicked(id), ids.counter[0]);
  await expect(sidebar.locator('inspector-view .component-name')).toHaveText('counter');
  return { app, sidebar, ids };
}

const propertyRow = (page: Page, name: string) => page.locator('inspector-view .property-row', { has: page.locator('.property-name', { hasText: new RegExp(`^${name}$`) }) }).first();
const opacity = (locator: ReturnType<Page['locator']>) => locator.evaluate((el) => getComputedStyle(el).opacity);
const moreActions = (page: Page, name: string) => propertyRow(page, name).getByRole('button', { name: `More actions for ${name}` });
const menuItem = (page: Page, name: string) => page.getByRole('menu').getByRole(/^Log changes|^Pause/.test(name) ? 'menuitemcheckbox' : 'menuitem', { name });
const choose = async (page: Page, row: string, item: string) => {
  await moreActions(page, row).click();
  await menuItem(page, item).click();
};
const badge = (page: Page, name: string) => propertyRow(page, name).locator('.watch-badge');

test.describe('Row actions in the inspector (panel bridge)', () => {
  test('a single click on label edits it, and a row shows only Copy and More actions, on hover and focus', async ({ context, extensionId }) => {
    const { panel, ids } = await openPanel(context, extensionId);
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    const label = propertyRow(panel, 'label');
    await expect(label.locator('.property-value')).toHaveAttribute('title', 'Click to edit');
    await label.locator('.property-value').click();
    await expect(label.locator('.property-editor')).toHaveValue('Main Counter');
    await panel.keyboard.press('Escape');
    await expect(label.locator('.property-editor')).toHaveCount(0);

    const value = propertyRow(panel, 'value');
    await expect(value.locator('button.row-action')).toHaveCount(2);
    const more = moreActions(panel, 'value');
    await expect(more).toHaveAttribute('aria-haspopup', 'menu');
    await panel.mouse.move(1, 1);
    expect(await opacity(more)).toBe('0');
    await value.hover();
    expect(await opacity(more)).toBe('1');
    await panel.mouse.move(1, 1);
    await value.focus();
    await panel.keyboard.press('ArrowDown');
    await panel.keyboard.press('ArrowUp');
    expect(await opacity(more)).toBe('1');

    await more.click();
    await expect(panel.getByRole('menu').locator('[role^=menuitem]')).toHaveText(['Edit value', 'Log to console', 'Log changes to console', 'Pause when it changes']);
    await expect(menuItem(panel, 'Pause when it changes')).toHaveAttribute('title', 'Pauses in Sources; the call stack shows the code that set it');
    await panel.keyboard.press('Escape');
    await expect(panel.getByRole('menu')).toHaveCount(0);
  });

  test('Log changes to console from the menu shows the badge, the header count and logs on +', async ({ context, extensionId }) => {
    const { app, panel, ids } = await openPanel(context, extensionId);
    const lines: string[] = [];
    app.on('console', (message) => {
      if (message.text().includes('counter.value:')) lines.push(message.text());
    });
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    await choose(panel, 'value', 'Log changes to console');
    await expect(badge(panel, 'value')).toHaveText('logs changes');
    await panel.mouse.move(1, 1);
    await expect(panel.locator('.section-header', { hasText: 'Bindables' }).locator('.watched-count')).toHaveAttribute('title', '1 watched');
    await expect(panel.locator('[role=status][aria-live=polite]')).toHaveText('Watching counter.value. Changes are logged in the page console.');
    await moreActions(panel, 'value').click();
    await expect(menuItem(panel, 'Log changes to console')).toHaveAttribute('aria-checked', 'true');
    await panel.keyboard.press('Escape');

    await clickInPage(app, 'counter .increment');
    await expect.poll(() => lines.length).toBe(1);

    // nothing observes note, but a click may create its observer
    await moreActions(panel, 'note').click();
    await expect(menuItem(panel, 'Log changes to console')).toHaveCount(1);
    await expect(menuItem(panel, 'Log to console')).toHaveCount(1);
  });

  test('a check mark stands before the switch that is on, and the words stay where they are', async ({ context, extensionId }) => {
    const { panel, ids } = await openPanel(context, extensionId);
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    const mark = (name: string) => menuItem(panel, name).evaluate((item) => getComputedStyle(item, '::before').content.includes('✓'));
    const wordsLeft = (name: string) => menuItem(panel, name).evaluate((item) => {
      const range = document.createRange();
      range.selectNodeContents(item);
      return Math.round(range.getBoundingClientRect().left);
    });
    await moreActions(panel, 'value').click();
    expect([await mark('Log changes to console'), await mark('Pause when it changes')]).toEqual([false, false]);
    const left = await wordsLeft('Log changes to console');
    expect([await wordsLeft('Edit value'), await wordsLeft('Pause when it changes')]).toEqual([left, left]);
    await menuItem(panel, 'Log changes to console').click();
    await expect(badge(panel, 'value')).toHaveText('logs changes');
    await moreActions(panel, 'value').click();
    expect([await mark('Log changes to console'), await mark('Pause when it changes')]).toEqual([true, false]);
    expect(await wordsLeft('Log changes to console')).toBe(left);
  });

  test('watch state survives reselection, the header reads "1 watched" and the count disappears when off', async ({ context, extensionId }) => {
    const { panel, ids } = await openPanel(context, extensionId);
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    await choose(panel, 'value', 'Log changes to console');
    await expect(badge(panel, 'value')).toHaveText('logs changes');
    const count = panel.locator('.section-header', { hasText: 'Bindables' }).locator('.watched-count');
    await expect(count).toHaveText('1 watched');

    await panel.locator(`#tree-${ids['toggled-panel'][0]}`).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('toggled-panel');
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('counter');
    await expect(badge(panel, 'value')).toHaveText('logs changes');
    await expect(count).toHaveCount(1);

    await choose(panel, 'value', 'Log changes to console');
    await expect(badge(panel, 'value')).toHaveCount(0);
    await expect(panel.locator('.watched-count')).toHaveCount(0);
  });

  test('W and B work on a field that nothing observes, which keeps its mark', async ({ context, extensionId }) => {
    const { panel, ids } = await openPanel(context, extensionId);
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    const note = propertyRow(panel, 'note');
    await expect(note.locator('.property-name')).toHaveClass(/not-observed/);
    // the keys do nothing while the page has not answered the last one
    const press = async (key: string, said: string) => {
      await panel.keyboard.press(key);
      await expect(panel.locator('[role=status][aria-live=polite]')).toHaveText(said);
    };
    await note.focus();
    await press('w', 'Watching counter.note. Changes are logged in the page console.');
    await expect(badge(panel, 'note')).toHaveText('logs changes');
    await press('b', 'Pause when it changes set for counter.note.');
    await expect(badge(panel, 'note')).toHaveText('logs changes, pauses on change');
    await press('b', 'Pause when it changes removed from counter.note.');
    await press('w', 'Stopped watching counter.note.');
    await expect(badge(panel, 'note')).toHaveCount(0);
    await expect(note.locator('.property-name')).toHaveClass(/not-observed/);
  });

  test('detaching a watched component drops the badge and announces the stop', async ({ context, extensionId }) => {
    const { app, panel, ids } = await openPanel(context, extensionId);
    await panel.locator(`#tree-${ids['toggled-panel'][0]}`).click();
    await choose(panel, 'title', 'Log changes to console');
    await expect(badge(panel, 'title')).toHaveText('logs changes');

    await clickInPage(app, '.toggle-panel-btn');
    await expect(panel.getByText('This component is no longer on the page.', { exact: true })).toBeVisible();
    await expect(badge(panel, 'title')).toHaveCount(0);
    await expect(panel.locator('.watched-count')).toHaveCount(0);
    await expect(panel.locator('[role=status][aria-live=polite]')).toHaveText('Stopped 1 watches on toggled-panel: it is no longer on the page.');
  });

  test('the Elements sidebar renders the same menu and badge and fits a 230px pane', async ({ context, extensionId }) => {
    const { sidebar } = await openSidebar(context, extensionId, 230);
    await choose(sidebar, 'value', 'Pause when it changes');
    await expect(badge(sidebar, 'value')).toHaveText('pauses on change');
    await choose(sidebar, 'value', 'Log changes to console');
    await expect(badge(sidebar, 'value')).toHaveText('logs changes, pauses on change');

    const count = sidebar.locator('.section-header', { hasText: 'Bindables' }).locator('.watched-count');
    await expect(count).toHaveAttribute('title', '1 watched');
    await expect(count).toBeVisible();
    await expect(count).toHaveText('1 watched');
    expect(await sidebar.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
