import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

// In Components, Router and Store only the rows scroll, so the scrollbar starts below the search row and the column header,
// header and cells start at the same place, and the Columns menu and the address bar look like their neighbours

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;

interface Scroll { scrolls: boolean; below: boolean; outerScrolls: boolean }

/** outerScrolls: whether something around the rows scrolls too, whose scrollbar would stand beside the search row */
const scrollOf = (panel: Cdp, tab: string, scroller: string, above: string) => panel.eval<Scroll>(`(() => {
  const root = document.querySelector(${js(`#panel-${tab}`)});
  const el = root.querySelector(${js(scroller)});
  const above = root.querySelector(${js(above)});
  if (!el || !above) return { scrolls: false, below: false, outerScrolls: false };
  let outer = el.parentElement;
  while (outer !== root && !(outer.scrollHeight > outer.clientHeight && /auto|scroll/.test(getComputedStyle(outer).overflowY))) outer = outer.parentElement;
  return {
    scrolls: el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY),
    below: el.getBoundingClientRect().top >= above.getBoundingClientRect().bottom - 0.5,
    outerScrolls: outer !== root,
  };
})()`);

const lefts = (panel: Cdp, row: string, cells: string[]) =>
  panel.eval<number[]>(`${js(cells)}.map((cell) => Math.round(document.querySelector(${js(row)} + ' ' + cell).getBoundingClientRect().left))`);
const exists = (panel: Cdp, selector: string) => expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(selector)})`), { timeout: 10000 }).toBe(true);
const heights = (panel: Cdp, item: string) => panel.eval<number[]>(`[...document.querySelectorAll(${js(item)})].map((el) => Math.round(el.getBoundingClientRect().height * 10) / 10)`);

for (const [name, url, dispatch] of [['Aurelia 2', 'http://localhost:4192/', '.store-increment-btn'], ['Aurelia 1', 'http://localhost:4175/', 'button.add-todo-btn']] as const) {
  test.describe(`Rows scroll below the search row on ${name}`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('the scroller of a long list starts below the search row and the header, whose cells stand above the rows', async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator(dispatch)).toBeVisible();
      const panel = await openPanelReady(port, app);
      // side by side and low, so every list is longer than its pane
      const show = async (tab: string) => {
        await panel.eval(`(document.querySelector('panel-app').style.width = '1280px', ${VM}.activeTab = ${js(tab)}, true)`);
        await exists(panel, `#panel-${tab}`);
        await panel.eval(`(document.querySelector(${js(`#panel-${tab}`)}).style.height = '140px', true)`);
      };
      const below = { scrolls: true, below: true, outerScrolls: false };

      await show('components');
      await expect.poll(() => scrollOf(panel, 'components', '.tree-scroller', '.tree-pane > search-row'), { timeout: 15000 }).toEqual(below);

      await show('router');
      await expect.poll(() => scrollOf(panel, 'router', '#panel-routes', '.router-pane > search-row'), { timeout: 15000 }).toEqual(below);
      expect(await panel.eval<string[]>(`(() => { const s = getComputedStyle(document.querySelector('#panel-router .navigate-bar')); return [s.paddingLeft, s.paddingRight]; })()`)).toEqual(['4px', '4px']);
      await panel.eval(`(document.querySelector('#tab-history').click(), true)`);
      await exists(panel, '#panel-history [role=option]');
      const historyCells = ['.timeline-time', '.router-path', '.history-extra'];
      expect(await lefts(panel, '#panel-history .router-history-columns', historyCells)).toEqual(await lefts(panel, '#panel-history [role=option]', historyCells));

      await show('store');
      await exists(panel, '#panel-store .store-log [role=option]');
      for (let i = 0; i < 8; i++) await app.locator(dispatch).click();
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-store .store-log [role=option]').length`), { timeout: 10000 }).toBeGreaterThan(8);
      await expect.poll(() => scrollOf(panel, 'store', '.store-log', '.store-columns')).toEqual(below);
      const header = await lefts(panel, '#panel-store .store-columns', ['.store-col-index', '.store-col-action', '.store-col-changes', '.store-col-time']);
      expect(header).toEqual(await lefts(panel, '#panel-store .store-log [role=option]', ['.store-index', '.store-label', '.store-changes', '.store-time']));
      panel.close();
    });

    test('rows of the Columns menu are as high as rows of a More actions menu', async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator(dispatch)).toBeVisible();
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await exists(panel, '#panel-store .store-columns .column-menu-btn');
      await panel.eval(`(document.querySelector('#panel-store .store-columns .column-menu-btn').click(), true)`);
      await exists(panel, '#panel-store .column-menu-list .more-item');
      const columns = await heights(panel, '#panel-store .column-menu-list .more-item');
      await panel.eval(`(document.querySelector('#panel-store .store-columns .column-menu-btn').click(), document.querySelector('#panel-store .store-pane[tabindex="-1"] button[title="More actions"]').click(), true)`);
      await exists(panel, '#panel-store .more-menu .more-item');
      const more = await heights(panel, '#panel-store .more-menu .more-item');
      expect(new Set([...columns, ...more]).size).toBe(1);
      panel.close();
    });
  });
}
