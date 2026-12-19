import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const js = JSON.stringify;

const lastStatusButton = (panel: Cdp, tab: string) =>
  panel.eval<{ label: string | null; title: string | null; inTab: number } | null>(`(() => {
    const last = [...document.querySelectorAll('footer[aria-label="Status"] button')].filter((b) => b.checkVisibility()).at(-1);
    if (!last) return null;
    const inTab = [...document.querySelectorAll(${js(`#panel-${tab} button`)})].filter((b) => /^Refresh /.test(b.getAttribute('aria-label') ?? '')).length;
    return { label: last.getAttribute('aria-label'), title: last.getAttribute('title'), inTab };
  })()`);

test.describe('Toolbars in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('every reloading tab ends the status bar with the shared Refresh and keeps none in the tab', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(new URL('/forms?plugins', baseURL!).href);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);

    const things: Record<string, string> = {
      overview: 'apps',
      components: 'components',
      services: 'services',
      resources: 'resources',
      messaging: 'channels and signals',
      router: 'routes',
      store: 'store state',
      i18n: 'i18n data',
      validation: 'validation data',
      plugins: 'plugin data',
    };
    for (const [tab, what] of Object.entries(things)) {
      await panel.eval(`(${VM}.activeTab = ${js(tab)}, true)`);
      if (tab === 'messaging') await expect.poll(() => panel.eval<boolean>(`!!(${VM}.messagingTab && (${VM}.messagingTab.subTab = 'subscribers'))`)).toBe(true);
      await expect.poll(() => lastStatusButton(panel, tab), { timeout: 10000 }).toEqual({ label: `Refresh ${what}`, title: `Read ${what} again from the page`, inTab: 0 });
    }
    for (const tab of ['timeline', 'profiler', 'memory']) {
      await panel.eval(`(${VM}.activeTab = ${js(tab)}, true)`);
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll('footer[aria-label="Status"] refresh-button').length`)).toBe(0);
    }
    panel.close();
  });

  test('a narrow Store keeps its toolbar inside the tab with the status bar Refresh visible, and Refresh keeps the log', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    const labels = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`);
    await expect.poll(() => labels(), { timeout: 10000 }).toEqual(['@init']);

    await panel.eval(`(document.querySelector('#panel-store').style.width = '360px', true)`);
    const toolbar = `document.querySelector('#panel-store .store-pane > .toolbar-wrap')`;
    await expect.poll(() => panel.eval<number>(`${toolbar}.scrollWidth - ${toolbar}.clientWidth`)).toBe(0);
    expect(await panel.eval<boolean>(`document.querySelector('footer[aria-label="Status"] button[aria-label="Refresh store state"]').checkVisibility()`)).toBe(true);
    const filterOwnLine = await panel.eval<boolean>(`(() => {
      const field = document.querySelector('#panel-store .store-toolbar > .filter-field').getBoundingClientRect();
      return Math.round(field.width) >= Math.round(${toolbar}.clientWidth) - 10;
    })()`);
    expect(filterOwnLine).toBe(true);

    await panel.eval(`(document.querySelector('footer[aria-label="Status"] button[aria-label="Refresh store state"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent`)).toContain('0 actions');
    expect(await labels()).toEqual(['@init']);
    panel.close();
  });
});

const ACTION_LOOK = (tab: string, toolbar: string) => `(() => {
  const buttons = [...document.querySelectorAll(${JSON.stringify(`#panel-${tab} ${toolbar} button`)})]
    .filter((b) => b.checkVisibility() && !b.matches('.filter-regex, .layer-chip, [aria-haspopup=menu]'));
  return {
    count: buttons.length,
    off: buttons.filter((b) => getComputedStyle(b).borderTopWidth !== '0px' || getComputedStyle(b, '::before').width !== '12px')
      .map((b) => b.getAttribute('aria-label') || b.textContent.trim()),
  };
})()`;

for (const [name, url] of [['Aurelia 1', 'http://localhost:4175/'], ['Aurelia 2', '']] as const) {
  test.describe(`Action buttons in real DevTools (${name})`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('toolbars show borderless buttons with an icon, and Record and Clear still work', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);

      const toolbars: [string, string][] = [['components', '.components-toolbar'], ['messaging', '.messaging-log-toolbar'], ['timeline', '.timeline-toolbar'], ['profiler', '.profiler-toolbar'], ['store', '.store-toolbar']];
      for (const [tab, toolbar] of toolbars) {
        await panel.eval(`(${VM}.activeTab = ${js(tab)}, true)`);
        await expect.poll(() => panel.eval<{ count: number; off: string[] }>(ACTION_LOOK(tab, toolbar)), { timeout: 10000 }).toMatchObject({ off: [] });
        expect((await panel.eval<{ count: number }>(ACTION_LOOK(tab, toolbar))).count).toBeGreaterThan(0);
      }

      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const record = `document.querySelector('#panel-timeline .record-btn')`;
      await panel.eval(`(${record}.click(), true)`);
      await expect.poll(() => panel.eval<string[]>(`[${record}.getAttribute('aria-pressed'), ${record}.getAttribute('data-icon')]`)).toEqual(['true', 'stop']);
      const plain = `getComputedStyle(document.body).color`;
      expect(await panel.eval<boolean>(`getComputedStyle(${record}, '::before').backgroundColor !== ${plain} && getComputedStyle(${record}).color !== ${plain}`)).toBe(true);
      await panel.eval(`(${record}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${record}.getAttribute('data-icon')`)).toBe('record');

      const rows = () => panel.eval<number>(`document.querySelectorAll('#panel-timeline [role=option]').length`);
      await panel.eval(`(document.querySelector('#panel-timeline button[data-icon="reload"]').click(), true)`);
      await expect.poll(() => rows(), { timeout: 15000 }).toBeGreaterThan(0);
      await panel.eval(`(document.querySelector('#panel-timeline button[data-icon="clear"]').click(), true)`);
      await expect.poll(() => rows()).toBe(0);
      await panel.eval(`(${record}.click(), true)`);
      panel.close();
    });
  });
}
