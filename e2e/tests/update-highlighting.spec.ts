import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';

const PROD_URL = 'http://localhost:4174/';
const SETTING = 'Track updates';
const PLUS = 'counter button.increment';

interface Flash { componentId: string; name: string; count: number; rect: { x: number; y: number; width: number; height: number } }

const hook = (app: Page, method: string, ...args: unknown[]) =>
  app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });
const flashes = (app: Page): Promise<Flash[]> => hook(app, 'getUpdateFlashes') as Promise<Flash[]>;
const counterRect = (app: Page) =>
  app.evaluate(() => {
    const r = document.querySelector('counter')!.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  });
const counterHostState = (app: Page) =>
  app.evaluate(() => {
    const el = document.querySelector('counter') as HTMLElement;
    return { className: el.className, style: el.getAttribute('style'), attributes: [...el.attributes].map((a) => `${a.name}=${a.value}`) };
  });

async function openApp(context: BrowserContext, url = '/') {
  const app = await context.newPage();
  await app.goto(url);
  await waitForAureliaDetection(app);
  await injectHook(app);
  return app;
}

async function expectCounterFlash(app: Page) {
  expect(await hook(app, 'enableUpdateHighlight', true)).toEqual({ enabled: true, status: 'ok' });
  await clickInPage(app, PLUS);
  // Main Counter binds value two-way, so app's binding writes back too
  await expect.poll(async () => (await flashes(app)).map((f) => f.name).sort()).toEqual(['app', 'counter']);
  const flash = (await flashes(app)).find((f) => f.name === 'counter')!;
  const host = await counterRect(app);
  for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(flash.rect[key] - host[key])).toBeLessThanOrEqual(1);
  const names = Object.fromEntries((await hook(app, 'getComponentTreeV2') as any).apps.flatMap(function walk(n: any): [string, string][] {
    return [[n.componentId, n.name], ...n.children.flatMap(walk)];
  }));
  const counted = Object.keys(await hook(app, 'getUpdateCounts') as Record<string, number>).map((id) => names[id]);
  expect(counted.sort()).toEqual(['app', 'counter']);
  await app.waitForTimeout(700);
  expect(await flashes(app)).toEqual([]);
}

const settingsCheckbox = async (page: Page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  return page.getByRole('region', { name: 'Settings' }).getByRole('checkbox', { name: SETTING });
};

const counterRow = (panel: Page) => panel.locator('[role=treeitem]').filter({ has: panel.locator('.node-name', { hasText: /^counter$/ }) }).first();

test.describe('Update highlighting', () => {
  test('a counter click flashes counter only, on its host rect, for about 600 ms', async ({ context }) => {
    const app = await openApp(context);
    await expectCounterFlash(app);
    await app.close();
  });

  test('works on the production (mangled) build', async ({ context }) => {
    const app = await openApp(context, PROD_URL);
    await expectCounterFlash(app);
    await app.close();
  });

  test('enabling on an idle page and toggling an if adds no flash and no count', async ({ context }) => {
    const app = await openApp(context);
    await hook(app, 'enableUpdateHighlight', true);
    // The fixture starts with the panel shown: hide it, then show it again
    await clickInPage(app, 'button.toggle-panel-btn');
    await app.waitForSelector('toggled-panel', { state: 'detached' });
    await clickInPage(app, 'button.toggle-panel-btn');
    await app.waitForSelector('toggled-panel', { state: 'attached' });
    await app.waitForTimeout(100);
    expect(await flashes(app)).toEqual([]);
    expect(await hook(app, 'getUpdateCounts')).toEqual({});
    await app.close();
  });

  test('with the setting off a click draws nothing and adds no host element', async ({ context }) => {
    const app = await openApp(context);
    await clickInPage(app, PLUS);
    await app.waitForTimeout(100);
    expect(await flashes(app)).toEqual([]);
    expect(await app.locator('au-devtools-updates').count()).toBe(0);
    await app.close();
  });

  test('the settings dialog shows the checkbox with its hint and shortcut', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/panel.html`);
    await page.waitForSelector('panel-app', { timeout: 10000 });
    const checkbox = await settingsCheckbox(page);
    await expect(checkbox).not.toBeChecked();
    await expect(checkbox).toHaveAttribute('aria-keyshortcuts', 'Alt+U');
    await expect(checkbox).toHaveAccessibleDescription(/re-renders/);
    const boxes = page.getByRole('region', { name: 'Settings' }).getByRole('checkbox');
    await expect(boxes.nth(1)).toHaveAccessibleName('Highlight on hover');
    await expect(boxes.nth(2)).toHaveAccessibleName(SETTING);
    await page.close();
  });

  test('tree counts, single-click on the badge, and Clear counts', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    await panel.waitForSelector('[role=tree][aria-label=Components] [role=treeitem]');
    const before = await counterHostState(app);
    const clearWhileOff = panel.getByRole('button', { name: 'Clear counts' });
    await expect(clearWhileOff).toHaveAttribute('aria-disabled', 'true');
    await expect(clearWhileOff).toHaveAttribute('title', 'Turn on Track updates in Settings to count updates');
    const checkbox = await settingsCheckbox(panel);
    await checkbox.check();
    await panel.keyboard.press('Escape');
    await expect.poll(() => hook(app, 'getUpdateCounts')).toEqual({});

    const clear = panel.getByRole('button', { name: 'Clear counts' });
    await expect(clear).toHaveAttribute('aria-disabled', 'true');
    const row = counterRow(panel);
    await clickInPage(app, PLUS);
    // Each click updates three counter bindings: the value text, its doubled title and counter-badge's count
    await expect(row.locator('.node-kind.count')).toHaveText('×3');
    await clickInPage(app, PLUS);
    await expect(row.locator('.node-kind.count')).toHaveText('×6');
    await expect(row).toHaveAttribute('aria-label', /updated 6 times/);

    await row.locator('.node-kind.count').click();
    await expect(row).toHaveAttribute('aria-selected', 'true');
    await expect(row.locator('.node-kind.count')).toHaveText('×6');

    await expect(clear).not.toHaveAttribute('aria-disabled', 'true');
    await clear.click();
    await expect(panel.locator('.node-kind.count')).toHaveCount(0);
    expect(await hook(app, 'getUpdateCounts')).toEqual({});
    await expect(clear).toHaveAttribute('aria-disabled', 'true');
    expect(await counterHostState(app)).toEqual(before);
    await app.close();
    await panel.close();
  });
});
