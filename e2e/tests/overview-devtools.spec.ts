import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, realKey, showPanel } from '../helpers/devtools-cdp';

const FIXTURES = [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']] as const;
const APPS = `[...document.querySelectorAll('#panel-overview .overview-app')].map((c) => c.textContent)`;
const PAGE_TEXT = `document.querySelector('#panel-overview [aria-label="This page"]')?.textContent ?? ''`;
const page = async (panel: { eval<T>(code: string): Promise<T> }) => (await panel.eval<string>(PAGE_TEXT)).replace(/\s+/g, ' ').trim();
const apps = async (panel: { eval<T>(code: string): Promise<T> }) => (await panel.eval<string[]>(APPS)).map((c) => c.replace(/\s+/g, ' ').trim());
const STATUS = `[...document.querySelectorAll('footer[aria-label="Status"] .status-item')].map((item) => item.textContent.trim())`;
const VM =`document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;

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

    test(`Overview (${label}): one section per app named by its root, the counts text selects the second root`, async () => {
      const { app, panel } = await openOverview(`${base}?twoApps`);
      await expect(app.locator('.second-note')).toBeVisible();
      await expect.poll(() => panel.eval<string[]>(APPS), { timeout: 15000 }).toHaveLength(2);
      const [first, second] = await apps(panel);
      expect(first).toMatch(/^app( <[a-z-]+>)? Aurelia [12] Route \/\S* \d+ routes? Store 1 store · default Components \d+ components?( · \d+ attributes?)?/);
      expect(second).toMatch(/^second-app( <[a-z-]+>)? Aurelia [12] Components [1-9]\d* components?/);
      expect(second).not.toContain('No router');
      expect(`${first} ${second}`).not.toMatch(/App 1|None|Version|Show root|Libraries/);
      const links = await panel.eval<string[][]>(`[...document.querySelectorAll('#panel-overview .overview-links a')].map((a) => [a.textContent.trim(), a.getAttribute('href')])`);
      expect(links).toEqual([['Aurelia home page', 'https://aurelia.io'], ['Aurelia docs', label === 'Aurelia 1' ? 'https://aurelia.io/docs' : 'https://docs.aurelia.io']]);
      await expect.poll(() => page(panel)).toBe('');
      expect(await panel.eval<string[]>(STATUS)).toEqual(['2 apps']);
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

  for (const [label, url, tag] of [['Aurelia 2', 'http://localhost:4192/?nostore', 'store-panel'], ['Aurelia 1', 'http://localhost:4175/?nobadge', 'static-badge']] as const) {
    test(`Unregistered element (${label}): This page names the tag and its link selects the component`, async () => {
      const { panel } = await openOverview(url);
      await expect.poll(() => page(panel), { timeout: 15000 }).toBe(`This page <${tag}> in app is not registered app`);
      const link = `document.querySelector('#panel-overview [aria-label="This page"] button')`;
      expect(await panel.eval<string>(`${link}.title`)).toBe('Select app in Components');
      await panel.eval(`(${link}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
      const selected = `document.querySelector('#panel-components [role=treeitem][aria-selected=true]')?.getAttribute('aria-label').split(',')[0].trim() ?? ''`;
      await expect.poll(() => panel.eval<string>(selected), { timeout: 10000 }).toBe('app');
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

  test('Overview (Aurelia 2): the facts start at the section title inset', async () => {
    const { panel } = await openOverview('http://localhost:4192/');
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-overview .overview-app dt').length`), { timeout: 15000 }).toBeGreaterThan(0);
    const left = (selector: string) => `document.querySelector('#panel-overview .overview-app ${selector}').getBoundingClientRect().left`;
    expect(await panel.eval<number>(left('dt'))).toBe(await panel.eval<number>(left('.overview-title')));
    panel.close();
  });

  test('Overview (Aurelia 2): the errors link opens Components with the has:errors search', async () => {
    const { app, panel } = await openOverview('http://localhost:4192/');
    await expect(app.locator('user-card').first()).toBeVisible();
    await app.locator('.break-widget input').check();
    const errorsLink = `document.querySelector('#panel-overview .overview-errors')`;
    await expect.poll(async () => {
      await panel.eval(`(${VM}.overviewTab?.load(), true)`);
      return panel.eval<string>(`${errorsLink}?.textContent.trim() ?? ''`);
    }, { timeout: 15000 }).toMatch(/^\d+ errors?$/);
    await panel.eval(`(${errorsLink}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components .tree-search input').value`)).toBe('has:errors');
    panel.close();
  });

  test('Overview names the apps in iframes on a page without its own app', async () => {
    const { app, panel } = await openOverview('http://localhost:4192/frames.html');
    await expect.poll(() => app.frame({ url: 'http://localhost:4192/' })?.locator('counter').count() ?? 0, { timeout: 15000 }).toBeGreaterThan(0);
    await expect.poll(() => page(panel), { timeout: 15000 }).toMatch(/^This page (.*, )?1 app in localhost:4192\/(, .*)?$/);
    panel.close();
  });
});
