import { test, expect, type BrowserContext } from '@playwright/test';
import { allowChanges, runTool } from '../helpers/agent-tool';
import { launchWithDevTools, openPanelReady, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Copy as JSON on plain-note's login object writes "[hidden]" for its password; the value on screen stays.
// A payload over 1 MB is cut by the page, so the page hides before the cut.

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const MESSAGE = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed')`;
const MESSAGE_ACTION = (text: string) => `[...document.querySelectorAll('#panel-messaging .messaging-message-detail .detail-actions button')].find((b) => (b.textContent.trim() || b.title) === ${js(text)})`;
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

    test(`Copy as JSON of a message over 1 MB hides an object under a matching key on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      // The hook holds payloads weakly, and the browser can free one before the test copies it
      await app.addInitScript(() => {
        const held: object[] = [];
        window.WeakRef = class<T extends object> extends WeakRef<T> {
          constructor(target: T) {
            super(target);
            held.push(target);
          }
        } as typeof WeakRef;
      });
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['getMessageLog']);
      await app.locator('a.nav-about').click();
      await expect(app.locator('p.about-page')).toBeVisible();
      await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'messages', true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog().recording as boolean), { timeout: 10000 }).toBe(true);
      await allowChanges(app);
      const payload = { token: { inner: 7 }, value: 1, label: 'x'.repeat(1_100_000) };
      expect((await runTool(app, 'aurelia_act', { action: 'publish', channel: 'counter:changed', payload })).ok).toBe(true);
      await expect.poll(() => panel.eval<boolean>(`!!${MESSAGE}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${MESSAGE}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${MESSAGE_ACTION('More actions')}`)).toBe(true);
      await panel.eval(`(navigator.clipboard.writeText = (text) => { window.__copied = text; return Promise.resolve(); }, true)`);
      await panel.eval(`(${MESSAGE_ACTION('More actions')}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${MESSAGE_ACTION('Copy as JSON')}`)).toBe(true);
      await panel.eval(`(${MESSAGE_ACTION('Copy as JSON')}.click(), true)`);
      await expect.poll(() => panel.eval<number>('window.__copied?.length ?? 0'), { timeout: 10000 }).toBe(1_000_000);
      const start = await panel.eval<string>('window.__copied.slice(0, 80)');
      expect(start).toContain('"token": "[hidden]",\n  "value": 1,');
      expect(start).not.toContain('inner');
      panel.close();
    });
  }
});
