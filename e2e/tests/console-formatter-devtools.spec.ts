import { test, expect, type BrowserContext } from '@playwright/test';
import { frontend, launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// The page side of the formatter entry, then its output as the Console renders it with custom formatters on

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

// Chrome's "Enable custom formatters" (Settings > Preferences > Console), as DevTools stores it in the profile
const CUSTOM_FORMATTERS_ON = { devtools: { preferences: { 'custom-formatters': 'true' } } };

// Visible text of the last Console message, through the shadow roots DevTools renders custom formatters into
const LAST_MESSAGE = `(() => {
  const all = [];
  const walk = (root) => { for (const el of root.querySelectorAll('*')) { all.push(el); if (el.shadowRoot) walk(el.shadowRoot); } };
  walk(document);
  const message = all.filter((e) => e.classList.contains('console-message-wrapper')).at(-1);
  if (!message) return null;
  const text = (n) => n.nodeType === 3 ? n.nodeValue : n.localName === 'style' ? '' : [...(n.shadowRoot?.childNodes ?? []), ...n.childNodes].map(text).join('');
  const inside = all.filter((e) => message.contains(e) || message.contains(e.getRootNode().host));
  const header = inside.find((e) => e.classList.contains('custom-expandable-section-header'));
  const body = header?.nextElementSibling;
  return {
    header: header ? text(header) : null,
    rows: body ? [...body.children].map((row) => text(row).trim()) : [],
    sections: inside.filter((e) => e.classList.contains('custom-expandable-section')).length,
    plain: inside.filter((e) => e.classList.contains('console-view-object-properties-section')).map(text),
  };
})()`;

type Message = { header: string | null; rows: string[]; sections: number; plain: string[] } | null;

test.describe('Console formatter rendered in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools({ preferences: CUSTOM_FORMATTERS_ON }));
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const fixture of FIXTURES) {
    test(`${fixture.name}: a logged user-card shows the Aurelia header in the Console and expands to its bindables`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(fixture.url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string>(ROW_ID('user-card')), { timeout: 10000 }).toBeTruthy();
      const id = await panel.eval<string>(ROW_ID('user-card'));
      await panel.eval(`(document.getElementById('tree-${id}').querySelector('.node-name').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).$au0?.constructor?.name)).toBe('UserCard');
      await app.evaluate(() => console.log((window as any).$au0, { plain: 1 }));

      const devtools = await frontend(port);
      const chrome = await app.evaluate(() => navigator.userAgent.match(/Chrome\/[\d.]+/)?.[0]);
      for (const type of ['rawKeyDown', 'keyUp']) await devtools.send('Input.dispatchKeyEvent', { type, code: 'Escape', key: 'Escape', windowsVirtualKeyCode: 27 });
      await expect.poll(async () => (await devtools.eval<Message>(LAST_MESSAGE))?.header, { message: `Aurelia header in the Console (${chrome})`, timeout: 10000 }).toBe('UserCard <user-card>');

      await devtools.eval(LAST_MESSAGE.replace('return {', 'header.click(); return {'));
      await expect.poll(async () => (await devtools.eval<Message>(LAST_MESSAGE))?.rows.length ?? 0, { message: `expanded body (${chrome})` }).toBeGreaterThan(1);
      const message = (await devtools.eval<Message>(LAST_MESSAGE))!;
      expect(message.rows[0]).toMatch(/^name: /);
      expect(message.rows.at(-1)).toMatch(/^\$controller: /);
      expect(message.sections).toBe(1);
      expect(message.plain.join(' ')).toContain('{plain: 1}');
      devtools.close();
    });
  }
});
