import { test, expect } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const ROWS = `[...document.querySelectorAll('#panel-timeline [role="option"]')]`;

for (const { name, url } of [
  { name: 'Aurelia 2 threshold', url: 'http://localhost:4192/' },
  { name: 'Aurelia 1 threshold', url: 'http://localhost:4175/' },
]) {
  test(`${name}: >20 keeps only the slow click`, async () => {
    test.setTimeout(90_000);
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.slow-click-btn')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);

      await app.locator('.slow-click-btn').click();
      await app.locator('counter .increment').first().click();
      await expect.poll(() => panel.eval<number>(`${ROWS}.filter((row) => row.querySelector('.timeline-duration').textContent).length`)).toBeGreaterThanOrEqual(2);

      await panel.eval(`(() => {
        const input = document.querySelector('#panel-timeline .timeline-filter input');
        input.value = '>20';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        return true;
      })()`);
      await expect.poll(() => panel.eval<string[]>(`${VM}.timelineTab.visibleItems.map((item) => item.row.detail?.handler ?? item.row.title)`)).toEqual([
        expect.stringContaining('slowClick'),
      ]);
      const text = await panel.eval<string>(`${ROWS}[0].querySelector('.timeline-duration').textContent`);
      expect(parseFloat(text)).toBeGreaterThanOrEqual(290);
      expect(text).toMatch(/^\d+\.\d ms$/);
      panel.close();
    } finally {
      await context.close();
    }
  });
}
