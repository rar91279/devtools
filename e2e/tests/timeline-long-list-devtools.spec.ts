import { test, expect } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// A long Timeline in real DevTools: only the rows in view are on the page, and the keyboard and "Show N new" still reach every row.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const LIST = `document.querySelector('#panel-timeline .timeline-list')`;
const ROWS = `document.querySelectorAll('#panel-timeline .timeline-row')`;
const ACTIVE = `[document.activeElement.getAttribute('aria-posinset'), document.activeElement.getAttribute('aria-setsize')]`;
// the option under the list's top edge, below the sticky header, and its distance from that edge
const TOP_ROW = `(() => {
  const list = ${LIST};
  const edge = list.querySelector('.timeline-header').getBoundingClientRect().bottom;
  const row = [...${ROWS}].find((r) => r.getBoundingClientRect().bottom > edge + 1);
  return [row.id, Math.round(row.getBoundingClientRect().top - edge)];
})()`;

const press = async (panel: Cdp, key: string, keyCode: number) => {
  await panel.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: key, key, windowsVirtualKeyCode: keyCode });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', code: key, key, windowsVirtualKeyCode: keyCode });
};

test('a 3000-row Timeline renders a window of rows and every row stays reachable', async ({ baseURL }) => {
  test.setTimeout(120_000);
  const { context, port } = await launchWithDevTools();
  try {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'timeline', ${VM}.timelineTab.onBufferSizeChanged(5000), document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);

    const click = (times: number) => app.evaluate(async (n) => {
      const button = document.querySelector('counter .increment') as HTMLElement;
      for (let i = 0; i < n; i++) {
        button.click();
        if (i % 50 === 49) await new Promise((r) => setTimeout(r, 0));
      }
    }, times);
    await expect.poll(async () => {
      await click(500);
      return panel.eval<number>(`${VM}.timelineTab.items.length`);
    }, { timeout: 60000, intervals: [500] }).toBeGreaterThanOrEqual(3000);
    const count = () => panel.eval<number>(`${VM}.timelineTab.items.length`);
    let last = -1;
    await expect.poll(async () => last === (last = await count()), { timeout: 15000, intervals: [1000] }).toBe(true);
    const total = await panel.eval<number>(`${VM}.timelineTab.items.length`);
    await expect.poll(() => panel.eval<string | null>(`${ROWS}[0]?.getAttribute('aria-setsize')`)).toBe(String(total));
    expect(await panel.eval<number>(`${ROWS}.length`)).toBeLessThan(100);

    await panel.eval(`(${ROWS}[0].click(), ${ROWS}[0].focus(), true)`);
    await press(panel, 'End', 35);
    await expect.poll(() => panel.eval<string[]>(ACTIVE)).toEqual([String(total), String(total)]);
    await press(panel, 'Home', 36);
    await expect.poll(() => panel.eval<string[]>(ACTIVE)).toEqual(['1', String(total)]);

    await panel.eval(`(${LIST}.scrollTop = ${LIST}.scrollHeight / 2, true)`);
    await expect.poll(() => panel.eval<number>(`Number(${ROWS}[0].getAttribute('aria-posinset'))`)).toBeGreaterThan(1000);
    const [anchor, offset] = await panel.eval<[string, number]>(TOP_ROW);
    await click(5);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .timeline-new')?.textContent.trim() ?? ''`)).toBe('Show 10 new');
    const [after, afterOffset] = await panel.eval<[string, number]>(TOP_ROW);
    expect(after).toBe(anchor);
    expect(Math.abs(afterOffset - offset)).toBeLessThanOrEqual(1);
    await panel.eval(`(document.querySelector('#panel-timeline .timeline-new').click(), true)`);
    await expect.poll(() => panel.eval<string | null>(`${ROWS}[0].getAttribute('aria-posinset')`)).toBe('1');
    expect(await panel.eval<number>(`${LIST}.scrollTop`)).toBe(0);
    panel.close();
  } finally {
    await context.close();
  }
});
