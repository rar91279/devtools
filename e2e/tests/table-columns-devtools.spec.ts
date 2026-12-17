import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Resizable and hideable columns in real DevTools: a mouse drag and arrow keys change one column in the header and every row,
// the Columns button and a header right-click hide columns, and widths and hidden columns survive reopening DevTools

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const HANDLE = (scope: string, label: string) => `document.querySelector(${js(`${scope} [role="separator"][aria-label="${label} column width"]`)})`;
const MENU_ITEM = (name: string) => `[...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].find((i) => i.textContent.trim() === ${js(name)})`;
const TL_HEADER = `document.querySelector('#panel-timeline .timeline-header')`;
const TL_ROW = `document.querySelector('#panel-timeline .timeline-row:not(.timeline-header)')`;
const SV_HEADER = `document.querySelector('#panel-services .services-columns')`;

type Box = { x: number; y: number; w: number; h: number };
const box = (panel: Cdp, expr: string) =>
  panel.eval<Box>(`(() => { const r = (${expr}).getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })()`);
const width = (panel: Cdp, expr: string) => panel.eval<number>(`Math.round((${expr}).getBoundingClientRect().width)`);
const shown = (panel: Cdp, expr: string) => panel.eval<boolean>(`getComputedStyle(${expr}).display !== 'none'`);

async function drag(panel: Cdp, handle: string, dx: number): Promise<void> {
  await panel.eval(`((${handle}).scrollIntoViewIfNeeded(), true)`);
  const r = await box(panel, handle);
  const y = r.y + r.h / 2;
  const x = r.x + r.w / 2;
  const mouse = (type: string, at: number) => panel.send('Input.dispatchMouseEvent', { type, x: at, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
  await mouse('mouseMoved', x);
  await mouse('mousePressed', x);
  await mouse('mouseMoved', x + dx / 2);
  await mouse('mouseMoved', x + dx);
  await mouse('mouseReleased', x + dx);
}

async function rightClick(panel: Cdp, target: string): Promise<void> {
  await panel.eval(`((${target}).scrollIntoViewIfNeeded(), true)`);
  const r = await box(panel, target);
  const at = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
  await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
  await panel.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...at, button: 'right', buttons: 2, clickCount: 1 });
  await panel.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at, button: 'right', buttons: 0, clickCount: 1 });
}

async function press(panel: Cdp, key: string, keyCode: number): Promise<void> {
  await panel.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: key, key, windowsVirtualKeyCode: keyCode });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', code: key, key, windowsVirtualKeyCode: keyCode });
}

async function pick(panel: Cdp, name: string): Promise<void> {
  await expect.poll(() => panel.eval<boolean>(`!!${MENU_ITEM(name)}`)).toBe(true);
  await panel.eval(`(${MENU_ITEM(name)}.click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!document.querySelector('[role="menu"]')`)).toBe(true);
}

/** Each visible cell ends before the next one starts */
const overlaps = (panel: Cdp, row: string) => panel.eval<number>(`(() => {
  const cells = [...(${row}).children].filter((c) => c.tagName === 'SPAN' && getComputedStyle(c).display !== 'none').map((c) => c.getBoundingClientRect());
  return cells.slice(1).filter((c, i) => c.left < cells[i].right - 1).length;
})()`);

async function openTimeline(page: Page, port: string, url: string, record: boolean): Promise<Cdp> {
  await page.goto(url);
  await expect(page.locator('counter').first()).toBeVisible();
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
  await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
  if (record) {
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    for (let i = 0; i < 3; i++) await page.locator('counter .increment, counter button').first().click();
    await expect.poll(() => panel.eval<boolean>(`!!${TL_ROW}`), { timeout: 10000 }).toBe(true);
  }
  return panel;
}

test.describe('Table columns in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`Timeline columns resize, hide, survive reopening and reset on ${name}`, async () => {
      const first = context.pages()[0] ?? (await context.newPage());
      let panel = await openTimeline(first, port, url, true);
      const type = HANDLE('#panel-timeline', 'Type');
      const before = await width(panel, `${TL_HEADER}.querySelector('.timeline-tag')`);
      await drag(panel, type, 40);
      await expect.poll(() => width(panel, `${TL_HEADER}.querySelector('.timeline-tag')`)).toBe(before + 40);
      expect(await width(panel, `${TL_ROW}.querySelector('.timeline-tag')`)).toBe(before + 40);
      expect(await panel.eval<string>(`${type}.getAttribute('aria-valuenow')`)).toBe(String(before + 40));
      expect(await overlaps(panel, TL_HEADER)).toBe(0);
      expect(await overlaps(panel, TL_ROW)).toBe(0);

      const component = HANDLE('#panel-timeline', 'Component');
      const wide = await width(panel, `${TL_HEADER}.querySelector('.timeline-component')`);
      await panel.eval(`(${component}.focus(), true)`);
      await press(panel, 'ArrowLeft', 37);
      await press(panel, 'ArrowLeft', 37);
      await expect.poll(() => width(panel, `${TL_ROW}.querySelector('.timeline-component')`)).toBe(wide + 16);

      await rightClick(panel, `${TL_HEADER}.querySelector('.timeline-title')`);
      await expect.poll(() => panel.eval<string | null>(`${MENU_ITEM('Event')}?.getAttribute('aria-disabled') ?? null`)).toBe('true');
      await pick(panel, 'Duration');
      await expect.poll(() => shown(panel, `${TL_HEADER}.querySelector('.timeline-duration')`)).toBe(false);
      expect(await panel.eval<number>(`[...document.querySelectorAll('#panel-timeline .timeline-row .timeline-duration')].filter((c) => getComputedStyle(c).display !== 'none').length`)).toBe(0);
      panel.close();

      // closing the tab closes its DevTools; the new tab opens a fresh DevTools window
      const second = await context.newPage();
      await first.close();
      panel = await openTimeline(second, port, url, false);
      await expect.poll(() => width(panel, `${TL_HEADER}.querySelector('.timeline-tag')`)).toBe(before + 40);
      expect(await shown(panel, `${TL_HEADER}.querySelector('.timeline-duration')`)).toBe(false);

      await panel.eval(`(${TL_HEADER}.querySelector('.column-menu-btn').click(), true)`);
      await pick(panel, 'Reset columns');
      await expect.poll(() => width(panel, `${TL_HEADER}.querySelector('.timeline-tag')`)).toBe(before);
      expect(await shown(panel, `${TL_HEADER}.querySelector('.timeline-duration')`)).toBe(true);
      await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label') ?? ''`)).toBe('Columns');

      await panel.eval(`(document.querySelector('panel-app').style.width = '400px', true)`);
      await expect.poll(() => overlaps(panel, TL_HEADER)).toBe(0);
      panel.close();
    });

    test(`Services columns hide from a right-click and resize on ${name}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${VM}.activeTab = 'services', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${SV_HEADER}`), { timeout: 15000 }).toBe(true);

      const created = HANDLE('#panel-services', 'Created');
      const row = `document.querySelector('#services-list [role=option]')`;
      const before = await width(panel, `${row}.querySelector('.services-marker')`);
      await drag(panel, created, -30);
      await expect.poll(() => width(panel, `${row}.querySelector('.services-marker')`)).toBe(before + 30);
      expect(await width(panel, `${SV_HEADER}.querySelector('.services-marker')`)).toBe(before + 30);

      await rightClick(panel, `${SV_HEADER}.querySelector('.services-name')`);
      await pick(panel, 'Lifetime');
      await expect.poll(() => shown(panel, `${SV_HEADER}.querySelector('.services-lifetime')`)).toBe(false);
      expect(await panel.eval<number>(`[...document.querySelectorAll('#services-list .services-lifetime')].filter((c) => getComputedStyle(c).display !== 'none').length`)).toBe(0);
      expect(await overlaps(panel, row)).toBe(0);
      panel.close();
    });
  }

  test('Profiler ranked, waterfall and compare columns, and the Memory table, on Aurelia 2', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'profiler', true)`);
    const record = `document.querySelector('#panel-profiler .record-btn')`;
    await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
    await panel.eval(`(${record}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('true');
    for (let i = 0; i < 3; i++) await app.locator('counter .increment').first().click();
    await panel.eval(`(${record}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${record}.getAttribute('aria-pressed')`)).toBe('false');

    const nameHandle = HANDLE('#panel-profiler .wf-ruler', 'Name');
    await expect.poll(() => panel.eval<boolean>(`!!${nameHandle}`), { timeout: 10000 }).toBe(true);
    const wfName = `document.querySelector('#panel-profiler .wf-row .wf-name')`;
    const wfBefore = await width(panel, wfName);
    await drag(panel, nameHandle, 50);
    await expect.poll(() => width(panel, wfName)).toBe(wfBefore + 50);
    expect(await panel.eval<boolean>(`!document.querySelector('#panel-profiler .wf-ruler .column-menu-btn')`)).toBe(true);

    await panel.eval(`(document.querySelector('#panel-profiler [data-icon=ranked]').click(), true)`);
    const head = `document.querySelector('#panel-profiler .ranked-head')`;
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#profiler-ranked-list [role=option]')`), { timeout: 10000 }).toBe(true);
    const own = `document.querySelector('#profiler-ranked-list [role=option] .ranked-own')`;
    const ownBefore = await width(panel, own);
    await drag(panel, HANDLE('#panel-profiler .ranked-head', 'Own time'), -24);
    await expect.poll(() => width(panel, own)).toBe(ownBefore + 24);
    await rightClick(panel, `${head}.firstElementChild`);
    await pick(panel, 'Waiting');
    const requestsLeft = () => panel.eval<number>(`Math.round(document.querySelector('#profiler-ranked-list [role=option] .ranked-requests').getBoundingClientRect().left - document.querySelector('#panel-profiler .ranked-head .ranked-requests').getBoundingClientRect().left)`);
    await expect.poll(() => panel.eval<string>(`getComputedStyle(document.querySelector('#profiler-ranked-list [role=option] .ranked-waiting')).visibility`)).toBe('hidden');
    expect(await requestsLeft()).toBe(0);

    await panel.eval(`(() => {
      const tab = ${VM}.profilerTab;
      const text = JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: new Date().toISOString(), page: tab.page, profile: tab.profile });
      tab.compareFile(new File([text], 'before.json'));
      return true;
    })()`);
    const thead = `document.querySelector('#panel-profiler .profiler-compare-table thead')`;
    await expect.poll(() => panel.eval<boolean>(`!!${thead}`), { timeout: 10000 }).toBe(true);
    const step = `${thead}.querySelector('.pc-step')`;
    const stepBefore = await width(panel, step);
    await drag(panel, HANDLE('#panel-profiler .profiler-compare-table', 'Step'), -60);
    await expect.poll(() => width(panel, step)).toBe(stepBefore + 60);
    await rightClick(panel, `${thead}.querySelector('th')`);
    await pick(panel, 'Before');
    await expect.poll(() => shown(panel, `${thead}.querySelector('.pc-before')`)).toBe(false);

    await panel.eval(`(${VM}.activeTab = 'memory', true)`);
    const take = `[...document.querySelectorAll('#panel-memory button')].find((b) => b.textContent.trim() === 'Take snapshot')`;
    await expect.poll(() => panel.eval<boolean>(`!!${take}`)).toBe(true);
    await panel.eval(`(${take}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-memory .memory-table')`), { timeout: 15000 }).toBe(true);
    const measure = `document.querySelector('#panel-memory .memory-table thead .memory-measure')`;
    const measureBefore = await width(panel, measure);
    await drag(panel, HANDLE('#panel-memory .memory-table', 'Measure'), 60);
    await expect.poll(() => width(panel, measure)).toBe(measureBefore + 60);
    await panel.eval(`(${measure}.querySelector('.column-menu-btn').click(), true)`);
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((i) => i.textContent.trim())`)).toEqual(['Measure', 'Change', 'Reset columns']);
    await pick(panel, 'Change');
    await expect.poll(() => shown(panel, `document.querySelector('#panel-memory .memory-table thead .memory-change')`)).toBe(false);
    panel.close();
  });
});
