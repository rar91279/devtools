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
  width: number;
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
    width: box.width,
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

    test('at 280 px the Components field stays usable and Components only stays in sight, with its words only without text', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      const row = ROW('components', '.tree-pane > search-row');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-components [role=treeitem]')`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(document.querySelector('panel-app').style.width = '280px', true)`);
      await expect.poll(async () => (await look(panel, row)).buttons).toEqual(['Collapse all', 'Components only']);
      const words = () => panel.eval<boolean>(`${row}.querySelector('.components-only .switch-word').checkVisibility()`);
      expect([await words(), (await look(panel, row)).field >= 80]).toEqual([true, true]);
      await type(panel, row, 'user');
      await expect.poll(async () => (await look(panel, row)).buttons).toEqual(['Previous match', 'Next match', 'Clear text', 'Components only']);
      const narrow = await look(panel, row);
      expect(narrow.field).toBeGreaterThanOrEqual(80);
      expect(narrow.outside).toBe(0);
      expect(await words()).toBe(false);
      expect(await panel.eval<boolean>(`${row}.querySelector('.search-count-full').checkVisibility()`)).toBe(false);
      await expect.poll(() => panel.eval<string>(`${row}.querySelector('.search-count').title`)).toMatch(/match/);
      panel.close();
    });

    test('at 280 px Framework stays in sight in Resources and Messaging while the filter has text', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      for (const [tab, selector, chips] of [['resources', '.resources-start > search-row', ['Not in use', 'Framework']], ['messaging', '#panel-messages > search-row', ['Framework']]] as const) {
        await panel.eval(`(${PANEL_VM}.activeTab = ${js(tab)}, document.querySelector('panel-app').style.width = '280px', true)`);
        const row = ROW(tab, selector);
        await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 10000 }).toBe(true);
        await type(panel, row, 'user');
        await expect.poll(async () => (await look(panel, row)).buttons).toEqual(['Clear text', 'Use regular expression', ...chips]);
        const narrow = await look(panel, row);
        expect(narrow.field).toBeGreaterThanOrEqual(80);
        expect(narrow.outside).toBe(0);
      }
      panel.close();
    });

    test('Not in use keeps its words while the field has 80 px beside them, and is an icon below that', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${PANEL_VM}.activeTab = 'resources', true)`);
      const row = ROW('resources', '.resources-start > search-row');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-resources [role=treeitem]')`), { timeout: 10000 }).toBe(true);
      const words = () => panel.eval<boolean>(`${row}.querySelector('.switch-word').checkVisibility()`);
      for (const [width, text, shown] of [[420, '', true], [300, '', true], [260, '', false], [420, 'user', true], [340, 'user', false]] as const) {
        await panel.eval(`(document.querySelector('.resources-start').style.width = '${width}px', true)`);
        await type(panel, row, text);
        await expect.poll(async () => (await look(panel, row)).width).toBe(width);
        await expect.poll(words, { message: `${width} px, "${text}"` }).toBe(shown);
        const line = await look(panel, row);
        expect([line.field >= 80, line.outside]).toEqual([true, 0]);
        expect(line.buttons).toContain('Not in use');
      }
      panel.close();
    });

    test('with Track updates on no hidden button leaves a gap in the Components row, with and without text', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      const row = ROW('components', '.tree-pane > search-row');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-components [role=treeitem]')`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${PANEL_VM}.applySetting('updateHighlight', true), document.querySelector('panel-app').style.width = '1200px', true)`);
      await expect.poll(async () => (await look(panel, row)).width).toBeGreaterThan(320);
      const gaps = () => panel.eval<{ names: string[]; gaps: number[]; hidden: number }>(`(() => {
        const all = [...${row}.querySelectorAll('.search-actions button')];
        const boxes = all.map((el) => el.getBoundingClientRect()).sort((a, b) => a.left - b.left);
        return {
          names: all.map((el) => el.getAttribute('aria-label').replace('Expand all', 'Collapse all')).sort(),
          gaps: boxes.slice(1).map((box, i) => Math.round(box.left - boxes[i].right)),
          hidden: all.filter((el) => !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length,
        };
      })()`);
      for (const text of ['', 'user']) {
        await type(panel, row, text);
        await expect.poll(async () => (await gaps()).names).toEqual(['Clear counts', 'Collapse all', 'Components only']);
        const shown = await gaps();
        expect(shown.hidden).toBe(0);
        expect(new Set(shown.gaps).size).toBe(1);
      }
      panel.close();
    });

    test('Ctrl+F reaches the search of the active tab, Escape clears it and then moves to the list', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      const press = (key: string, ctrlKey = false) =>
        panel.eval<boolean>(`!document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: ${js(key)}, ctrlKey: ${ctrlKey}, bubbles: true, cancelable: true }))`);
      for (const [tab, selector, label] of LISTS.filter(([name]) => name !== 'timeline' && name !== 'messaging')) {
        await panel.eval(`(${PANEL_VM}.activeTab = ${js(tab)}, true)`);
        const row = ROW(tab, selector);
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-${tab} :is([role=treeitem], [role=option])')`), { timeout: 10000 }).toBe(true);
        await panel.eval(`(document.activeElement.blur(), true)`);
        expect(await press('f', true)).toBe(true);
        expect(await panel.eval<string | null>(`document.activeElement.getAttribute('aria-label')`)).toBe(label);
        await type(panel, row, 'a');
        await expect.poll(() => panel.eval<boolean>(`!!${row}.querySelector('.search-count')`)).toBe(true);
        expect(await press('Escape')).toBe(true);
        await expect.poll(() => panel.eval<string>(`${row}.querySelector('input').value`)).toBe('');
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-${tab} :is([role=treeitem], [role=option])')`)).toBe(true);
        expect(await press('Escape')).toBe(true);
        await expect.poll(() => panel.eval<string | null>(`document.activeElement.getAttribute('role')`)).toMatch(/^(treeitem|option)$/);
      }
      panel.close();
    });
  });
}

test('i18n keys: the same row at 280 px with "Untranslated only" in it, whole view names, and a focus line in forced colors', async () => {
  const { context, port } = await launchWithDevTools();
  try {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?plugins');
    const panel = await openPanelReady(port, app);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#tab-i18n')`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(${PANEL_VM}.activeTab = 'i18n', true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-i18n #tab-keys')`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(document.querySelector('#panel-i18n #tab-keys').click(), true)`);
    const row = ROW('i18n', '.i18n-keys-pane > search-row');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-i18n .i18n-key')`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(document.querySelector('panel-app').style.width = '280px', true)`);
    expect(await panel.eval<number>(`[...document.querySelectorAll('#panel-i18n .i18n-toolbar [role=tab]')].filter((tab) => tab.getBoundingClientRect().right > tab.closest('.tablist').getBoundingClientRect().right + 0.5).length`)).toBe(0);
    await type(panel, row, 'subtitle');
    await expect.poll(async () => (await look(panel, row)).buttons).toEqual(['Clear text', 'Use regular expression', 'Untranslated only']);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-i18n .i18n-key mark')?.textContent ?? ''`)).toBe('subtitle');
    expect((await look(panel, row)).outside).toBe(0);
    await panel.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    await expect.poll(() => panel.eval<string>(`getComputedStyle(${row}.querySelector('.search-row')).outlineStyle`)).toBe('solid');
    panel.close();
  } finally {
    await context.close();
  }
});
