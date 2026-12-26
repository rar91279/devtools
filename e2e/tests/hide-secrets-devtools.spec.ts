import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Copy as JSON on plain-note's login object writes "[hidden]" for its password; the value on screen stays.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ROW = (name: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name').textContent === ${js(name)})`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

test.describe('Hide secrets in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`Copy as JSON hides the password of a component value on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.plain-note')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'plain-note');
      await expect.poll(() => panel.eval<boolean>(`!!${ROW('login')}`)).toBe(true);
      await panel.eval(`(navigator.clipboard.writeText = (text) => { window.__copied = text; return Promise.resolve(); }, true)`);

      await panel.eval(`(${ROW('login')}.querySelector('button[aria-label="Copy login"]').click(), true)`);
      await expect.poll(() => panel.eval<string | null>('window.__copied ?? null')).not.toBeNull();
      expect(JSON.parse(await panel.eval<string>('window.__copied'))).toEqual({ user: 'ann', password: '[hidden]' });

      await panel.eval(`(${ROW('login')}.querySelector('.disclosure').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${ROW('password')}?.querySelector('.property-value').textContent.trim()`)).toContain('fixture-password');
      panel.close();
    });
  }
});
