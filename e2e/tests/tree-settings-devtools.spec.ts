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
    { version: 2, url: 'http://localhost:4173/', framework: 'au-viewport' },
    { version: 1, url: 'http://localhost:4175/', framework: 'router-view' },
  ]) {
    test(`hides template controllers and framework elements on Aurelia ${version}, and notes a hidden selection`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<[string, number][]>(ROWS), { timeout: 15000 }).toContainEqual([framework, expect.any(Number)]);
      const before = await panel.eval<[string, number][]>(ROWS);

      if (version === 2) {
        await panel.eval(`([...document.querySelectorAll('#component-tree [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'repeat').querySelector('.node-name').click(), true)`);
        await toggle(panel, 'Hide template controllers');
        await expect.poll(async () => (await panel.eval<[string, number][]>(ROWS)).some(([n]) => n === 'repeat' || n === 'if')).toBe(false);
        const after = await panel.eval<[string, number][]>(ROWS);
        expect(levelOf(after, 'user-card')).toBe(levelOf(before, 'user-card')! - 1);
        expect(await panel.eval<string>(`document.querySelector('.tree-hidden-note')?.textContent.trim()`)).toBe('The selected component is hidden by a tree setting.');
        await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`)).toBe('repeat');
      }

      await toggle(panel, 'Hide framework elements');
      await expect.poll(async () => (await panel.eval<[string, number][]>(ROWS)).some(([n]) => n === framework)).toBe(false);
      expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.tree.hide')`)).toContain('"framework":true');
      panel.close();
    });
  }
});
