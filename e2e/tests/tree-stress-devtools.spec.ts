import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// 50 quick structural changes (200 repeat rows and an if): the pushed tree must match a fresh read.

const TAB = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.componentsTab`;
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

  test('Toggle stress 50 times leaves the same count as Refresh, without console errors', async () => {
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

    await app.evaluate(() => {
      const button = document.querySelector('button.toggle-stress-btn') as HTMLButtonElement;
      for (let i = 0; i < 50; i++) button.click();
    });

    let last = -1;
    await expect.poll(async () => {
      const now = await panel.eval<number>(COUNT);
      const stable = now === last;
      last = now;
      return stable;
    }, { intervals: [300] }).toBe(true);
    const pushed = last;

    await panel.eval(`${TAB}.loadComponentTree().then(() => true)`);
    expect(await panel.eval<number>(COUNT)).toBe(pushed);
    expect(pushed).toBe(before);
    expect(pageErrors).toEqual([]);
    expect(panelErrors).toEqual([]);
    panel.close();
  });
});
