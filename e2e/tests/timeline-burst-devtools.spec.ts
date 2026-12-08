import { test, expect } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// A tight click loop overflows the hook's stream queue; the Timeline pulls what the stream dropped and ends with every row the hook kept

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;

test('after a 4000-row burst the Timeline has every row the hook kept', async ({ baseURL }) => {
  test.setTimeout(120_000);
  const { context, port } = await launchWithDevTools();
  try {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(() => {
      const vm = ${VM};
      const onHookEvents = vm.onHookEvents.bind(vm);
      window.__streamDropped = 0;
      vm.onHookEvents = (events, dropped = 0) => ((window.__streamDropped += dropped), onHookEvents(events, dropped));
      vm.activeTab = 'timeline';
      vm.timelineTab.onBufferSizeChanged(5000);
      document.querySelector('#panel-timeline .record-btn').click();
      return true;
    })()`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);

    await app.evaluate(() => {
      const button = document.querySelector('counter .increment') as HTMLElement;
      for (let i = 0; i < 2000; i++) button.click();
    });
    const hookRows = await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline(0).rows.length);
    expect(hookRows).toBeGreaterThanOrEqual(4000);
    const count = () => panel.eval<number>(`${VM}.timelineTab.items.length`);
    let last = -1;
    await expect.poll(async () => last === (last = await count()), { timeout: 20000, intervals: [1000] }).toBe(true);
    console.log(`timeline burst: hook ${hookRows} rows, panel ${last}, stream dropped ${await panel.eval<number>('window.__streamDropped')}`);
    expect(last).toBe(hookRows);
    panel.close();
  } finally {
    await context.close();
  }
});
