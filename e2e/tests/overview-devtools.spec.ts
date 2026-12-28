import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, realKey, showPanel } from '../helpers/devtools-cdp';

const FIXTURES = [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']] as const;
const APPS = `[...document.querySelectorAll('#panel-overview .overview-app')].map((c) => c.textContent)`;
const PAGE_TEXT = `document.querySelector('#panel-overview [aria-label="This page"]')?.textContent ?? ''`;
const page = async (panel: { eval<T>(code: string): Promise<T> }) => (await panel.eval<string>(PAGE_TEXT)).replace(/\s+/g, ' ').trim();
const apps = async (panel: { eval<T>(code: string): Promise<T> }) => (await panel.eval<string[]>(APPS)).map((c) => c.replace(/\s+/g, ' ').trim());
const STATUS = `[...document.querySelectorAll('footer[aria-label="Status"] .status-item')].map((item) => item.textContent.trim())`;
const TILES = `[...document.querySelectorAll('#panel-overview .overview-app')].map((c) => [...c.querySelectorAll('.overview-tile')].map((t) => t.getAttribute('aria-label')))`;
const TILE = (label: string) => `[...document.querySelectorAll('#panel-overview .overview-tile')].find((t) => t.getAttribute('aria-label').startsWith('${label},'))`;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;

test.describe('Overview tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function openOverview(url: string) {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('tab-overview')`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(document.getElementById('tab-overview').click(), true)`);
    return { app, panel };
  }

  for (const [label, base] of FIXTURES) {
    test(`a fresh panel (${label}) opens on Overview with its app section`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(base);
      const panel = await showPanel(port, 'Aurelia', '/panel.html', { tab: null });
      await expect.poll(() => panel.eval<string | null>(`document.querySelector('[role="tab"][aria-selected="true"]')?.id ?? null`), { timeout: 15000 }).toBe('tab-overview');
      await expect.poll(() => panel.eval<string[]>(APPS), { timeout: 15000 }).toHaveLength(1);
      panel.close();
    });

    test(`Overview (${label}): one section per app named by its root, the name selects the second root`, async () => {
      const { app, panel } = await openOverview(`${base}?twoApps`);
      await expect(app.locator('.second-note')).toBeVisible();
      await expect.poll(() => panel.eval<string[]>(APPS), { timeout: 15000 }).toHaveLength(2);
      const [first, second] = await apps(panel);
      expect(first).toMatch(/^app( <[a-z-]+>)? Components/);
      expect(second).toMatch(/^second-app( <[a-z-]+>)? Components/);
      const [firstTiles, secondTiles] = await panel.eval<string[][]>(TILES);
      expect(firstTiles).toEqual([expect.stringMatching(/^Components, \d+$/), expect.stringMatching(/^Routes, \d+(, at \/.+)?$/), 'Stores, 1']);
      expect(secondTiles).toEqual([expect.stringMatching(/^Components, [1-9]\d*$/)]);
      expect(second).not.toContain('No router');
      expect(`${first} ${second}`).not.toMatch(/App 1|None|Version|Show root|Libraries/);
      const links = await panel.eval<string[][]>(`[...document.querySelectorAll('#panel-overview .overview-links a')].map((a) => [a.textContent.trim(), a.getAttribute('href')])`);
      expect(links).toEqual([
        ['Home page', 'https://aurelia.io'],
        ['Docs', label === 'Aurelia 1' ? 'https://aurelia.io/docs' : 'https://docs.aurelia.io'],
        ['GitHub', label === 'Aurelia 1' ? 'https://github.com/aurelia/framework' : 'https://github.com/aurelia/aurelia'],
        ['Community', 'https://discourse.aurelia.io'],
      ]);
      expect(await panel.eval<string>(`document.querySelector('#panel-overview h1').textContent.trim()`)).toBe(label);
      expect(await panel.eval<string>(`document.querySelector('#panel-overview .overview-hero').textContent`)).not.toContain(new URL(base).host);
      expect(await panel.eval<string>(`${TILE('Stores')}.title`)).toBe('Show the state in the Store tab: default');
      expect(await panel.eval<boolean>(`document.querySelector('#panel-overview .overview-logo').naturalWidth > 0`)).toBe(true);
      await expect.poll(() => page(panel)).toBe('');
      expect(await panel.eval<string[]>(STATUS)).toEqual([]);
      expect(await panel.eval<string>(`document.querySelector('footer[aria-label="Status"] refresh-button button').getAttribute('aria-label')`)).toBe('Refresh apps');
      expect(await panel.eval<number>(`document.querySelectorAll('#panel-overview .pane-toolbar').length`)).toBe(0);
      await panel.eval(`([...document.querySelectorAll('#panel-overview .overview-app')][1].querySelector('button').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
      const selected = `document.querySelector('#panel-components [role=treeitem][aria-selected=true]')?.getAttribute('aria-label').split(',')[0].trim() ?? ''`;
      await expect.poll(() => panel.eval<string>(selected), { timeout: 10000 }).toBe('second-app');
      panel.close();
    });
  }

  for (const [label, base] of FIXTURES) {
    test(`Quiet fixtures (${label}): no unregistered element is listed`, async () => {
      const { panel } = await openOverview(base);
      await expect.poll(() => panel.eval<string[]>(APPS), { timeout: 15000 }).toHaveLength(1);
      expect(await panel.eval<unknown[]>(`${VM}.debugHost.getUnknownElements()`)).toEqual([]);
      expect(await page(panel)).toBe('');
      panel.close();
    });
  }

  for (const [label, url] of [['Aurelia 2', 'http://localhost:4192/?nostore'], ['Aurelia 1', 'http://localhost:4175/?nobadge']] as const) {
    test(`Unregistered element (${label}): Problems lists it, This page does not`, async () => {
      const { panel } = await openOverview(url);
      await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('tab-problems')`), { timeout: 15000 }).toBe(true);
      expect(await page(panel)).toBe('');
      panel.close();
    });
  }

  test('Real panel: the first-run hint shows on a fresh profile and Ctrl+K hides it for good', async () => {
    const { panel } = await openOverview('http://localhost:4192/');
    const HINT = `document.querySelector('#panel-overview .overview-hint')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`;
    await expect.poll(() => panel.eval<string>(HINT), { timeout: 15000 }).toBe('Alt+P picks a component. Ctrl+K finds any tab or component. Dismiss');
    expect(await panel.eval<string>(`document.querySelector('#panel-overview .overview-hint').getAttribute('role')`)).toBe('note');
    await expect.poll(() => panel.eval<boolean>(`(() => { const tab = document.querySelector('#tab-overview'); tab.focus(); return document.activeElement === tab; })()`)).toBe(true);
    await realKey(panel, 'KeyK', 'k', 2);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('command-palette [role=combobox]')`)).toBe(true);
    await realKey(panel, 'Escape', 'Escape', 0);
    await expect.poll(() => panel.eval<string>(HINT)).toBe('');
    await panel.eval(`(location.reload(), true)`);
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-overview .overview-app').length`), { timeout: 15000 }).toBeGreaterThan(0);
    expect(await panel.eval<string>(HINT)).toBe('');
    panel.close();
  });

  test('Overview (Aurelia 2): header, title, tiles and facts share one inset, and nothing overflows at 320 px', async () => {
    const { panel } = await openOverview('http://localhost:4192/?plugins');
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-overview .overview-app dt').length`), { timeout: 15000 }).toBeGreaterThan(0);
    const lefts = `['.overview-logo', '.overview-title', '.overview-tile', 'dt'].map((s) => Math.round(document.querySelector('#panel-overview ' + s).getBoundingClientRect().left))`;
    expect(new Set(await panel.eval<number[]>(lefts)).size).toBe(1);
    await panel.eval(`(document.querySelector('panel-app').style.width = '320px', true)`);
    await expect.poll(() => panel.eval<number>(`document.querySelector('#panel-overview .overview-logo').getBoundingClientRect().width`)).toBe(40);
    expect(new Set(await panel.eval<number[]>(lefts)).size).toBe(1);
    expect(await panel.eval<boolean>(`(() => { const el = document.querySelector('#panel-overview .overview-tab'); return el.scrollWidth <= el.clientWidth; })()`)).toBe(true);
    panel.close();
  });

  for (const [label, base, fail] of [
    [...FIXTURES[0], (app: Page) => app.locator('.break-widget input').check()],
    [...FIXTURES[1], (app: Page) => app.locator('button.fail-attached-btn').click()],
  ] as const) {
    test(`Overview (${label}): the Problems tile appears with a failed component and opens Problems`, async () => {
      const { app, panel } = await openOverview(base);
      await expect.poll(() => panel.eval<string[]>(APPS), { timeout: 15000 }).toHaveLength(1);
      await fail(app);
      await expect.poll(() => panel.eval<string>(`${TILE('Problems')}?.getAttribute('aria-label') ?? ''`), { timeout: 15000 }).toMatch(/^Problems, \d+, \d+ errors?/);
      await panel.eval(`(${TILE('Problems')}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('problems');
      panel.close();
    });
  }

  for (const [label, url, names] of [
    ['Aurelia 2', 'http://localhost:4192/?plugins', ['Cart', 'Dialogs']],
    ['Aurelia 1', 'http://localhost:4175/?plugin', ['V1 Cart']],
  ] as const) {
    test(`Overview (${label}) names the app's own plugin and leads to it`, async () => {
      const { panel } = await openOverview(url);
      const links = `[...([...document.querySelectorAll('#panel-overview .overview-app dt')].find((dt) => dt.textContent.trim() === 'Plugins')?.nextElementSibling.querySelectorAll('button') ?? [])]`;
      await expect.poll(() => panel.eval<string[]>(`${links}.map((b) => b.textContent.trim())`), { timeout: 15000 }).toEqual([...names]);
      const selected = `document.querySelector('#tab-plugins')?.getAttribute('aria-selected') === 'true' && document.querySelector('#panel-plugins [role=option][aria-selected=true] .timeline-title')?.textContent.trim()`;
      for (const [index, name] of [...names.entries()].reverse()) {
        await panel.eval(`(document.getElementById('tab-overview').click(), true)`);
        await panel.eval(`(${links}[${index}].click(), true)`);
        await expect.poll(() => panel.eval<string | false>(selected)).toBe(name);
      }
      panel.close();
    });
  }

  test('Overview names the apps in iframes on a page without its own app', async () => {
    const { app, panel } = await openOverview('http://localhost:4192/frames.html');
    await expect.poll(() => app.frame({ url: 'http://localhost:4192/' })?.locator('counter').count() ?? 0, { timeout: 15000 }).toBeGreaterThan(0);
    await expect.poll(() => page(panel), { timeout: 15000 }).toMatch(/^This page (.*, )?1 app in localhost:4192\/(, .*)?$/);
    await expect.poll(async () => (await panel.eval<string[]>(STATUS)).join()).toMatch(/^(1 app|\d+ apps) in (iframes|other frames)$/);
    panel.close();
  });
});
