import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';
import { misplaced, sectionIndents } from '../helpers/indent';
import type { StoreSnapshot } from '../../src/shared/types';

async function openFixture(context: BrowserContext, url = '/'): Promise<Page> {
  const page = await context.newPage();
  await page.goto(url);
  await waitForAureliaDetection(page);
  return page;
}

const hookCall = (page: Page, method: string, ...args: unknown[]): Promise<any> =>
  page.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

const snapshot = (page: Page, name?: string): Promise<StoreSnapshot> => hookCall(page, 'getStoreSnapshot', ...(name ? [name] : []));

const types = (snap: StoreSnapshot) => snap.actions.map((a) => (a.action as { type: string }).type);

const click = (page: Page, selector: string) => page.evaluate((s) => (document.querySelector(s) as HTMLElement).click(), selector);

test.describe('Store fixture', () => {
  test('fixture store renders and dispatches', async ({ context }) => {
    const page = await openFixture(context);
    await expect(page.locator('.store-count')).toHaveText('0');
    await click(page, '.store-increment-btn');
    await click(page, '.store-add-btn');
    await expect(page.locator('.store-count')).toHaveText('1');
    await expect(page.locator('.store-items li')).toHaveCount(1);
    await page.close();
  });
});

test.describe('Store hook contract', () => {
  async function openWithHook(context: BrowserContext, url = '/') {
    const page = await openFixture(context, url);
    await injectHook(page);
    return page;
  }

  async function dispatchTwo(page: Page) {
    await click(page, '.store-increment-btn');
    await click(page, '.store-add-btn');
    await expect(page.locator('.store-items li')).toHaveCount(1);
  }

  test('lists default store', async ({ context }) => {
    const page = await openWithHook(context);
    const snap = await snapshot(page);
    expect(snap.status).toBe('ok');
    expect(snap.stores).toContainEqual({ name: 'default', source: 'state' });
    expect(snap.timeTravel).toBe(true);
    expect(types(snap)).toEqual(['@init']);
    await page.close();
  });

  test('logs two actions with state and timestamp', async ({ context }) => {
    const page = await openWithHook(context);
    await snapshot(page);
    await dispatchTwo(page);
    const snap = await snapshot(page);
    expect(types(snap)).toEqual(['@init', 'increment', 'addItem']);
    expect(snap.actions.map((a) => a.index)).toEqual([0, 1, 2]);
    expect(snap.actions[1].t).toBeLessThanOrEqual(snap.actions[2].t);
    expect(snap.actions[1].state).toEqual({ count: 1, items: [], auth: { token: 'fixture-token' } });
    expect(snap.actions[2].state).toEqual({ count: 1, items: ['item'], auth: { token: 'fixture-token' } });
    await page.close();
  });

  test('jump restores the page DOM', async ({ context }) => {
    const page = await openWithHook(context);
    await snapshot(page);
    await dispatchTwo(page);
    expect(await hookCall(page, 'storeJumpTo', 'default', 1)).toEqual({ ok: true });
    await expect(page.locator('.store-count')).toHaveText('1');
    await expect(page.locator('.store-items li')).toHaveCount(0);
    const snap = await snapshot(page);
    expect(snap.currentIndex).toBe(1);
    expect(snap.actions).toHaveLength(3);
    await page.close();
  });

  test('reset restores the initial DOM', async ({ context }) => {
    const page = await openWithHook(context);
    await snapshot(page);
    await dispatchTwo(page);
    expect(await hookCall(page, 'storeReset', 'default')).toEqual({ ok: true });
    await expect(page.locator('.store-count')).toHaveText('0');
    await expect(page.locator('.store-items li')).toHaveCount(0);
    expect((await snapshot(page)).currentIndex).toBe(0);
    await page.close();
  });

  test('@attached when actions ran before injection', async ({ context }) => {
    const page = await openFixture(context);
    await click(page, '.store-increment-btn');
    await expect(page.locator('.store-count')).toHaveText('1');
    await injectHook(page);
    const snap = await snapshot(page);
    expect(types(snap)).toEqual(['@init', '@attached']);
    expect(snap.currentIndex).toBe(1);
    await page.close();
  });

  test('page without store returns status none', async ({ context }) => {
    const page = await openWithHook(context, '/?nostore');
    const snap = await snapshot(page);
    expect(snap).toMatchObject({ status: 'none', stores: [] });
    await page.close();
  });
});

test.describe('Store tab', () => {
  const storeTab = (panel: Page) => panel.locator('#panel-store');
  const log = (panel: Page) => storeTab(panel).getByRole('listbox', { name: 'Actions for store default' });

  test('lists the store, its live actions and the state tree', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(log(panel).getByRole('option')).toHaveCount(1);
    await expect(storeTab(panel)).not.toContainText('Store: default');
    await expect(storeTab(panel).getByRole('button', { name: 'Reset' })).toHaveCount(0);
    await expect(storeTab(panel).getByRole('button', { name: 'Hide matching' })).toHaveCount(0);
    await expect(storeTab(panel).getByRole('button', { name: 'Clear action log' })).toHaveText(/Clear/);
    await clickInPage(app, '.store-increment-btn');
    await expect(log(panel).getByRole('option')).toHaveCount(2);
    await clickInPage(app, '.store-add-btn');
    await expect(log(panel).getByRole('option')).toHaveCount(3);
    await expect(log(panel).getByRole('option').nth(0)).toHaveAttribute('aria-current', 'true');
    await storeTab(panel).getByRole('button', { name: 'Toggle items' }).click();
    await expect(storeTab(panel).locator('.property-row')).toContainText(['items', '0']);
    await app.close();
    await panel.close();
  });

  test('jumps to a row and back to the initial state', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(log(panel).getByRole('option')).toHaveCount(1);
    await clickInPage(app, '.store-increment-btn');
    await clickInPage(app, '.store-add-btn');
    await expect(log(panel).getByRole('option')).toHaveCount(3);
    await expect(log(panel).locator('.store-marker')).toHaveCount(0);
    await log(panel).getByRole('option').nth(1).click();
    await expect(storeTab(panel).getByRole('button', { name: 'Jump to state' })).toBeVisible();
    await expect(storeTab(panel).locator('[aria-label="Action payload"]')).toHaveCount(0);
    await storeTab(panel).getByRole('button', { name: 'Jump to state' }).click();
    await expect(app.locator('.store-count')).toHaveText('1');
    await expect(app.locator('.store-items li')).toHaveCount(0);
    await expect(log(panel).getByRole('option').nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(log(panel).getByRole('option').nth(1).locator('.store-marker')).toHaveText('current');
    await log(panel).getByRole('option').nth(2).click();
    await storeTab(panel).getByRole('button', { name: 'Jump to state' }).click();
    await expect(app.locator('.store-count')).toHaveText('0');
    await expect(log(panel).getByRole('option').nth(2)).toHaveAttribute('aria-current', 'true');
    await app.close();
    await panel.close();
  });

  test('shows No store found without @aurelia/state', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/?nostore', tab: 'store' });
    await expect(storeTab(panel)).toContainText('No store found');
    await app.close();
    await panel.close();
  });

  test('stacks the panes at 600px without horizontal scroll', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { width: 600, tab: 'store' });
    await expect(log(panel).getByRole('option')).toHaveCount(1);
    await expect(storeTab(panel).getByRole('separator', { name: 'Resize action log' })).toHaveAttribute('aria-orientation', 'horizontal');
    const sizes = await storeTab(panel).locator('.store-tab').evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    await app.close();
    await panel.close();
  });
});

test.describe('Store acceptance on the production fixture', () => {
  const storeTab = (panel: Page) => panel.locator('#panel-store');
  const log = (panel: Page, store = 'default') => storeTab(panel).getByRole('listbox', { name: `Actions for store ${store}` });
  const options = (panel: Page) => log(panel).getByRole('option');
  const stateRow = (panel: Page, key: string) => storeTab(panel).locator('.property-row').filter({ hasText: key });

  async function dispatchTwo(app: Page, panel: Page) {
    await clickInPage(app, '.store-increment-btn');
    await clickInPage(app, '.store-add-btn');
    await expect(options(panel)).toHaveCount(3);
  }

  test('the hook is not attached before DevTools injects it', async ({ context }) => {
    const page = await openFixture(context);
    await click(page, '.store-increment-btn');
    const probe = await page.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      return {
        hasSnapshot: typeof hook?.getStoreSnapshot,
        own: (hook?.redux?.connections ?? []).filter((c: { name?: string }) => c.name?.startsWith('au-devtools:')).length,
      };
    });
    expect(probe).toEqual({ hasSnapshot: 'undefined', own: 0 });
    await page.close();
  });

  test('hook lists the default and a named store', async ({ context }) => {
    const page = await openFixture(context, '/?cart');
    await injectHook(page);
    const snap = await snapshot(page);
    expect(snap.stores).toEqual(expect.arrayContaining([{ name: 'default', source: 'state' }, { name: 'cart', source: 'state' }]));
    expect((await snapshot(page, 'cart')).state).toEqual({ lines: 0 });
    expect(await hookCall(page, 'getStoreSnapshot', 'missing')).toHaveProperty('error');
    await page.close();
  });

  test('rows show index, label and time, and the state after the selected action', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await expect(storeTab(panel)).toContainText('Only the initial state so far. Actions the app dispatches appear here.');
    await dispatchTwo(app, panel);
    await expect(storeTab(panel)).not.toContainText('Only the initial state so far');
    await expect(log(panel).locator('.store-label')).toHaveText(['addItem', 'increment', '@init']);
    await expect(log(panel).locator('.store-index')).toHaveText(['2', '1', '0']);
    for (const time of await log(panel).locator('.store-time').allTextContents()) {
      expect(time).toMatch(/^\d{2}:\d{2}:\d{2}\.\d{3}$/);
    }
    await options(panel).nth(2).click();
    await expect(stateRow(panel, 'count')).toContainText('0');
    await options(panel).nth(1).click();
    await expect(stateRow(panel, 'count')).toContainText('1');
    await expect(storeTab(panel).locator('.property-row input, .property-row [contenteditable="true"]')).toHaveCount(0);
    await expect(options(panel).nth(0)).toHaveAttribute('aria-current', 'true');
    await expect(options(panel).nth(0)).toHaveAttribute('aria-label', /current state/);
    await app.close();
    await panel.close();
  });

  test('Changes lists what the selected action changed and rows count them', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await dispatchTwo(app, panel);
    const changes = storeTab(panel).getByRole('region', { name: 'Changes' });
    await expect(log(panel).locator('.store-changes')).toHaveText(['1', '1', '']);
    await options(panel).nth(1).click();
    await expect(changes.locator('.store-change')).toHaveText([/~\s+count\s+0 → 1/]);
    await expect(changes.getByRole('img', { name: 'changed' })).toHaveCount(1);
    expect(misplaced(await panel.evaluate(sectionIndents('#panel-store')))).toEqual([]);
    await options(panel).nth(0).click();
    await expect(changes.locator('.store-change')).toHaveText([/\+\s+items\[0\]\s+"item"/]);
    await options(panel).nth(2).click();
    await expect(changes).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('Dispatch sends a JSON action that the page and the log show', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await storeTab(panel).getByRole('button', { name: 'Dispatch an action' }).click();
    const field = storeTab(panel).getByLabel('Action (JSON)');
    await expect(field).toBeFocused();
    await field.fill('{ "type": ');
    await field.press('Control+Enter');
    await expect(storeTab(panel).getByRole('alert')).toHaveText(/^Invalid JSON: /);
    await field.fill('{ "type": "increment" }');
    await field.press('Control+Enter');
    await expect(app.locator('.store-count')).toHaveText('1');
    await expect(log(panel).locator('.store-label')).toHaveText(['increment', '@init']);
    await expect(field).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('on a row that is not the current state the toolbar starts with Jump to state and ends with More actions', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await dispatchTwo(app, panel);
    await options(panel).nth(1).click();
    await expect(options(panel).nth(1)).not.toHaveAttribute('aria-current', 'true');
    const names = await storeTab(panel).locator('.detail-bar button:not(.more-item)').evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label') ?? b.textContent!.trim()));
    expect(names[0]).toBe('Jump to state');
    expect(names.at(-1)).toBe('More actions');
    expect(names.filter((name) => name !== 'Jump to state' && name !== 'More actions').every((name) => /^Show .+ in Timeline$|^Show in Timeline$/.test(name))).toBe(true);
    await app.close();
    await panel.close();
  });

  test('Export downloads the shown state and Import replaces the page state', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await dispatchTwo(app, panel);
    await options(panel).nth(1).click();
    await storeTab(panel).getByRole('button', { name: 'More actions', exact: true }).click();
    const [download] = await Promise.all([panel.waitForEvent('download'), storeTab(panel).getByRole('menuitem', { name: 'Export' }).click()]);
    expect(download.suggestedFilename()).toBe('default-state.json');
    const stream = await download.createReadStream();
    let text = '';
    for await (const chunk of stream) text += chunk;
    expect(JSON.parse(text)).toEqual({ count: 1, items: [], auth: { token: '[hidden]' } });

    await storeTab(panel).getByRole('button', { name: 'More actions', exact: true }).click();
    await storeTab(panel).getByRole('menuitem', { name: 'Import…' }).click();
    const field = storeTab(panel).getByLabel('State (JSON)');
    await expect(field).toBeFocused();
    expect(JSON.parse(await field.inputValue())).toEqual({ count: 1, items: [], auth: { token: 'fixture-token' } });
    await field.fill('{ "count": 5, "items": [] }');
    await storeTab(panel).getByRole('button', { name: 'Apply' }).click();
    await expect(app.locator('.store-count')).toHaveText('5');
    await expect(log(panel).locator('.store-label')).toHaveText(['@import', 'addItem', 'increment', '@init']);
    await expect(options(panel).nth(0)).toHaveAttribute('aria-current', 'true');
    await app.close();
    await panel.close();
  });
  test('with the Hide values field empty, Export keeps the token', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await panel.getByRole('button', { name: 'Settings' }).click();
    const field = panel.getByLabel('Hide values of keys matching');
    await expect(field).toHaveValue('password|passwd|secret|token|authorization|api[-_]?key|cookie|session');
    await field.fill('token(');
    await field.blur();
    await expect(panel.getByRole('alert')).toHaveText('Not a valid pattern; still using the last one.');
    await field.fill('');
    await field.blur();
    await panel.getByRole('button', { name: 'Back to Store' }).click();
    await storeTab(panel).getByRole('button', { name: 'More actions', exact: true }).click();
    const [download] = await Promise.all([panel.waitForEvent('download'), storeTab(panel).getByRole('menuitem', { name: 'Export' }).click()]);
    let text = '';
    for await (const chunk of await download.createReadStream()) text += chunk;
    expect(JSON.parse(text)).toEqual({ count: 0, items: [], auth: { token: 'fixture-token' } });
    await app.close();
    await panel.close();
  });

  test('Filter actions shows matching rows only', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await dispatchTwo(app, panel);
    await storeTab(panel).getByRole('searchbox', { name: 'Filter actions' }).fill('incr');
    await expect(log(panel).locator('.store-label')).toHaveText(['increment']);
    await app.close();
    await panel.close();
  });

  test('Enter goes to the state, Jump to state jumps, a new action branches, Shift+R does nothing', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await dispatchTwo(app, panel);
    await expect(options(panel).nth(0)).toHaveAttribute('tabindex', '0');
    await options(panel).nth(0).focus();
    await panel.keyboard.press('ArrowDown');
    await expect(options(panel).nth(1)).toBeFocused();
    await expect(log(panel).locator('[role="option"][tabindex="0"]')).toHaveCount(1);
    await panel.keyboard.press('Enter');
    await expect(storeTab(panel).locator('.store-pane[tabindex="-1"]')).toBeFocused();
    await expect(app.locator('.store-items li')).not.toHaveCount(0);
    await panel.keyboard.press('Escape');
    await expect(options(panel).nth(1)).toBeFocused();
    await storeTab(panel).getByRole('button', { name: 'Jump to state' }).click();
    await expect(app.locator('.store-count')).toHaveText('1');
    await expect(app.locator('.store-items li')).toHaveCount(0);
    await expect(options(panel).nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(options(panel).nth(0)).toHaveAttribute('aria-label', /after current state/);
    await expect(storeTab(panel).getByRole('button', { name: 'Jump to state' })).toHaveCount(0);

    await clickInPage(app, '.store-increment-btn');
    await expect(options(panel)).toHaveCount(4);
    await expect(app.locator('.store-count')).toHaveText('2');
    await expect(storeTab(panel)).toContainText('Earlier branch: you jumped back and dispatched again, so these actions are no longer on the current path.');
    await expect(options(panel).nth(0)).toHaveAttribute('aria-current', 'true');

    await options(panel).nth(0).focus();
    await panel.keyboard.press('Shift+R');
    await expect(options(panel).nth(0)).toHaveAttribute('aria-current', 'true');
    await expect(app.locator('.store-count')).toHaveText('2');
    await expect(options(panel).nth(0).locator('.store-marker')).toHaveCount(0);
    await expect(options(panel)).toHaveCount(4);
    await app.close();
    await panel.close();
  });

  test('Clear action log keeps the page state', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await dispatchTwo(app, panel);
    await options(panel).nth(0).focus();
    await panel.keyboard.press('Control+k');
    await expect(options(panel)).toHaveCount(3);
    await storeTab(panel).getByRole('button', { name: 'Clear action log' }).click();
    await expect(log(panel).locator('.store-label')).toHaveText(['@cleared']);
    await expect(app.locator('.store-count')).toHaveText('1');
    await expect(app.locator('.store-items li')).toHaveCount(1);
    await clickInPage(app, '.store-increment-btn');
    await expect(options(panel)).toHaveCount(2);
    await app.close();
    await panel.close();
  });

  test('switches to a named store', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { url: '/?cart', tab: 'store' });
    const picker = storeTab(panel).getByRole('combobox', { name: 'Store' });
    await expect(picker).toHaveValue('default');
    await expect(options(panel)).toHaveCount(1);
    await picker.selectOption('cart');
    await expect(log(panel, 'cart').getByRole('option')).toHaveCount(1);
    await expect(stateRow(panel, 'lines')).toContainText('0');
    await app.close();
    await panel.close();
  });
});

test.describe('Store spec scenarios on the production fixture', () => {
  const storeTab = (panel: Page) => panel.locator('#panel-store');
  const options = (panel: Page) => storeTab(panel).getByRole('listbox', { name: 'Actions for store default' }).getByRole('option');

  async function openWithHook(context: BrowserContext, url = '/') {
    const page = await openFixture(context, url);
    await injectHook(page);
    return page;
  }

  test('the log is capped at the timeline buffer size and keeps row 0', async ({ context }) => {
    const page = await openWithHook(context);
    await hookCall(page, 'configureTimeline', { bufferSize: 50 });
    await snapshot(page);
    await page.evaluate(() => {
      const button = document.querySelector('.store-increment-btn') as HTMLElement;
      for (let i = 0; i < 52; i++) button.click();
    });
    await expect(page.locator('.store-count')).toHaveText('52');
    const snap = await snapshot(page);
    expect(snap.actions.map((a) => a.index)).toEqual([0, ...Array.from({ length: 49 }, (_, i) => i + 4)]);
    expect(await hookCall(page, 'getStoreState', 'default', 2)).toEqual({ error: 'not-kept' });
    expect(await hookCall(page, 'storeJumpTo', 'default', 2)).toEqual({ error: 'not-kept' });
    await expect(page.locator('.store-count')).toHaveText('52');
    await page.close();
  });

  test('each dispatch pushes one store-action event with the resulting state', async ({ context }) => {
    const page = await openWithHook(context);
    await snapshot(page);
    await page.evaluate(() => {
      const w = window as any;
      w.__storeEvents = [];
      window.addEventListener('message', (e) => {
        if (e.data?.source === 'aurelia-devtools-hook') w.__storeEvents.push(...e.data.events.filter((ev: { kind: string }) => ev.kind === 'store-action'));
      });
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true);
    });
    await click(page, '.store-increment-btn');
    await expect.poll(() => page.evaluate(() => (window as any).__storeEvents.length)).toBe(1);
    const payload = await page.evaluate(() => (window as any).__storeEvents[0].payload);
    expect(payload).toMatchObject({ store: 'default', index: 1, action: { type: 'increment' }, state: { count: 1, items: [] } });
    expect(typeof payload.t).toBe('number');
    await page.close();
  });

  test('a real Redux DevTools extension keeps the app connection, never gets the hook one, and both can jump', async ({ context }) => {
    const page = await context.newPage();
    await page.addInitScript(() => {
      const w = window as any;
      w.__fakeRedux = { connects: [], inits: [], listeners: [] };
      w.__REDUX_DEVTOOLS_EXTENSION__ = {
        connect(options: { name?: string }) {
          w.__fakeRedux.connects.push(options?.name ?? null);
          return {
            init(state: unknown) { w.__fakeRedux.inits.push(JSON.parse(JSON.stringify(state))); },
            subscribe(listener: unknown) { w.__fakeRedux.listeners.push(listener); return () => {}; },
            send() {}, unsubscribe() {}, error() {},
          };
        },
      };
    });
    await page.goto('/?reduxApp');
    await waitForAureliaDetection(page);
    await expect.poll(() => page.evaluate(() => (window as any).__fakeRedux.connects.length)).toBe(1);
    expect(await page.evaluate(() => (window as any).__fakeRedux.inits)).toEqual([{ count: 0, items: [], auth: { token: 'fixture-token' } }]);
    await injectHook(page);
    const snap = await snapshot(page);
    expect(snap.status).toBe('ok');
    expect(snap.timeTravel).toBe(true);
    await click(page, '.store-increment-btn');
    await click(page, '.store-add-btn');
    await expect(page.locator('.store-items li')).toHaveCount(1);
    expect(await hookCall(page, 'storeJumpTo', 'default', 1)).toEqual({ ok: true });
    await expect(page.locator('.store-items li')).toHaveCount(0);
    const fake = await page.evaluate(() => (window as any).__fakeRedux.connects);
    expect(fake).toHaveLength(1);
    expect(fake.filter((name: string | null) => name?.startsWith('au-devtools:'))).toEqual([]);

    const before = await snapshot(page);
    await page.evaluate(() => (window as any).__fakeRedux.listeners[0]({
      type: 'DISPATCH', payload: { type: 'JUMP_TO_STATE' }, state: JSON.stringify({ count: 7, items: ['a', 'b'] }),
    }));
    await expect(page.locator('.store-count')).toHaveText('7');
    await expect(page.locator('.store-items li')).toHaveCount(2);
    const after = await snapshot(page);
    expect(after.state).toEqual({ count: 7, items: ['a', 'b'] });
    expect(after.actions).toHaveLength(before.actions.length);
    expect(after.currentIndex).toBe(before.currentIndex);
    await page.close();
  });

  test('a double-click only selects, Shift+R outside the tab does nothing', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await clickInPage(app, '.store-increment-btn');
    await clickInPage(app, '.store-add-btn');
    await expect(options(panel)).toHaveCount(3);
    await options(panel).nth(1).dblclick();
    await expect(options(panel).nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(options(panel).nth(0)).toHaveAttribute('aria-current', 'true');
    await expect(app.locator('.store-items li')).toHaveCount(1);
    await storeTab(panel).getByRole('button', { name: 'Jump to state' }).click();
    await expect(app.locator('.store-items li')).toHaveCount(0);
    await expect(options(panel).nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(panel.locator('[role="status"][aria-live="polite"]')).toContainText('Page state set to #1 increment');

    await panel.locator('body').focus();
    await panel.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await panel.keyboard.press('Shift+R');
    await expect(options(panel).nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(app.locator('.store-count')).toHaveText('1');
    await app.close();
    await panel.close();
  });

  test('no snapshot while hidden, exactly one on show', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'store' });
    await expect(options(panel)).toHaveCount(1);
    await panel.evaluate(() => {
      const w = window as any;
      const host = w.__vm.debugHost;
      const original = host.getStoreSnapshot;
      w.__snapshotCalls = 0;
      host.getStoreSnapshot = (...args: unknown[]) => { w.__snapshotCalls++; return original(...args); };
      window.dispatchEvent(new CustomEvent('au-devtools:visibility', { detail: { visible: false } }));
    });
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(false));
    await clickInPage(app, '.store-increment-btn');
    await clickInPage(app, '.store-add-btn');
    await expect(app.locator('.store-items li')).toHaveCount(1);
    // a check that a hidden panel reads no snapshot: give a late read time to happen
    await panel.waitForTimeout(500);
    expect(await panel.evaluate(() => (window as any).__snapshotCalls)).toBe(0);
    await expect(options(panel)).toHaveCount(1);

    await panel.evaluate(() => window.dispatchEvent(new CustomEvent('au-devtools:visibility', { detail: { visible: true } })));
    await expect(options(panel)).toHaveCount(3);
    await expect(panel.locator('[role="status"][aria-live="polite"]')).toContainText('2 actions');
    // a check that showing the panel reads one snapshot only: give a second read time to happen
    await panel.waitForTimeout(300);
    expect(await panel.evaluate(() => (window as any).__snapshotCalls)).toBe(1);
    await app.close();
    await panel.close();
  });
});
