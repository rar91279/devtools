import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// 51 quick structural changes (200 repeat rows and an if): the odd count ends with the rows gone, so a dropped push shows.
// TREE_CHANGE_MEASURE=1 prints the hook's tree-change handler time (its 100 ms debounce timer) per 200-row toggle with Track updates and Events on.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const TAB = `${VM}.componentsTab`;
const COUNT = `${TAB}?.componentTreeCount ?? 0`;
const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192' },
  { name: 'Aurelia 1', url: 'http://localhost:4175' },
];

test.describe('Component tree under churn in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const fixture of FIXTURES) test(`${fixture.name}: Toggle stress 51 times leaves the same count as Refresh, without console errors`, async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    const pageErrors: string[] = [];
    // A missing favicon is a network error, not an app error
    app.on('console', (message) => message.type() === 'error' && !message.text().startsWith('Failed to load resource') && pageErrors.push(message.text()));
    app.on('pageerror', (error) => pageErrors.push(error.message));
    await app.goto(`${fixture.url}/?stress`);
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

  test('measure: tree-change handler time for a 200-row toggle with Track updates and Events on', async () => {
    test.skip(!process.env.TREE_CHANGE_MEASURE, 'measurement only');
    test.setTimeout(300000);
    const app = context.pages()[0] ?? (await context.newPage());
    const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
    for (let round = 0; round < 2; round++) for (const fixture of FIXTURES) {
      await app.goto(`${fixture.url}/?stress`);
      await expect(app.locator('last-item')).toBeAttached();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<number>(COUNT), { timeout: 15000 }).toBeGreaterThan(200);
      await app.evaluate(() => {
        const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        hook.enableUpdateHighlight(true);
        hook.configureTimeline({ recording: true, layers: ['events'] });
        const w = window as any;
        w.__treeChangeTimes = [];
        const original = window.setTimeout.bind(window);
        w.setTimeout = (fn: () => void, ms?: number, ...rest: unknown[]) => ms !== 100 ? original(fn, ms, ...rest) : original(() => {
          const start = performance.now();
          try {
            fn();
          } finally {
            w.__treeChangeTimes.push(performance.now() - start);
          }
        }, ms);
      });
      const added: number[] = [];
      const removed: number[] = [];
      for (let i = 0; i < 14; i++) {
        await app.evaluate(() => ((window as any).__treeChangeTimes = []));
        await app.evaluate(() => (document.querySelector('button.toggle-stress-btn') as HTMLButtonElement).click());
        // the measured window: every tree change of this toggle lands in it
        await app.waitForTimeout(500);
        const times = await app.evaluate(() => (window as any).__treeChangeTimes as number[]);
        (i % 2 ? added : removed).push(Math.max(0, ...times));
      }
      console.log(`${fixture.name} tree change median of 7: adding 200 rows ${median(added).toFixed(1)} ms ${JSON.stringify(added.map((t) => +t.toFixed(1)))}, removing ${median(removed).toFixed(1)} ms ${JSON.stringify(removed.map((t) => +t.toFixed(1)))}`);
      await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.enableUpdateHighlight(false));
      panel.close();
    }
  });

  test('Components added while the Timeline is shown are read once Components is shown again', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('.add-user-btn')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(COUNT), { timeout: 15000 }).toBeGreaterThan(0);
    await expect.poll(() => panel.eval<boolean>(`!${TAB}.treeTimer && !${TAB}.busy`), { timeout: 15000 }).toBe(true);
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
    // a check that a hidden Components tab reads no tree: give a late read time to happen
    await app.waitForTimeout(1000);
    expect(await panel.eval<number>('window.__treeReads')).toBe(0);
    expect(await panel.eval<number>(COUNT)).toBe(before);

    await panel.eval(`(${VM}.activeTab = 'components', true)`);
    await expect.poll(() => panel.eval<number>(COUNT), { timeout: 15000 }).toBe(before + 20);
    expect(await panel.eval<number>('window.__treeReads')).toBe(1);
    panel.close();
  });
});
