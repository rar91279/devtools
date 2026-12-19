import { test, expect } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Round 68 component-warning-badges: warnings the Timeline recorded badge their component in the Components tree

const js = (value: string) => JSON.stringify(value);
const click = (panel: Cdp, selector: string) =>
  expect.poll(() => panel.eval<boolean>(`(() => { const el = document.querySelector(${js(selector)}); el?.click(); return !!el; })()`), { timeout: 15000 }).toBe(true);

const badged = (panel: Cdp) =>
  panel.eval<Array<[string, string]>>(
    `[...document.querySelectorAll('#panel-components [role=treeitem]')].filter((row) => row.querySelector('.node-kind.warnings')).map((row) => [row.getAttribute('aria-label') ?? '', row.querySelector('.node-kind.warnings').textContent.trim()])`,
  );

for (const [label, url] of [
  ['Aurelia 2', 'http://localhost:4192/'],
  ['Aurelia 1', 'http://localhost:4175/'],
] as const) {
  test.describe(`Warning badges, ${label}`, () => {
    test('Warning badge in Chrome: Warn twice while recording badges app with 2 warnings, and Clear removes it', async () => {
      const { context, port } = await launchWithDevTools();
      try {
        const app = context.pages()[0] ?? (await context.newPage());
        await app.goto(url);
        const panel = await showPanel(port, 'Aurelia', '/panel.html');
        await click(panel, '#tab-timeline');
        await click(panel, '#panel-timeline button[aria-label="Start recording"]');
        await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
        await app.locator('button.warn-btn').click();
        await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-timeline .timeline-row.layer-warnings').length`), { timeout: 10000 }).toBe(1);
        await click(panel, '#tab-components');
        await expect.poll(async () => (await badged(panel)).map(([name, text]) => [name.split(',')[0], text]), { timeout: 10000 }).toEqual([['app', '2 warnings']]);
        expect((await badged(panel))[0][0]).toContain('2 warnings');
        expect(await panel.eval<string>(`document.querySelector('#panel-components .node-kind.warnings').getAttribute('title')`)).toBe('2 Aurelia warnings recorded by the Timeline');
        await click(panel, '#tab-timeline');
        await click(panel, '#panel-timeline button[aria-label="Clear timeline"]');
        await click(panel, '#tab-components');
        await expect.poll(async () => (await badged(panel)).length).toBe(0);
        panel.close();
      } finally {
        await context.close();
      }
    });
  });
}
