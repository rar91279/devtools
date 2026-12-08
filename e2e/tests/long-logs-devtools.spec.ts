import { test, expect } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Long Store and Messages logs in real DevTools: only the rows in view are on the page, and the keyboard, the filter
// and Show in Timeline still reach every row.

const V1 = 'http://localhost:4175/';
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const STORE = `document.querySelector('store-tab').$au['au:resource:custom-element'].viewModel`;
const STORE_ROWS = `document.querySelectorAll('#panel-store [role=option]')`;
const MESSAGE_ROWS = `document.querySelectorAll('#panel-messaging .messaging-log [role=option]')`;
const ACTIVE = `[document.activeElement.getAttribute('aria-posinset'), document.activeElement.getAttribute('aria-setsize')]`;

const press = async (panel: Cdp, key: string, keyCode: number) => {
  await panel.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: key, key, windowsVirtualKeyCode: keyCode });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', code: key, key, windowsVirtualKeyCode: keyCode });
};

async function openPanel(port: string) {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.messagingTab`), { timeout: 15000 }).toBe(true);
  return panel;
}

async function expectWindowed(panel: Cdp, rows: string, total: number) {
  await expect.poll(() => panel.eval<string | null>(`${rows}[0]?.getAttribute('aria-setsize')`), { timeout: 15000 }).toBe(String(total));
  expect(await panel.eval<number>(`${rows}.length`)).toBeLessThan(100);
  expect(await panel.eval<string>(`${rows}[0].getAttribute('aria-posinset')`)).toBe('1');
}

async function endAndHome(panel: Cdp, rows: string, total: number) {
  await panel.eval(`(${rows}[0].click(), ${rows}[0].focus(), true)`);
  await press(panel, 'End', 35);
  await expect.poll(() => panel.eval<string[]>(ACTIVE)).toEqual([String(total), String(total)]);
  await expect.poll(() => panel.eval<string | null>(`document.activeElement.getAttribute('aria-selected')`)).toBe('true');
  await press(panel, 'Home', 36);
  await expect.poll(() => panel.eval<string[]>(ACTIVE)).toEqual(['1', String(total)]);
}

async function fillStore(panel: Cdp, app: import('@playwright/test').Page, button: string, total: number) {
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('store-tab') && ${STORE}.isReady`), { timeout: 15000 }).toBe(true);
  await app.evaluate(async ({ selector, n }) => {
    const el = document.querySelector(selector) as HTMLElement;
    for (let i = 0; i < n; i++) {
      el.click();
      if (i % 100 === 99) await new Promise((r) => setTimeout(r, 0));
    }
  }, { selector: button, n: total - 1 });
  const count = () => panel.eval<number>(`${STORE}.refresh(false).then(() => ${STORE}.records.length)`);
  await expect.poll(count, { timeout: 60000 }).toBeGreaterThanOrEqual(total);
  let last = -1;
  await expect.poll(async () => last === (last = await count()), { timeout: 15000, intervals: [1000] }).toBe(true);
  return last;
}

async function publish(app: import('@playwright/test').Page, n: number) {
  await app.evaluate((count) => {
    const ea = (window as any).__fixtureEa;
    for (let i = 0; i < count; i++) ea.publish('long:message', { i });
  }, n);
}

test('a 5000-action Store log and a 500-message log render a window of rows and every row stays reachable', async ({ baseURL }) => {
  test.setTimeout(180_000);
  const { context, port } = await launchWithDevTools();
  try {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('.store-count')).toBeVisible();
    const panel = await openPanel(port);
    await panel.eval(`(${VM}.applySetting('bufferSize', 5000), ${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    expect(await fillStore(panel, app, '.store-increment-btn', 5000)).toBe(5000);
    await expectWindowed(panel, STORE_ROWS, 5000);
    await endAndHome(panel, STORE_ROWS, 5000);

    await panel.eval(`(${STORE}.filterText = 'zzz', true)`);
    await expect.poll(() => panel.eval<string[]>(`[...${STORE_ROWS}].map((r) => r.getAttribute('aria-setsize'))`)).toEqual(['1']);
    await panel.eval(`(${STORE}.filterText = '', true)`);
    await expectWindowed(panel, STORE_ROWS, 5000);

    // a row a thousand rows down: its moment is still in the Timeline's buffer
    await panel.eval(`(document.querySelector('#panel-store .store-pane').scrollTop = 1000 * ${STORE}.rowHeight, true)`);
    const far = `[...${STORE_ROWS}].find((r) => r.getAttribute('aria-posinset') === '1001')`;
    await expect.poll(() => panel.eval<boolean>(`!!${far}`)).toBe(true);
    await panel.eval(`(${far}.click(), true)`);
    const show = `document.querySelector('#panel-store button[aria-label="Show increment in Timeline"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${show}`)).toBe(true);
    const actionTime = await panel.eval<number>(`${STORE}.selected.t`);
    expect(await panel.eval<number>(`${STORE}.records.at(-1).index - ${STORE}.selected.index`)).toBe(1000);
    await panel.eval(`(${show}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('timeline');
    await expect.poll(() => panel.eval<boolean>(`!!${VM}.timelineTab.selected`)).toBe(true);
    expect(Math.abs((await panel.eval<number>(`${VM}.timelineTab.selected.row.t`)) - actionTime)).toBeLessThanOrEqual(1000);

    await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'messages', true)`);
    await publish(app, 500);
    await expectWindowed(panel, MESSAGE_ROWS, 500);
    await endAndHome(panel, MESSAGE_ROWS, 500);
    await panel.eval(`(${VM}.messagingTab.messageFilterText = 'zzz', true)`);
    await expect.poll(() => panel.eval<number>(`${MESSAGE_ROWS}.length`)).toBe(0);
    await expect(panel.eval<string>(`document.querySelector('#panel-messaging').textContent`)).resolves.toContain('No messages match "zzz".');
    await panel.eval(`(${VM}.messagingTab.messageFilterText = '', true)`);
    await expectWindowed(panel, MESSAGE_ROWS, 500);
    panel.close();
  } finally {
    await context.close();
  }
});

test('Aurelia 1: long Store and Messages logs render a window of rows', async () => {
  test.setTimeout(120_000);
  const { context, port } = await launchWithDevTools();
  try {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(V1);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await openPanel(port);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    const total = await fillStore(panel, app, '.add-todo-btn', 400);
    await expectWindowed(panel, STORE_ROWS, total);
    await endAndHome(panel, STORE_ROWS, total);

    await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'messages', true)`);
    await publish(app, 400);
    await expectWindowed(panel, MESSAGE_ROWS, 400);
    await endAndHome(panel, MESSAGE_ROWS, 400);
    panel.close();
  } finally {
    await context.close();
  }
});
