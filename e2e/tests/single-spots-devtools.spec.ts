import { test, expect } from '@playwright/test';
import { PANEL_VM, launchWithDevTools, openPanelReady } from '../helpers/devtools-cdp';

// Distances that only a real layout shows: the checkboxes and hints in Settings, the line under an i18n view and the font of its lists.

const TOOLBAR = `document.querySelector('#panel-i18n .i18n-toolbar')`;

for (const fixture of [{ name: 'Aurelia 2', url: 'http://localhost:4192/?plugins' }, { name: 'Aurelia 1', url: 'http://localhost:4175/plugin-demo?plugin' }]) {
  test(`Settings keeps one distance and indents every checkbox hint, i18n has its line on the divider (${fixture.name})`, async () => {
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(fixture.url);
      const panel = await openPanelReady(port, app);

      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#tab-i18n')`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${PANEL_VM}.activeTab = 'i18n', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${TOOLBAR}?.querySelector('.i18n-locale select')`), { timeout: 10000 }).toBe(true);
      const i18n = await panel.eval<{ line: number; fonts: string[] }>(`(() => {
        const bar = ${TOOLBAR};
        const label = bar.querySelector('.i18n-locale:not(.i18n-ns-picker)');
        const font = (el) => getComputedStyle(el).fontSize + ' ' + getComputedStyle(el).fontFamily;
        return { line: bar.getBoundingClientRect().bottom - 1 - bar.querySelector('[role=tab][aria-selected="true"]').getBoundingClientRect().bottom, fonts: [font(label), font(label.querySelector('select'))] };
      })()`);
      expect(Math.abs(i18n.line)).toBeLessThan(0.5);
      expect(i18n.fonts[1]).toBe(i18n.fonts[0]);

      await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('.setting-hide-list') && !!document.querySelector('#agent-actions-help')`)).toBe(true);
      const settings = await panel.eval<{ gaps: number[]; hints: number[] }>(`(() => {
        const rows = [...document.querySelector('.setting-hide-list').closest('fieldset').querySelectorAll(':scope > label, .setting-hide-list > *')].slice(0, 6).map((row) => row.getBoundingClientRect());
        const text = (el) => { const range = document.createRange(); range.selectNodeContents(el); return range.getBoundingClientRect().left; };
        return { gaps: rows.slice(1).map((row, i) => Math.round(row.top - rows[i].bottom)), hints: ['record-origins-help', 'agent-actions-help'].map((id) => { const hint = document.getElementById(id); return Math.round(text(hint) - hint.closest('fieldset').getBoundingClientRect().left); }) };
      })()`);
      expect(settings.gaps).toHaveLength(5);
      expect(new Set(settings.gaps).size).toBe(1);
      expect(settings.hints[1]).toBe(settings.hints[0]);
      expect(settings.hints[1]).toBeGreaterThan(0);
      panel.close();
    } finally {
      await context.close();
    }
  });
}
