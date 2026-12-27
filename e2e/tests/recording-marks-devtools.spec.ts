import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady, PANEL_VM } from '../helpers/devtools-cdp';

// Timeline, Profiler, Memory and i18n look the same while they record: a dot on the tab and a line in the Overview that leads to it

const DOTS = `[...document.querySelectorAll('.panel-bar .tablist .recording-dot')].map((dot) => dot.title)`;
const LINES = `[...document.querySelectorAll('#panel-overview .overview-page li')].map((li) => li.textContent.replace(/\\s+/g, ' ').trim())`;
const TABS = [
  { id: 'timeline', label: 'Timeline' },
  { id: 'profiler', label: 'Profiler' },
  { id: 'memory', label: 'Memory' },
  { id: 'i18n', label: 'i18n' },
];

test.describe('Recordings seen from outside their tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/?plugins' },
    { version: 1, url: 'http://localhost:4175/plugin-demo?plugin' },
  ]) {
    test(`each recording has a dot and an Overview line until it ends on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      const panel = await openPanelReady(port, app);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#tab-i18n')`), { timeout: 15000 }).toBe(true);
      const show = async (tab: string) => {
        await panel.eval(`(${PANEL_VM}.activeTab = '${tab}', true)`);
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-${tab}:not([hidden])')`)).toBe(true);
      };
      const toggle = async (tab: string, pressed: string) => {
        await show(tab);
        const record = `document.querySelector('#panel-${tab} button[aria-keyshortcuts="Control+E"]')`;
        if (tab === 'i18n') await panel.eval(`(document.querySelector('#panel-i18n #tab-missing').click(), true)`);
        await expect.poll(() => panel.eval<boolean>(`${record}?.disabled ?? true`)).toBe(false);
        await panel.eval(`(${record}.click(), true)`);
        await expect.poll(() => panel.eval<string | null>(`${record}.getAttribute('aria-pressed')`), { timeout: 10000 }).toBe(pressed);
        await show('overview');
      };

      for (const { id, label } of TABS) {
        await toggle(id, 'true');
        await expect.poll(() => panel.eval<string[]>(DOTS)).toEqual([`${label} is recording`]);
        await expect.poll(() => panel.eval<string[]>(LINES)).toEqual([`${label} is recording ${label}`]);
        await panel.eval(`(document.querySelector('#panel-overview .overview-page button').click(), true)`);
        await expect.poll(() => panel.eval<string>(`${PANEL_VM}.activeTab`)).toBe(id);
        await toggle(id, 'false');
        await expect.poll(() => panel.eval<string[]>(DOTS)).toEqual([]);
        await expect.poll(() => panel.eval<string[]>(LINES)).toEqual([]);
      }

      for (const id of ['profiler', 'memory', 'i18n']) await toggle(id, 'true');
      await expect.poll(() => panel.eval<string[]>(DOTS)).toHaveLength(3);
      await app.reload();
      await expect.poll(() => panel.eval<string[]>(DOTS), { timeout: 20000 }).toEqual([]);
      panel.close();
    });
  }
});
