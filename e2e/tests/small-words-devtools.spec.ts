import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openInternals, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Small words of the inspector (twoWay, event, getter) share the baseline of their row, and a row of one line is 20 px high

const js = JSON.stringify;
const PANEL = '#panel-components inspector-view';
const TREE_ROW = `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'counter')`;

interface Row { text: string; height: number; shift: number; event: boolean; small: boolean }

/** `shift` is the largest distance in px between the text baselines of one row, read from an empty box put into each text for a moment */
const rowsOf = (panel: Cdp, row: string, texts = row) => panel.eval<Row[]>(`(() => {
  const baseline = (el) => {
    const probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0';
    el.prepend(probe);
    const y = probe.getBoundingClientRect().bottom;
    probe.remove();
    return y;
  };
  return [...document.querySelectorAll(${js(`${PANEL} ${row}`)})].map((el) => {
    const holder = el.matches(${js(texts)}) ? el : el.querySelector(${js(texts)});
    const words = [...holder.children].filter((c) => c.textContent.trim() && !c.matches('.open-actions, .row-action, .row-menu') && c.checkVisibility());
    const lines = words.map(baseline);
    return {
      text: words.map((c) => c.textContent.trim()).join(' '),
      height: Math.round(el.getBoundingClientRect().height * 10) / 10,
      shift: Math.max(...lines) - Math.min(...lines),
      event: !!el.querySelector('.open-actions'),
      small: words.some((c) => getComputedStyle(c).fontSize === '11px'),
    };
  });
})()`);

test.describe('Small words of the inspector in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [version, url] of [['2', 'http://localhost:4192/'], ['1', 'http://localhost:4175/']]) {
    test(`stand on the line of their row, and every row is 20 px high on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await panel.eval(`(document.querySelector('panel-app').style.width = '1200px', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${TREE_ROW}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${TREE_ROW}.querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('${PANEL}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe('counter');
      await panel.eval(openInternals(PANEL));

      for (const section of ['computed', 'reactivity', 'template']) {
        const header = `document.querySelector(${js(`${PANEL} [data-section="${section}"]`)})`;
        await expect.poll(() => panel.eval<boolean>(`!!${header}`), { timeout: 10000, message: section }).toBe(true);
        await panel.eval(`(${header}.getAttribute('aria-expanded') !== 'true' && ${header}.click(), true)`);
      }

      for (const [row, texts] of [['.property-row'], ['.computed-row .property-row'], ['.flow-head'], ['.binding-row', '.binding-head']]) {
        await expect.poll(async () => (await rowsOf(panel, row, texts)).some((r) => r.small), { timeout: 10000, message: row }).toBe(true);
        const rows = await rowsOf(panel, row, texts);
        expect(rows.filter((r) => r.height !== 20 || r.shift > 0.5)).toEqual([]);
        if (row === '.binding-row') expect([...new Set(rows.map((r) => r.event))].sort()).toEqual([false, true]);
      }
      panel.close();
    });
  }
});
