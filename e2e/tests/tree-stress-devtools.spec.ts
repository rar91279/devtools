import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// 51 quick structural changes (200 repeat rows and an if): the odd count ends with the rows gone, so a dropped push shows.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const TAB = `${VM}.componentsTab`;
const COUNT = `${TAB}?.componentTreeCount ?? 0`;

test.describe('Component tree under churn in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Toggle stress 51 times leaves the same count as Refresh, without console errors', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    const pageErrors: string[] = [];
    // A missing favicon is a network error, not an app error
    app.on('console', (message) => message.type() === 'error' && !message.text().startsWith('Failed to load resource') && pageErrors.push(message.text()));
    app.on('pageerror', (error) => pageErrors.push(error.message));
    await app.goto('http://localhost:4173/?stress');
    await expect(app.locator('last-item')).toBeAttached();

    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const panelErrors: string[] = [];
    panel.on('Runtime.exceptionThrown', ({ exceptionDetails }) => panelErrors.push(exceptionDetails.text));
    panel.on('Runtime.consoleAPICalled', ({ type, args }) => type === 'error' && panelErrors.push(JSON.stringify(args)));
    await panel.send('Runtime.enable');
    await expect.poll(() => panel.eval<number>(COUNT), { timeout: 15000 }).toBeGreaterThan(200);
    const before = await panel.eval<number>(COUNT);

    const toggle = (times: number) => app.evaluate((n) => {
      const button = document.querySelector('button.toggle-stress-btn') as HTMLButtonElement;
      for (let i = 0; i < n; i++) button.click();
    }, times);
    const settledCount = async () => {
      let last = -1;
      await expect.poll(async () => {
        const now = await panel.eval<number>(COUNT);
        const stable = now === last;
        last = now;
        return stable;
      }, { intervals: [300] }).toBe(true);
      return last;
    };

    await toggle(51);
    await expect.poll(() => panel.eval<number>(COUNT), { timeout: 15000 }).toBeLessThan(before - 200);
    const pushed = await settledCount();
    await panel.eval(`${TAB}.loadComponentTree().then(() => true)`);
    expect(await panel.eval<number>(COUNT)).toBe(pushed);

    await toggle(1);
    await expect.poll(() => panel.eval<number>(COUNT), { timeout: 15000 }).toBe(before);
    expect(pageErrors).toEqual([]);
    expect(panelErrors).toEqual([]);
    panel.close();
  });

  test('Components added while the Timeline is shown are read once Components is shown again', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4173/');
    await expect(app.locator('.add-user-btn')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(COUNT), { timeout: 15000 }).toBeGreaterThan(0);
    const before = await panel.eval<number>(COUNT);
    await panel.eval(`(() => {
      window.__treeReads = 0;
      const host = chrome.devtools.inspectedWindow;
      const evaluate = host.eval.bind(host);
      host.eval = (expression, ...rest) => (String(expression).includes('getComponentTreeV2') && window.__treeReads++, evaluate(expression, ...rest));
      ${VM}.activeTab = 'timeline';
      return true;
    })()`);

    await app.evaluate(() => {
      const button = document.querySelector('.add-user-btn') as HTMLButtonElement;
      for (let i = 0; i < 20; i++) button.click();
    });
    await app.waitForTimeout(1000);
    expect(await panel.eval<number>('window.__treeReads')).toBe(0);
    expect(await panel.eval<number>(COUNT)).toBe(before);

    await panel.eval(`(${VM}.activeTab = 'components', true)`);
    await expect.poll(() => panel.eval<number>(COUNT), { timeout: 15000 }).toBe(before + 20);
    expect(await panel.eval<number>('window.__treeReads')).toBe(1);
    panel.close();
  });
});
