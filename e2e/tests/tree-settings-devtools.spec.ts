import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Settings > Components tree hides rows in the real DevTools panel; children move up a level.

const js = JSON.stringify;
const ROWS = `[...document.querySelectorAll('#component-tree [role=treeitem]')].map((r) => [r.querySelector('.node-name').textContent.trim(), Number(r.getAttribute('aria-level'))])`;
const levelOf = (rows: [string, number][], name: string) => rows.find(([n]) => n === name)?.[1];

async function toggle(panel: Cdp, label: string) {
  await panel.eval(`(document.querySelector('#settings-page') || document.querySelector('button[aria-label="Settings"]').click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#settings-page')`)).toBe(true);
  await panel.eval(`([...document.querySelectorAll('#settings-page label')].find((l) => l.textContent.trim().startsWith(${js(label)})).querySelector('input').click(), true)`);
  await panel.eval(`(document.querySelector('#settings-page .settings-back').click(), true)`);
}

test.describe('Components tree settings in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url, framework } of [
    { version: 2, url: 'http://localhost:4192/', framework: 'au-viewport' },
    { version: 1, url: 'http://localhost:4175/', framework: 'router-view' },
  ]) {
    test(`hides template controllers and framework elements on Aurelia ${version}, and notes a hidden selection`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<[string, number][]>(ROWS), { timeout: 15000 }).toContainEqual([framework, expect.any(Number)]);
      const before = await panel.eval<[string, number][]>(ROWS);

      await panel.eval(`([...document.querySelectorAll('#component-tree [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'repeat').querySelector('.node-name').click(), true)`);
      await toggle(panel, 'Hide template controllers');
      await expect.poll(async () => (await panel.eval<[string, number][]>(ROWS)).some(([n]) => n === 'repeat' || n === 'if')).toBe(false);
      // a row can get its name before its level
      await expect.poll(async () => levelOf(await panel.eval<[string, number][]>(ROWS), 'user-card')).toBe(levelOf(before, 'user-card')! - 1);
      expect(await panel.eval<string>(`document.querySelector('.tree-hidden-note')?.textContent.trim()`)).toBe('The selected component is hidden by a tree setting. Show it');
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`)).toBe('repeat');
      await panel.eval(`(document.querySelector('.tree-hidden-note button[aria-label="Show it: the selected component in the tree"]').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.activeElement?.querySelector('.node-name')?.textContent.trim()`)).toBe('repeat');
      expect(await panel.eval<boolean>(`!!document.querySelector('.tree-hidden-note')`)).toBe(false);
      expect(JSON.parse(await panel.eval<string>(`localStorage.getItem('au-devtools.tree.hide')`))).toMatchObject({ templateControllers: false });

      await toggle(panel, 'Hide framework elements');
      await expect.poll(async () => (await panel.eval<[string, number][]>(ROWS)).some(([n]) => n === framework)).toBe(false);
      expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.tree.hide')`)).toContain('"framework":true');
      panel.close();
    });

    test(`shows the condition of an if behind its name on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('toggled-panel')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<[string, number][]>(ROWS), { timeout: 15000 }).toContainEqual(['toggled-panel', expect.any(Number)]);
      const row = await panel.eval<{ name: string; condition: string | null; title: string; label: string }>(`(() => {
        const rows = [...document.querySelectorAll('#component-tree [role=treeitem]')];
        const row = rows[rows.findIndex((r) => r.querySelector('.node-name').textContent.trim() === 'toggled-panel') - 1];
        return { name: row.querySelector('.node-name').textContent.trim(), condition: row.querySelector('.node-condition')?.textContent ?? null, title: row.title, label: row.getAttribute('aria-label') };
      })()`);
      expect(row).toEqual({ name: 'if', condition: 'showPanel', title: 'if, showPanel', label: 'if, showPanel' });
      panel.close();
    });

    test(`shows, finds and hides the item text of a repeated component on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const cards = `[...document.querySelectorAll('#component-tree [role=treeitem]:not([hidden])')].filter((r) => r.querySelector('.node-name').textContent.trim() === 'user-card').map((r) => [r.querySelector('.node-item')?.textContent ?? null, r.title, r.getAttribute('aria-label')])`;
      const john = ['John Doe', 'user-card, John Doe', 'user-card, John Doe'];
      await expect.poll(() => panel.eval<string[][]>(cards), { timeout: 15000 }).toEqual([john, ['Jane Smith', 'user-card, Jane Smith', 'user-card, Jane Smith']]);

      const search = (text: string) => panel.eval(`(() => { const s = document.querySelector('#panel-components .tree-search input'); s.value = ${js(text)}; s.dispatchEvent(new Event('input')); return true; })()`);
      await search('john');
      await expect.poll(() => panel.eval<string[][]>(cards)).toEqual([john]);
      await search('');

      // a shortcut reaches the panel only while something in it has the focus
      await expect.poll(() => panel.eval<boolean>(`(() => { const tab = document.querySelector('#tab-components'); tab.focus(); return document.activeElement === tab; })()`)).toBe(true);
      for (const type of ['rawKeyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, modifiers: 2, code: 'KeyK', key: 'k', windowsVirtualKeyCode: 75 });
      await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('role') ?? ''`)).toBe('combobox');
      await panel.send('Input.insertText', { text: 'john' });
      await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('command-palette [role=option]')].map((o) => o.querySelector('.palette-label').textContent.trim() + ': ' + o.querySelector('.palette-detail')?.textContent.trim())`)).toEqual(['user-card: John Doe · in repeat · 1 of 2']);
      for (const type of ['rawKeyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, code: 'Escape', key: 'Escape', windowsVirtualKeyCode: 27 });

      await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#hide-keys')`)).toBe(true);
      await panel.eval(`(() => { const f = document.querySelector('#hide-keys'); f.value = '^name$'; f.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
      await panel.eval(`(document.querySelector('#settings-page .settings-back').click(), true)`);
      await expect.poll(() => panel.eval<string[][]>(cards), { timeout: 10000 }).toEqual([[null, '', 'user-card'], [null, '', 'user-card']]);
      panel.close();
    });

    test(`leaves out an item text that every user card has on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const cards = `[...document.querySelectorAll('#component-tree [role=treeitem]:not([hidden])')].filter((r) => r.querySelector('.node-name').textContent.trim() === 'user-card').map((r) => r.querySelector('.node-item')?.textContent ?? null)`;
      await expect.poll(() => panel.eval<(string | null)[]>(cards), { timeout: 15000 }).toEqual(['John Doe', 'Jane Smith']);

      const show = (names: string[]) => app.evaluate((list) => {
        const root = (document.querySelector('app') as any)?.$au?.['au:resource:custom-element'] ?? (document.body as any).aurelia.root;
        root.viewModel.users = list.map((name) => ({ name, email: 'a@example.com', role: 'user' }));
      }, names);
      await show(['Open', 'Open', 'Open']);
      await expect.poll(() => panel.eval<(string | null)[]>(cards), { timeout: 10000 }).toEqual([null, null, null]);
      await show(['Open', 'Open', 'Paid', 'Open']);
      await expect.poll(() => panel.eval<(string | null)[]>(cards), { timeout: 10000 }).toEqual(['Open', 'Open', 'Paid', 'Open']);
      await show(['Open']);
      await expect.poll(() => panel.eval<(string | null)[]>(cards), { timeout: 10000 }).toEqual(['Open']);
      panel.close();
    });

    test(`Components only, Expand all and Collapse all work in place on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<[string, number][]>(ROWS), { timeout: 15000 }).toContainEqual([framework, expect.any(Number)]);
      const hiddenNames = ['if', 'repeat', framework];
      const check = `document.querySelector('components-tab .components-only')`;
      await panel.eval(`(${check}.click(), true)`);
      await expect.poll(async () => (await panel.eval<[string, number][]>(ROWS)).filter(([n]) => hiddenNames.includes(n))).toEqual([]);
      expect(JSON.parse(await panel.eval<string>(`localStorage.getItem('au-devtools.tree.hide')`))).toMatchObject({ templateControllers: true, attributes: true, framework: true });
      expect(await panel.eval<string>(`${check}.getAttribute('aria-pressed')`)).toBe('true');

      const button = (text: string) => `[...document.querySelectorAll('components-tab .tree-pane button')].find((b) => b.getAttribute('aria-label') === ${js(text)})`;
      const expanded = `[...document.querySelectorAll('#component-tree [role=treeitem][aria-expanded]')].map((r) => [Number(r.getAttribute('aria-level')), r.getAttribute('aria-expanded')])`;
      expect(await panel.eval<number>(`document.querySelectorAll('components-tab .tree-expand').length`)).toBe(1);
      await panel.eval(`(${button('Collapse all')}.click(), true)`);
      await expect.poll(() => panel.eval<[number, string][]>(expanded)).toEqual(expect.arrayContaining([[1, 'true']]));
      await expect.poll(async () => (await panel.eval<[number, string][]>(expanded)).filter(([level, state]) => level > 1 && state === 'true')).toEqual([]);
      await expect.poll(() => panel.eval<boolean>(`!!${button('Expand all')}`)).toBe(true);
      await panel.eval(`(${button('Expand all')}.click(), true)`);
      await expect.poll(async () => (await panel.eval<[number, string][]>(expanded)).every(([, state]) => state === 'true')).toBe(true);
      await expect.poll(() => panel.eval<[string, number][]>(ROWS)).toContainEqual(['user-card', expect.any(Number)]);

      const typeSearch = (text: string) => panel.eval(`(() => { const s = document.querySelector('#panel-components .tree-search input'); s.value = ${js(text)}; s.dispatchEvent(new Event('input')); return true; })()`);
      const toggles = `document.querySelectorAll('components-tab .tree-expand').length`;
      await typeSearch('sort:updates');
      await expect.poll(() => panel.eval<number>(toggles)).toBe(0);
      await typeSearch('');
      await expect.poll(() => panel.eval<number>(toggles)).toBe(1);
      panel.close();
    });
  }
});
