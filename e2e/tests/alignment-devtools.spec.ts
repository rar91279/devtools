import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady, PANEL_VM as VM } from '../helpers/devtools-cdp';

// Lists start on one edge, a narrow detail head keeps its name, fields share one look, and Memory's table fills its pane

const js = JSON.stringify;

test.describe('Alignment in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, home, plugins } of [
    { version: 2, home: 'http://localhost:4192/about', plugins: 'http://localhost:4192/?plugins' },
    { version: 1, home: 'http://localhost:4175/about', plugins: 'http://localhost:4175/plugin-demo?plugin' },
  ]) {
    test(`lists, heads and fields stand on their common edges on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(home);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['getComponentTree', 'configureTimeline']);
      await panel.eval(`(document.querySelector('panel-app').style.width = '1200px', true)`);
      const open = (tab: string) => panel.eval(`(${VM}.activeTab = '${tab}', true)`);
      const there = (selector: string) => expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(selector)})?.checkVisibility()`), { timeout: 15000, message: selector }).toBe(true);
      const click = (selector: string) => panel.eval(`(document.querySelector(${js(selector)}).click(), true)`);
      /** Where the first text or picture of a row starts, from the left edge of the row */
      const edge = async (row: string) => {
        await there(row);
        return panel.eval<number>(`(() => {
          const row = document.querySelector(${js(row)});
          const first = [...row.children].find((c) => c.checkVisibility() && c.getBoundingClientRect().width > 0);
          const padding = /^(TD|TH)$/.test(first.tagName) ? parseFloat(getComputedStyle(first).paddingLeft) : 0;
          return Math.round((first.getBoundingClientRect().left + padding - row.getBoundingClientRect().left) * 10) / 10;
        })()`);
      };
      const edges: Array<[string, number]> = [];
      const measure = async (name: string, row: string) => edges.push([name, await edge(row)]);
      const record = async (tab: string) => {
        await open(tab);
        await there(`#panel-${tab} .record-btn`);
        await click(`#panel-${tab} .record-btn`);
        await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-${tab} .record-btn').getAttribute('aria-pressed')`)).toBe('true');
        await expect.poll(async () => {
          await app.locator('counter .increment, counter button').first().click();
          return tab === 'profiler' ? app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities > 0) : panel.eval<boolean>(`!!document.querySelector('#panel-timeline [role="option"]')`);
        }, { timeout: 15000 }).toBe(true);
        await click(`#panel-${tab} .record-btn`);
      };

      await record('timeline');
      await measure('timeline', '#panel-timeline [role="option"]');
      await measure('timeline header', '#panel-timeline .timeline-header');
      await record('profiler');
      await measure('profiler', '#panel-profiler .profiler-activity');
      await there('#panel-profiler [data-icon="ranked"]');
      await click('#panel-profiler [data-icon="ranked"]');
      await measure('profiler ranked', '#panel-profiler .ranked-row[role="option"]');
      await open('services');
      await measure('services', '#services-list [role="option"]');
      await open('memory');
      await there('#panel-memory [data-icon="snapshot"]');
      await click('#panel-memory [data-icon="snapshot"]');
      await measure('memory', '#panel-memory tbody tr');
      expect(await panel.eval<number>(`Math.round(document.querySelector('#panel-memory .memory-body').clientWidth - document.querySelector('#panel-memory .memory-table').getBoundingClientRect().width)`)).toBe(0);

      await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'subscribers', true)`);
      const channel = `[...document.querySelectorAll('#panel-messaging [role="treeitem"]')].find((el) => el.textContent.includes('counter:changed'))`;
      await expect.poll(() => panel.eval<boolean>(`!!${channel}`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${channel}.click(), true)`);
      await there('#panel-messaging .messaging-subscriber-detail .detail-state');
      const cut = await panel.eval<{ name: boolean; state: boolean }>(`(() => {
        const bar = document.querySelector('#panel-messaging .messaging-subscriber-detail .detail-bar');
        bar.style.width = '200px';
        const cut = (selector) => { const el = bar.querySelector(selector); return el.scrollWidth > el.clientWidth; };
        const result = { name: cut('.detail-name'), state: cut('.detail-state') };
        bar.style.width = '';
        return result;
      })()`);
      expect(cut).toEqual({ name: false, state: true });

      await app.goto(plugins);
      await expect(app.locator('.plugins-on')).toBeVisible();
      if (version === 2) await app.locator('.nav-forms').click();
      await expect.poll(() => panel.eval<boolean>(`['i18n', 'validation'].every((id) => ${VM}.barTabs.some((t) => t.id === id))`), { timeout: 15000 }).toBe(true);
      await open('i18n');
      await measure('i18n', '#panel-i18n .i18n-keys-table tbody tr');
      await open('validation');
      await measure('validation', '#panel-validation .validation-list tbody tr');
      expect(edges.filter(([, left]) => left !== 10)).toEqual([]);

      const field = (selector: string) => panel.eval<string[]>(`(() => { const s = getComputedStyle(document.querySelector(${js(selector)})); return [s.height, s.borderTopWidth, s.borderTopColor, s.borderTopLeftRadius, s.backgroundColor]; })()`);
      const locale = await field('#panel-i18n .i18n-locale select');
      await panel.eval(`(${VM}.settingsOpen = true, true)`);
      await there('.settings-page .setting-field select');
      expect(await field('.settings-page .setting-field select')).toEqual(locale);
      expect(await field('.settings-page .setting-field input')).toEqual(locale);
      panel.close();
    });
  }

  test('the field of the command palette has the blue line of a search, not a box', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    const panel = await openPanelReady(port, app);
    for (const type of ['rawKeyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, modifiers: 2, code: 'KeyK', key: 'k', windowsVirtualKeyCode: 75 });
    const field = `document.querySelector('command-palette [role=combobox]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${field} && document.activeElement === ${field}`)).toBe(true);
    const line = await panel.eval<string[]>(`(() => {
      const probe = document.createElement('i');
      probe.style.color = 'var(--filter-focus)';
      document.body.append(probe);
      const blue = getComputedStyle(probe).color;
      probe.remove();
      return [getComputedStyle(${field}).outlineStyle, String(getComputedStyle(${field}.parentElement).borderBottomColor === blue), String(${field}.parentElement.getBoundingClientRect().height)];
    })()`);
    expect(line).toEqual(['none', 'true', '26']);
    panel.close();
  });
});
