import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// Rendered Console output cannot be read headless, so this checks the page side of the formatter entry

const ROW_ID = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${JSON.stringify(name)})?.id.slice(5)`;

const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4173/' },
  { name: 'Aurelia 1', url: 'http://localhost:4175/' },
];

test.describe('Console formatter in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const fixture of FIXTURES) {
    test(`${fixture.name}: a selected user-card gets the Aurelia header and body, page formatters stay first`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.addInitScript(() => {
        (window as any).devtoolsFormatters = [{ header: () => null, hasBody: () => false, page: true }];
      });
      await app.goto(fixture.url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string>(ROW_ID('user-card')), { timeout: 10000 }).toBeTruthy();
      const id = await panel.eval<string>(ROW_ID('user-card'));
      await panel.eval(`(document.getElementById('tree-${id}').querySelector('.node-name').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).$au0?.constructor?.name)).toBe('UserCard');

      const result = await app.evaluate(() => {
        const w = window as any;
        const formatters = w.devtoolsFormatters as any[];
        const entry = formatters.find((f) => f.__auDevtoolsFormatter);
        const body = entry.body(w.$au0).slice(2) as any[];
        const name = body.find((row) => row[2] === 'name: ');
        return {
          count: formatters.length,
          pageFirst: formatters[0].page === true,
          header: JSON.stringify(entry.header(w.$au0)),
          keys: body.map((row) => String(row[2]).replace(/: $/, '')),
          nameMatches: name?.[3][1].object === w.$au0.name,
          plain: entry.header({ name: 'x' }),
        };
      });

      expect(result.count).toBe(2);
      expect(result.pageFirst).toBe(true);
      expect(result.header).toContain('UserCard ');
      expect(result.header).toContain('<user-card>');
      expect(result.keys[0]).toBe('name');
      expect(result.keys.at(-1)).toBe('$controller');
      expect(result.nameMatches).toBe(true);
      expect(result.plain).toBeNull();
    });
  }
});
