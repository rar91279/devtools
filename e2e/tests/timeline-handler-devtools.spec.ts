import { test, expect } from '@playwright/test';
import { expectAppSource, frontend, launchWithDevTools, openPanelReady, PANEL_VM, SELECTED_PANEL } from '../helpers/devtools-cdp';

const ROW = `[...document.querySelectorAll('#panel-timeline [role="option"]')].find((row) => row.querySelector('.timeline-title').textContent === 'click → increment()' && row.querySelector('.timeline-component').textContent === 'counter')`;
const TO_CODE = `[...document.querySelectorAll('#panel-timeline .timeline-detail .open-actions .nav-sources, #panel-timeline .timeline-detail .open-actions .nav-editor')]`;

for (const [name, url, source] of [
  ['Aurelia 2', 'http://localhost:4192/', /\/src\/components\/counter\.ts\s+increment\(\) \{$/],
  ['Aurelia 1', 'http://localhost:4175/', /\/src\/components\/counter\.js\s+increment\(\) \{$/],
] as const) {
  test(`leads from a recorded click to its handler on ${name}`, async () => {
    test.setTimeout(90_000);
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      const plus = app.locator('counter .increment').first();
      await expect(plus).toBeVisible();
      const panel = await openPanelReady(port, app, ['configureTimeline', 'getMemberSource']);
      await panel.eval(`(${PANEL_VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
      await plus.click();
      await expect.poll(() => panel.eval<boolean>(`!!${ROW}`)).toBe(true);
      await panel.eval(`(${ROW}.click(), true)`);
      await expect.poll(() => panel.eval<string[]>(`${TO_CODE}.map((b) => b.title)`)).toEqual([
        'Open increment() of counter in Sources (Alt+O)',
        expect.stringContaining('Open increment() of counter in'),
      ]);
      await panel.eval(`(${TO_CODE}[0].click(), true)`);
      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('sources');
      await expectAppSource(devtools, source);
      devtools.close();
      panel.close();
    } finally {
      await context.close();
    }
  });
}
