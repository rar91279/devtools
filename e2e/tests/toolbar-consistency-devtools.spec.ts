import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const js = JSON.stringify;

const lastToolbarButton = (panel: Cdp, tab: string) =>
  panel.eval<{ label: string | null; title: string | null } | null>(`(() => {
    const refresh = document.querySelector(${js(`#panel-${tab} refresh-button button`)});
    if (!refresh || !refresh.checkVisibility()) return null;
    const last = [...refresh.closest('.pane-toolbar').querySelectorAll('button')].filter((b) => b.checkVisibility()).at(-1);
    return { label: last.getAttribute('aria-label'), title: last.getAttribute('title') };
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

  test('every reloading tab ends its toolbar with the shared Refresh', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);

    const things: Record<string, string> = {
      components: 'components',
      services: 'services',
      messaging: 'channels and signals',
      router: 'routes',
      store: 'store state',
      plugins: 'plugin data',
    };
    for (const [tab, what] of Object.entries(things)) {
      await panel.eval(`(${VM}.activeTab = ${js(tab)}, true)`);
      if (tab === 'messaging') await expect.poll(() => panel.eval<boolean>(`!!(${VM}.messagingTab && (${VM}.messagingTab.subTab = 'subscribers'))`)).toBe(true);
      await expect.poll(() => lastToolbarButton(panel, tab), { timeout: 10000 }).toEqual({ label: `Refresh ${what}`, title: `Reload ${what} from the page` });
    }
    panel.close();
  });

  test('a narrow Store keeps its toolbar inside the tab with Refresh visible, and Refresh keeps the log', async ({ baseURL }) => {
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
    const inside = await panel.eval<boolean>(`(() => {
      const bar = ${toolbar}.getBoundingClientRect();
      const r = document.querySelector('#panel-store refresh-button button').getBoundingClientRect();
      return r.width > 0 && r.left >= bar.left && r.right <= bar.right && r.top >= bar.top && r.bottom <= bar.bottom;
    })()`);
    expect(inside).toBe(true);
    const filterOwnLine = await panel.eval<boolean>(`(() => {
      const field = document.querySelector('#panel-store .store-toolbar > .filter-field').getBoundingClientRect();
      return Math.round(field.width) >= Math.round(${toolbar}.clientWidth) - 10;
    })()`);
    expect(filterOwnLine).toBe(true);

    await panel.eval(`(document.querySelector('#panel-store button[aria-label="Refresh store state"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent`)).toContain('0 actions');
    expect(await labels()).toEqual(['@init']);
    panel.close();
  });
});
