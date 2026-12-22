import { test, expect, type BrowserContext } from '@playwright/test';
import { chooseRowAction, connect, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';
import { waitForRow } from '../helpers/row-wait';

// Log changes on toggled-panel's selectedUser.name: the page console and a recorded Timeline Change row carry the path,
// and picking another user stops the watch with a message instead of following the new object

const js = JSON.stringify;
const C = '#panel-components';
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const row = (name: string) => `[...document.querySelectorAll(${js(`${C} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const CHANGE_ROWS = `[...document.querySelectorAll('#panel-timeline [role=option]')].filter((r) => r.querySelector('.timeline-tag').textContent.trim() === 'Change').map((r) => r.querySelector('.timeline-title').textContent.trim())`;
const LIVE = `document.querySelector('[role=status][aria-live]').textContent.trim()`;
const LABEL = 'toggled-panel.selectedUser.name:';

async function consoleLines(port: string, url: string) {
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.type === 'page' && t.url.startsWith(url)))).toBeTruthy();
  const page: Cdp = await connect(target!.webSocketDebuggerUrl);
  await page.send('Runtime.enable');
  const lines: string[] = [];
  page.on('Runtime.consoleAPICalled', (event) => {
    const args = event.args.map((a: any) => ('value' in a ? a.value : a.description));
    if (event.type === 'log' && args.some((a: unknown) => String(a).includes(LABEL))) lines.push(args.map(String).join(' '));
  });
  return lines;
}

test.describe('Nested watches in real DevTools', () => {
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
    test(`Log changes on selectedUser.name logs the path and stops when the user is replaced on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('toggled-panel')).toBeVisible();
      await app.locator('toggled-panel .pick-user').click();
      await expect(app.locator('toggled-panel .selected-user')).toHaveText('User 1');
      const lines = await consoleLines(port, url);

      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForRow(panel, 'toggled-panel');
      await panel.eval(`([...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'toggled-panel').querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${row('selectedUser')}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${row('selectedUser')}.querySelector('button.disclosure').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${row('name')}`)).toBe(true);
      await panel.eval(chooseRowAction(row('name'), 'Log changes to console'));
      await expect.poll(() => panel.eval<string>(`${row('name')}.querySelector('.watch-badge')?.textContent.trim()`)).toBe('logs changes');

      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
      await app.locator('toggled-panel .rename-user').click();
      await expect.poll(() => lines.length).toBe(1);
      expect(lines[0]).toContain(LABEL);
      expect(lines[0]).toContain('User 1 → User 1!');
      await expect.poll(() => panel.eval<string[]>(CHANGE_ROWS), { timeout: 10000 }).toEqual(['toggled-panel.selectedUser.name: "User 1" → "User 1!"']);
      await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), ${VM}.activeTab = 'components', true)`);

      await app.locator('toggled-panel .pick-user').click();
      await expect.poll(() => panel.eval<string>(LIVE)).toBe('Stopped the watch on selectedUser.name: selectedUser was replaced.');
      await app.locator('toggled-panel .rename-user').click();
      await expect(app.locator('toggled-panel .selected-user')).toHaveText('User 2!');
      // a check that the stopped watch logs nothing: give a late log time to show
      await app.waitForTimeout(300);
      expect(lines).toHaveLength(1);
      panel.close();
    });
  }
});
