import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

// Tables and grids have one look: rows of 20 px, the header in the toolbar colour and the normal font, one text line per row

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;

interface Look { rows: number[]; head: number; background: string; fonts: string[]; line: string; cursor: string; shift: number }

/** `shift` is the largest distance in px between the text baselines of one row, read from an empty box put into each cell for a moment */
const look = (panel: Cdp, head: string, row: string) => panel.eval<Look>(`(() => {
  const shown = (el) => el.checkVisibility() && el.getBoundingClientRect().width > 0;
  const head = document.querySelector(${js(head)});
  const rows = [...document.querySelectorAll(${js(row)})].filter(shown).slice(0, 5);
  const baseline = (cell) => {
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0';
    cell.prepend(probe);
    const y = probe.getBoundingClientRect().bottom;
    probe.remove();
    return y;
  };
  const spread = (el) => {
    const lines = [...el.children].filter((c) => /^(SPAN|TD|TH)$/.test(c.tagName) && shown(c) && c.textContent.trim() && !c.querySelector('button')).map(baseline);
    return lines.length ? Math.max(...lines) - Math.min(...lines) : 0;
  };
  const style = getComputedStyle(rows[0]);
  const labels = [...head.children].filter(shown).map((c) => c.querySelector('[aria-hidden="true"], button') ?? c);
  return {
    rows: rows.map((r) => Math.round(r.getBoundingClientRect().height * 10) / 10),
    head: Math.round(head.getBoundingClientRect().height * 10) / 10,
    background: getComputedStyle(head).backgroundColor,
    fonts: [...new Set(labels.filter((c) => c.textContent.trim()).map((c) => getComputedStyle(c).fontFamily.split(',')[0]))],
    line: style.borderBottomWidth + ' ' + style.borderBottomColor,
    cursor: style.cursor,
    shift: Math.max(...rows.map(spread)),
  };
})()`);

test.describe('One list look in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, home, plugins } of [
    { version: 2, home: 'http://localhost:4192/', plugins: 'http://localhost:4192/?plugins' },
    { version: 1, home: 'http://localhost:4175/', plugins: 'http://localhost:4175/plugin-demo?plugin' },
  ]) {
    test(`has rows of 20 px, a grey header and one text line in lists and tables on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(home);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['getComponentTree', 'configureTimeline']);
      await panel.eval(`(document.querySelector('panel-app').style.width = '1200px', true)`);
      const open = (tab: string) => panel.eval(`(${VM}.activeTab = '${tab}', true)`);
      const there = (selector: string) => expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(selector)})?.checkVisibility()`), { timeout: 15000, message: selector }).toBe(true);
      const seen: Array<[string, Look]> = [];
      const measure = async (name: string, head: string, row: string) => {
        await there(head);
        await there(row);
        seen.push([name, await look(panel, head, row)]);
      };

      await open('timeline');
      await there('#panel-timeline .record-btn');
      await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .record-btn').getAttribute('aria-pressed')`)).toBe('true');
      await expect.poll(async () => {
        await app.locator('counter .increment, counter button').first().click();
        return panel.eval<boolean>(`!!document.querySelector('#panel-timeline [role="option"]')`);
      }, { timeout: 15000 }).toBe(true);
      await measure('timeline', '#panel-timeline .timeline-header', '#panel-timeline [role="option"]');

      await open('services');
      await measure('services', '#panel-services .services-columns', '#panel-services #services-list [role="option"]');

      await open('memory');
      await there('#panel-memory [data-icon="snapshot"]');
      await panel.eval(`(document.querySelector('#panel-memory [data-icon="snapshot"]').click(), true)`);
      await measure('memory', '#panel-memory thead tr', '#panel-memory tbody tr');

      await app.goto(plugins);
      await expect(app.locator('.plugins-on')).toBeVisible();
      if (version === 2) await app.locator('.nav-forms').click();
      await expect.poll(() => panel.eval<boolean>(`['i18n', 'validation'].every((id) => ${VM}.barTabs.some((t) => t.id === id))`), { timeout: 15000 }).toBe(true);
      await open('i18n');
      await measure('i18n', '#panel-i18n .i18n-keys-table thead tr', '#panel-i18n .i18n-keys-table tbody tr');
      await open('validation');
      await measure('validation', '#panel-validation .validation-list thead tr', '#panel-validation .validation-list tbody tr');

      const [, timeline] = seen[0];
      for (const [name, table] of seen) {
        expect([name, table.rows.every((height) => height === 20), table.head, table.background, table.line, table.cursor]).toEqual([name, true, 20, timeline.background, timeline.line, 'default']);
        expect([name, table.fonts]).toEqual([name, ['system-ui']]);
        expect(table.shift, name).toBeLessThanOrEqual(0.5);
      }

      const right = await panel.eval<string[]>(`[...document.querySelectorAll('#panel-validation .validation-list tr')].flatMap((tr) => [...tr.children].slice(1)).map((c) => getComputedStyle(c).textAlign)`);
      expect([...new Set(right)]).toEqual(['right']);

      await open('components');
      const row = `[...document.querySelectorAll('#panel-components [role="treeitem"]')].find((el) => /plugin-demo|forms-page/.test(el.textContent))`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${row}.click(), true)`);
      await there('#panel-components .property-row .property-colon');
      const colon = await panel.eval<number>(`(() => {
        const row = document.querySelector('#panel-components .property-row:has(.property-colon)');
        const [name, sign] = ['.property-name', '.property-colon'].map((selector) => {
          const probe = document.createElement('span');
          probe.style.cssText = 'display:inline-block;width:0;height:0';
          row.querySelector(selector).prepend(probe);
          const y = probe.getBoundingClientRect().bottom;
          probe.remove();
          return y;
        });
        return Math.abs(name - sign);
      })()`);
      expect(colon).toBeLessThanOrEqual(0.5);
      panel.close();
    });
  }
});
