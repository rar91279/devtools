import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady, PANEL_VM, type Cdp } from '../helpers/devtools-cdp';

const js = JSON.stringify;

const LISTS: [tab: string, row: string, first: string, text: string][] = [
  ['components', '.tree-pane > search-row', 'Find component', 'user'],
  ['services', '.services-start > search-row', 'Filter services', 'a'],
  ['resources', '.resources-start > search-row', 'Filter resources', 'a'],
  ['store', '.store-head > search-row', 'Filter actions', 'init'],
  ['router', '.router-pane > search-row', 'Find route', 'user'],
  ['timeline', '.timeline-pane > search-row', 'Filter events', 'click'],
  ['messaging', '#panel-messages > search-row', 'Filter messages', 'a'],
];

const ROW = (tab: string, row: string) => `document.querySelector(${js(`#panel-${tab} ${row}`)})`;

const type = (panel: Cdp, row: string, text: string) =>
  panel.eval(`(() => { const input = ${row}.querySelector('input'); input.focus(); input.value = ${js(text)}; input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);

interface Look {
  height: number;
  widthLeft: number;
  border: string;
  line: string;
  buttons: string[];
  outside: number;
  field: number;
}

const look = (panel: Cdp, row: string) => panel.eval<Look>(`(() => {
  const host = ${row};
  const line = host.querySelector('.search-row');
  const input = host.querySelector('input');
  const box = line.getBoundingClientRect();
  const parts = [...line.querySelectorAll('input, button, .search-count')].filter((el) => el.checkVisibility());
  return {
    height: box.height,
    widthLeft: Math.round(host.parentElement.clientWidth - box.width),
    border: getComputedStyle(input).borderTopWidth,
    line: getComputedStyle(line).borderBottomColor,
    buttons: parts.filter((el) => el.tagName === 'BUTTON').map((el) => el.getAttribute('aria-label') ?? el.textContent.trim()),
    outside: parts.filter((el) => el.getBoundingClientRect().right > box.right + 0.5).length,
    field: input.getBoundingClientRect().width,
  };
})()`);

for (const [name, url] of [['Aurelia 1', 'http://localhost:4175/'], ['Aurelia 2', '']] as const) {
  test.describe(`Search row (${name})`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('every list starts with the same borderless row, shows the count in it while there is text, and Clear text empties it', async ({ baseURL }) => {
      test.setTimeout(90_000);
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      for (const [tab, selector, label, text] of LISTS) {
        await panel.eval(`(${PANEL_VM}.activeTab = ${js(tab)}, true)`);
        const row = ROW(tab, selector);
        await expect.poll(() => panel.eval<string | null>(`${row}?.querySelector('input').getAttribute('aria-label') ?? null`), { timeout: 10000 }).toBe(label);
        const empty = await look(panel, row);
        expect(empty).toMatchObject({ height: 26, widthLeft: 0, border: '0px', outside: 0 });
        expect(empty.buttons).not.toContain('Clear text');
        await type(panel, row, text);
        await expect.poll(() => panel.eval<string>(`${row}.querySelector('.search-count')?.textContent ?? ''`)).toMatch(/^(\d+ match(es)?|No matches)$/);
        const full = await look(panel, row);
        expect(full.buttons).toContain('Clear text');
        expect([full.outside, full.line === empty.line]).toEqual([0, false]);
        expect(await panel.eval<string>(`document.querySelector('footer[aria-label="Status"]').textContent`)).not.toContain('match');
        await panel.eval(`(${row}.querySelector('[aria-label="Clear text"]').click(), true)`);
        await expect.poll(() => panel.eval<string>(`${row}.querySelector('input').value`)).toBe('');
        expect(await panel.eval<string | null>(`document.activeElement.getAttribute('aria-label')`)).toBe(label);
      }
      panel.close();
    });

    test('at 280 px the Components field stays usable and Components only stays in sight while it is on', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      const row = ROW('components', '.tree-pane > search-row');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-components [role=treeitem]')`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(document.querySelector('panel-app').style.width = '280px', true)`);
      await expect.poll(async () => (await look(panel, row)).buttons).toEqual(['Components only', 'Collapse all']);
      await type(panel, row, 'user');
      await expect.poll(async () => (await look(panel, row)).buttons).toEqual(['Previous match', 'Next match', 'Clear text']);
      const off = await look(panel, row);
      expect(off.field).toBeGreaterThanOrEqual(100);
      expect(off.outside).toBe(0);
      await panel.eval(`(${row}.querySelector('.components-only').click(), true)`);
      await expect.poll(async () => (await look(panel, row)).buttons).toEqual(['Previous match', 'Next match', 'Clear text', 'Components only']);
      expect((await look(panel, row)).field).toBeGreaterThanOrEqual(90);
      panel.close();
    });
  });
}
