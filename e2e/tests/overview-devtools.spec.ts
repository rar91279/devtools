import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

const FIXTURES = [['Aurelia 2', 'http://localhost:4192/', 2], ['Aurelia 1', 'http://localhost:4175/', 1]] as const;
const CARDS = `[...document.querySelectorAll('#panel-overview .overview-card')].map((c) => c.textContent)`;
const cards = async (panel: { eval<T>(code: string): Promise<T> }) => (await panel.eval<string[]>(CARDS)).map((c) => c.replace(/\s+/g, ' ').trim());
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

  for (const [label, base, version] of FIXTURES) {
    test(`Overview (${label}): one card per app, Show root selects the second root`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${base}?twoApps`);
      await expect(app.locator('.second-note')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('tab-overview')`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(document.getElementById('tab-overview').click(), true)`);
      await expect.poll(() => panel.eval<string[]>(CARDS), { timeout: 15000 }).toHaveLength(2);
      const [first, second] = await cards(panel);
      expect(first).toContain(`App 1 Version Aurelia ${version} Root app`);
      expect(first).toMatch(/Router Router, \d+ routes? Store default/);
      expect(second).toContain('App 2');
      expect(second).toContain('second-app');
      expect(second).toContain('Router No router Store No store');
      expect(second).toMatch(/Components [1-9]\d* custom elements?/);
      await panel.eval(`([...document.querySelectorAll('#panel-overview .overview-card')][1].querySelector('button').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
      const selected = `document.querySelector('#panel-components [role=treeitem][aria-selected=true]')?.getAttribute('aria-label').split(',')[0].trim() ?? ''`;
      await expect.poll(() => panel.eval<string>(selected), { timeout: 10000 }).toBe('second-app');
      panel.close();
    });
  }
});
