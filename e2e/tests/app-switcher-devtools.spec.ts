import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { test as panelTest } from '../helpers/extension-fixture';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The toolbar app switcher (app-switcher): shown only with two or more apps; picking one scopes Components, Services and Messaging

const FIXTURES = [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']];
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const SWITCHER = `document.querySelector('.panel-bar .app-switcher-btn')`;
const ROWS = (panel: string) =>
  `[...document.querySelectorAll('#panel-${panel} [role=treeitem]')].map((r) => r.getAttribute('aria-level') + ' ' + r.getAttribute('aria-label').split(',')[0].trim())`;
const TOP = (panel: string) => `${ROWS(panel)}.filter((r) => r.startsWith('1 '))`;

async function openApp(context: BrowserContext, base: string, query: string): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(`${base}${query}`);
  await expect(app.locator('p.home-page')).toBeVisible();
  if (query) await expect(app.locator('.second-note')).toBeVisible();
  return app;
}

async function openPanel(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  return panel;
}

async function pickApp(panel: Cdp, name: string) {
  await panel.eval(`(${SWITCHER}.click(), true)`);
  const item = `[...document.querySelectorAll('.app-menu [role=menuitemradio]')].find((i) => i.querySelector('.app-menu-name')?.textContent.trim() === ${JSON.stringify(name)})`;
  await expect.poll(() => panel.eval<boolean>(`!!${item}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${item}.click(), true)`);
  await expect.poll(() => panel.eval<string>(`${SWITCHER}.getAttribute('aria-label')`)).toBe(`App: ${name}, 2 of 2`);
}

test.describe('App switcher in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [label, base] of FIXTURES) {
    test(`Switcher in Chrome (${label}): shown with ?twoApps, absent without`, async () => {
      await openApp(context, base, '');
      let panel = await openPanel(port);
      await expect.poll(() => panel.eval<string>(`${VM}.versionLabel`), { timeout: 15000 }).toBe(label);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#tab-components')`)).toBe(true);
      expect(await panel.eval<string>(`document.querySelector('.panel-bar').textContent`)).not.toContain(label);
      expect(await panel.eval<boolean>(`!!${SWITCHER}`)).toBe(false);
      panel.close();

      await openApp(context, base, '?twoApps');
      panel = await openPanel(port);
      await expect.poll(() => panel.eval<string>(`${SWITCHER}?.getAttribute('aria-label') ?? ''`), { timeout: 15000 }).toBe('App: All apps');
      await panel.eval(`(${SWITCHER}.click(), true)`);
      const items = `[...document.querySelectorAll('.app-menu [role=menuitemradio]')].map((i) => i.querySelector('.app-menu-name').textContent.trim() + ' ' + i.getAttribute('aria-checked'))`;
      await expect.poll(() => panel.eval<string[]>(items), { timeout: 10000 }).toEqual(['All apps true', 'app false', 'second-app false']);
      expect(await panel.eval<string>(`document.querySelector('.app-menu-note').textContent.trim()`)).toBe('Scopes Components, Services and Messaging.');
      panel.close();
    });

    test(`Scoped tabs in Chrome (${label}): the second app alone in Components, Services and Messaging; Timeline unchanged`, async () => {
      await openApp(context, base, '?twoApps');
      const panel = await openPanel(port);
      await expect.poll(() => panel.eval<string[]>(TOP('components')), { timeout: 15000 }).toEqual(['1 app', '1 second-app']);
      await pickApp(panel, 'second-app');
      await expect.poll(() => panel.eval<string[]>(TOP('components')), { timeout: 10000 }).toEqual(['1 second-app']);

      await panel.eval(`(document.getElementById('tab-services').click(), true)`);
      await expect.poll(() => panel.eval<string[]>(TOP('services')), { timeout: 15000 }).toEqual(['1 Root container (app 2)']);

      await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'subscribers', true)`);
      await expect.poll(() => panel.eval<string[]>(TOP('messaging')), { timeout: 15000 }).toEqual(['1 second-app']);

      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      await expect.poll(() => panel.eval<boolean>(`!document.getElementById('panel-timeline').hidden`)).toBe(true);
      expect(await panel.eval<number | null>(`${VM}.appScope`)).toBe(1);

      await panel.eval(`(${SWITCHER}.click(), true)`);
      const all = `[...document.querySelectorAll('.app-menu [role=menuitemradio]')][0]`;
      await expect.poll(() => panel.eval<boolean>(`!!${all}`)).toBe(true);
      await panel.eval(`(${all}.click(), true)`);
      await panel.eval(`(document.getElementById('tab-components').click(), true)`);
      await expect.poll(() => panel.eval<string[]>(TOP('components')), { timeout: 10000 }).toEqual(['1 app', '1 second-app']);
      panel.close();
    });
  }

  test('Pick kept on Aurelia 1: DevTools selecting <body>, which hosts app, does not drop the pick', async () => {
    await openApp(context, 'http://localhost:4175/', '?twoApps');
    const panel = await openPanel(port);
    await expect.poll(() => panel.eval<string[]>(TOP('components')), { timeout: 15000 }).toEqual(['1 app', '1 second-app']);
    await pickApp(panel, 'second-app');
    await new Promise((resolve) => setTimeout(resolve, 2000));
    await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'subscribers', true)`);
    await expect.poll(() => panel.eval<string[]>(TOP('messaging')), { timeout: 15000 }).toEqual(['1 second-app']);
    expect(await panel.eval<number | null>(`${VM}.appScope`)).toBe(1);
    panel.close();
  });
});

// Design "Verify first" 2: the tab bar at 420, 554 and 760 px with one and two apps, printed for QA
const TWO_APPS = [
  { version: 2, host: 'app', startedAt: 0, rootId: 'aui-1', router: true, stores: ['default'] },
  { version: 2, host: 'second-app', startedAt: 0, rootId: 'aui-9', router: false, stores: [] },
];

panelTest.describe('App switcher tab bar room', () => {
  for (const width of [420, 554, 760]) {
    panelTest(`Tab bar room at ${width}px: two apps cost at most one tab`, async ({ context, extensionId }) => {
      const page = await context.newPage();
      await page.setViewportSize({ width, height: 720 });
      await page.goto(`chrome-extension://${extensionId}/panel.html`);
      await page.waitForSelector('panel-app', { timeout: 10000 });
      const shownTabs = async (apps: unknown[]) => {
        await page.evaluate((list) => {
          const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
          vm.status.state = 'detected';
          vm.status.version = 2;
          vm.apps = list;
        }, apps);
        await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
        return page.getByRole('tablist', { name: 'Aurelia panel' }).getByRole('tab').allTextContents();
      };
      const one = await shownTabs([TWO_APPS[0]]);
      await expect(page.locator('.app-switcher-btn')).toHaveCount(0);
      const two = await shownTabs(TWO_APPS);
      await expect(page.locator('.app-switcher-btn')).toHaveAttribute('aria-label', 'App: All apps');
      const icon = await page.locator('.app-switcher-icon').isVisible();
      console.log(`[app-switcher] ${width}px one app: ${one.join(', ')} | two apps: ${two.join(', ')} | icon only: ${icon}`);
      expect(icon).toBe(width < 900);
      expect(one.length - two.length).toBeLessThanOrEqual(1);
      await page.close();
    });
  }
});
