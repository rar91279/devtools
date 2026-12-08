import { test, expect } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Opt-in (LOG_COST=1): panel cost of a full Store log (5000 actions) and Messages log (500 messages), printed as JSON.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const STORE = `document.querySelector('store-tab').$au['au:resource:custom-element'].viewModel`;
const MESSAGING = `${VM}.messagingTab`;
const RUNS = 7;

const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];
// time from a change in the panel to the frame after Aurelia has rendered it
const timed = (change: string) => `new Promise((done) => {
  const start = performance.now();
  ${change};
  // two rounds: work Aurelia queues as a task after the first frame is counted too
  setTimeout(() => requestAnimationFrame(() => setTimeout(() => requestAnimationFrame(() => done(performance.now() - start)))));
})`;

// script time the panel spends on a change, from a CPU profile: idle and (program), which holds the DevTools frontend's own work, are not counted
async function busy(panel: Cdp, change: string): Promise<number> {
  await panel.send('Profiler.start');
  await panel.eval(timed(change));
  const { profile } = (await panel.send('Profiler.stop')).result;
  const idle = new Set(profile.nodes.filter((n: any) => ['(idle)', '(program)'].includes(n.callFrame.functionName)).map((n: any) => n.id));
  let us = 0;
  profile.samples.forEach((id: number, i: number) => (us += idle.has(id) ? 0 : profile.timeDeltas[i]));
  return Math.round(us / 100) / 10;
}

async function cost(panel: Cdp, tab: string, filter: string, append: string) {
  await panel.send('Profiler.enable');
  await panel.send('Profiler.setSamplingInterval', { interval: 100 });
  const switches: number[] = [];
  const keys: number[] = [];
  const appends: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    await panel.eval(`(${VM}.activeTab = 'components', true)`);
    await panel.eval(`new Promise((r) => setTimeout(r, 50))`);
    switches.push(await busy(panel, `${VM}.activeTab = '${tab}'`));
    keys.push(await busy(panel, `${filter} = 'e'`));
    await panel.eval<number>(timed(`${filter} = ''`));
    appends.push(await busy(panel, append));
  }
  await panel.send('HeapProfiler.collectGarbage');
  const heap = (await panel.send('Runtime.getHeapUsage'))?.result?.usedSize ?? null;
  const nodes = await panel.eval<number>(`document.getElementsByTagName('*').length`);
  return { tabSwitchMs: median(switches), filterKeyMs: median(keys), appendMs: median(appends), nodes, heapMB: heap && Math.round(heap / 1e5) / 10 };
}

test('panel cost of full Store and Messages logs', async ({ baseURL }) => {
  test.skip(!process.env.LOG_COST, 'opt-in: LOG_COST=1');
  test.setTimeout(300_000);
  const { context, port } = await launchWithDevTools();
  try {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('.store-count')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${MESSAGING}`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(${VM}.applySetting('bufferSize', 5000), ${VM}.activeTab = 'store', true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('store-tab') && ${STORE}.isReady`), { timeout: 15000 }).toBe(true);
    await app.evaluate(async () => {
      const button = document.querySelector('.store-increment-btn') as HTMLElement;
      for (let i = 0; i < 5000; i++) {
        button.click();
        if (i % 100 === 99) await new Promise((r) => setTimeout(r, 0));
      }
    });
    await expect.poll(() => panel.eval<number>(`${STORE}.refresh(false).then(() => ${STORE}.records.length)`), { timeout: 60000 }).toBe(5000);
    const store = await cost(panel, 'store', `${STORE}.filterText`, `${STORE}.onActions([{ payload: { ...${STORE}.records.at(-1), index: ${STORE}.records.at(-1).index + 1 } }], 0)`);

    await panel.eval(`(${VM}.activeTab = 'messaging', ${MESSAGING}.subTab = 'messages', true)`);
    await app.evaluate(async () => {
      const ea = (window as any).__fixtureEa;
      for (let i = 0; i < 500; i++) ea.publish('cost:message', { i });
    });
    await expect.poll(() => panel.eval<number>(`${MESSAGING}.messages.length`), { timeout: 30000 }).toBe(500);
    const append = `${MESSAGING}.messages = [{ ...${MESSAGING}.messages[0], seq: ${MESSAGING}.messages[0].seq + 1 }, ...${MESSAGING}.messages.slice(0, 499)]`;
    const messaging = await cost(panel, 'messaging', `${MESSAGING}.messageFilterText`, append);
    console.log(JSON.stringify({ store, messaging }));
    panel.close();
  } finally {
    await context.close();
  }
});
