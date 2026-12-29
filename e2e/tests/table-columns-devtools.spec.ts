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
  expect(await panel.eval<boolean>(`document.elementFromPoint(${x}, ${y}) === (${handle})`)).toBe(true);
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

/** The smallest space in px between a divider line and the header texts next to it; negative when a line crosses a text */
const dividerSpace = (panel: Cdp, header: string) => panel.eval<number>(`(() => {
  const root = ${header};
  const texts = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent.trim() || node.parentElement.closest('column-menu') || !node.parentElement.checkVisibility({ checkVisibilityCSS: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    texts.push(range.getBoundingClientRect());
  }
  const lines = [...root.querySelectorAll('[role=separator]')].filter((s) => s.checkVisibility({ checkVisibilityCSS: true })).map((s) => { const r = s.getBoundingClientRect(); return r.x + r.width / 2; });
  if (!lines.length || !texts.length) return -1000;
  return Math.min(...lines.flatMap((x) => texts.map((t) => ((t.left + t.right) / 2 > x ? t.left - x - 1 : x - t.right))));
})()`);
const expectDividerSpace = (panel: Cdp, header: string) => expect.poll(() => dividerSpace(panel, header), { message: `divider space in ${header}` }).toBeGreaterThanOrEqual(4.5);

/** Pixels between the left edges of a header cell and the row cell under it */
const startShift = (panel: Cdp, headerCell: string, rowCell: string) => panel.eval<number>(`Math.abs((${headerCell}).getBoundingClientRect().left - (${rowCell}).getBoundingClientRect().left)`);

interface ListCase { scope: string; header: string; cell: string; rowCell?: string; row: string; handle: string; dx: number; hide: string; hidden: string }

/** Drags one header edge, checks the header and the first row cell grew together, then hides a column from a header right-click */
async function resizeAndHide(panel: Cdp, c: ListCase): Promise<void> {
  const header = `document.querySelector(${js(`${c.scope} ${c.header}`)})`;
  await expect.poll(() => panel.eval<boolean>(`!!${header}`), { timeout: 10000 }).toBe(true);
  const rowCell = `(${c.row}).querySelector(${js(c.rowCell ?? c.cell)})`;
  await expectDividerSpace(panel, header);
  expect(await startShift(panel, `${header}.querySelector(${js(c.cell)})`, rowCell)).toBeLessThanOrEqual(1);
  const before = await width(panel, rowCell);
  // the drag starts from the header cell, so a default width that differs from the row's would move the row by more or less than dx
  expect(await width(panel, `${header}.querySelector(${js(c.cell)})`)).toBe(before);
  await drag(panel, HANDLE(`${c.scope} ${c.header}`, c.handle), c.dx);
  // fractional ch widths round either way by one pixel
  await expect.poll(async () => Math.abs((await width(panel, rowCell)) - before - Math.abs(c.dx)) <= 1).toBe(true);
  expect(await width(panel, `${header}.querySelector(${js(c.cell)})`)).toBe(await width(panel, rowCell));
  await rightClick(panel, `${header}.firstElementChild`);
  await pick(panel, c.hide);
  await expect.poll(() => panel.eval<number>(`[...document.querySelectorAll(${js(`${c.scope} ${c.hidden}`)})].filter((el) => getComputedStyle(el).display !== 'none').length`)).toBe(0);
}

async function openTimeline(page: Page, port: string, url: string, record: boolean): Promise<Cdp> {
  await page.goto(url);
  await expect(page.locator('counter').first()).toBeVisible();
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
  await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
  if (record) {
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.configureTimeline?.()?.recording)).toBe(true);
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
      await expectDividerSpace(panel, TL_HEADER);
      for (const cell of ['.timeline-time', '.timeline-tag', '.timeline-duration', '.timeline-component']) expect(await startShift(panel, `${TL_HEADER}.querySelector('${cell}')`, `${TL_ROW}.querySelector('${cell}')`)).toBeLessThanOrEqual(1);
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
      await expect.poll(() => panel.eval<string | null>(`${MENU_ITEM('Name')}?.getAttribute('aria-disabled') ?? null`)).toBe('true');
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

    test(`Store, Messaging and Router history columns resize, hide, survive reopening and reset on ${name}`, async () => {
      test.setTimeout(90000);
      const first = context.pages()[0] ?? (await context.newPage());
      await first.goto(url);
      await expect(first.locator('counter').first()).toBeVisible();
      if (name === 'Aurelia 1') {
        await first.locator('a.nav-about').click();
        await expect(first.locator('message-log')).toBeVisible();
      }
      let panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 15000 }).toBe(true);

      await panel.eval(`(${VM}.activeTab = 'messaging', true)`);
      await expect.poll(() => first.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getMessageLog?.(0)?.recording)).toBe(true);
      await first.locator('counter button.increment, counter .increment').first().click();
      const message = `document.querySelector('#panel-messages .messaging-log [role=option]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${message}`), { timeout: 10000 }).toBe(true);
      await resizeAndHide(panel, { scope: '#panel-messages', header: '.messaging-message-columns', cell: '.timeline-time', row: message, handle: 'Time', dx: 30, hide: 'Received by', hidden: '.messaging-delivered' });

      await panel.eval(`(${VM}.messagingTab.subTab = 'subscribers', true)`);
      const channel = `[...document.querySelectorAll('#panel-messaging [role=treeitem]')].find((r) => /, [1-9][0-9]* subscribers?/.test(r.getAttribute('aria-label') ?? ''))`;
      await expect.poll(() => panel.eval<boolean>(`!!${channel}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${channel}.click(), true)`);
      const listener = `document.querySelector('#panel-messaging .messaging-listeners [role=option]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${listener}`), { timeout: 10000 }).toBe(true);
      // the column reads Owner only when a subscriber of the picked name has one, else it shows subscribe sites
      const ownerColumn = () => panel.eval<{ header: string; owned: boolean }>(`({
        header: document.querySelector('#panel-messaging .messaging-listener-columns .messaging-owner [aria-hidden="true"]').textContent.trim(),
        owned: [...document.querySelectorAll('#panel-messaging .messaging-listeners .messaging-owner')].some((c) => c.textContent.trim().startsWith('<')),
      })`);
      // the header and the rows can be rendered one after the other
      await expect.poll(async () => { const { header, owned } = await ownerColumn(); return header === (owned ? 'Owner' : 'Subscribed at'); }).toBe(true);
      await resizeAndHide(panel, { scope: '#panel-messaging .messaging-subscriber-detail', header: '.messaging-listener-columns', cell: '.messaging-kinds', row: listener, handle: 'Kind', dx: -30, hide: (await ownerColumn()).header, hidden: '.messaging-owner' });

      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      const action = `document.querySelector('#panel-store .store-log [role=option]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${action} && !!document.querySelector('#panel-store .store-columns')`), { timeout: 10000 }).toBe(true);
      await resizeAndHide(panel, { scope: '#panel-store', header: '.store-columns', cell: '.store-col-time', rowCell: '.store-time', row: action, handle: 'Time', dx: -30, hide: 'Changes', hidden: '.store-changes' });

      await first.locator('a.nav-user').click();
      await panel.eval(`(${VM}.activeTab = 'router', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#tab-history')`)).toBe(true);
      await panel.eval(`(document.querySelector('#tab-history').click(), true)`);
      const navigation = `document.querySelector('#panel-history [role=option]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${navigation}`), { timeout: 10000 }).toBe(true);
      await resizeAndHide(panel, { scope: '#panel-history', header: '.router-history-columns', cell: '.timeline-time', row: navigation, handle: 'Time', dx: 30, hide: 'Details', hidden: '.history-extra' });
      panel.close();

      const second = await context.newPage();
      await first.close();
      await second.goto(url);
      await expect(second.locator('counter').first()).toBeVisible();
      panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 15000 }).toBe(true);
      const kept = (scope: string) => panel.eval<string>(`(() => { const el = document.querySelector(${js(scope)}); return el ? el.getAttribute('style') + ' ' + el.className : ''; })()`);
      await expect.poll(() => kept('#panel-messages')).toMatch(/--col-time: \d+px.*col-hidden-delivered/);
      await expect.poll(() => kept('#panel-messaging .messaging-subscriber-detail')).toMatch(/--col-kind: \d+px.*col-hidden-owner/);
      await expect.poll(() => kept('#panel-history')).toMatch(/--col-time: \d+px.*col-hidden-extra/);
      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-store .store-columns')`), { timeout: 10000 }).toBe(true);
      expect(await kept('#panel-store .store-pane')).toMatch(/--col-time: \d+px.*col-hidden-changes/);
      await panel.eval(`(document.querySelector('#panel-store .store-columns .column-menu-btn').click(), true)`);
      await pick(panel, 'Reset columns');
      await expect.poll(() => kept('#panel-store .store-pane')).not.toMatch(/--col-|col-hidden/);
      expect(await shown(panel, `document.querySelector('#panel-store .store-log .store-changes')`)).toBe(true);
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
      await expect.poll(() => panel.eval<boolean>(`!!${row}`)).toBe(true);
      await expectDividerSpace(panel, SV_HEADER);
      for (const cell of ['.services-lifetime', '.services-marker']) expect(await startShift(panel, `${SV_HEADER}.querySelector('${cell}')`, `${row}.querySelector('${cell}')`)).toBeLessThanOrEqual(1);
      // a list of 250 px, as in a docked DevTools of about 720 px: the Registration column gives way, not the name
      const list = `${SV_HEADER}.closest('.services-start')`;
      await panel.eval(`(${list}.style.width = '250px', true)`);
      await expect.poll(() => width(panel, list)).toBe(250);
      for (const line of [SV_HEADER, row]) expect(await width(panel, `${line}.querySelector('.services-name')`)).toBeGreaterThanOrEqual(75);
      for (const cell of ['.services-lifetime', '.services-marker']) expect(await startShift(panel, `${SV_HEADER}.querySelector('${cell}')`, `${row}.querySelector('${cell}')`)).toBeLessThanOrEqual(1);
      expect(await overlaps(panel, row)).toBe(0);
      await panel.eval(`(${list}.style.width = '', true)`);

      const before = await width(panel, `${row}.querySelector('.services-marker')`);
      await drag(panel, created, -30);
      await expect.poll(() => width(panel, `${row}.querySelector('.services-marker')`)).toBe(before + 30);
      expect(await width(panel, `${SV_HEADER}.querySelector('.services-marker')`)).toBe(before + 30);

      await rightClick(panel, `${SV_HEADER}.querySelector('.services-name')`);
      await pick(panel, 'Registration');
      await expect.poll(() => shown(panel, `${SV_HEADER}.querySelector('.services-lifetime')`)).toBe(false);
      expect(await panel.eval<number>(`[...document.querySelectorAll('#services-list .services-lifetime')].filter((c) => getComputedStyle(c).display !== 'none').length`)).toBe(0);
      expect(await overlaps(panel, row)).toBe(0);
      panel.close();
    });
  }

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`Resources: the In use column keeps clear of its divider, starts where its counts do and resizes on ${name}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${VM}.activeTab = 'resources', true)`);
      const header = `document.querySelector('#panel-resources .resources-columns')`;
      const headerCell = `${header}.querySelector('.resources-count')`;
      const count = `[...document.querySelectorAll('#panel-resources [role=treeitem] .resources-count')].find((c) => c.textContent.trim())`;
      await expect.poll(() => panel.eval<boolean>(`!!${header} && !!${count}`), { timeout: 15000 }).toBe(true);
      expect(await panel.eval<string>(`${headerCell}.textContent.trim()`)).toBe('In use');
      await expectDividerSpace(panel, header);
      expect(await startShift(panel, headerCell, count)).toBeLessThanOrEqual(1);
      const before = await width(panel, count);
      await drag(panel, HANDLE('#panel-resources', 'In use'), -30);
      await expect.poll(async () => Math.abs((await width(panel, count)) - before - 30) <= 1).toBe(true);
      expect(await startShift(panel, headerCell, count)).toBeLessThanOrEqual(1);
      await rightClick(panel, `${header}.querySelector('.resources-name')`);
      await pick(panel, 'In use');
      await expect.poll(() => shown(panel, headerCell)).toBe(false);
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
    await expect.poll(() => panel.eval<boolean>(`(() => { const s = document.querySelector('#panel-profiler .profiler-main .split'); return !!s && s.classList.contains(s.parentElement.getBoundingClientRect().width < 720 ? 'horizontal' : 'vertical'); })()`)).toBe(true);
    await expectDividerSpace(panel, `document.querySelector('#panel-profiler .wf-ruler')`);
    const wfBefore = await width(panel, wfName);
    await drag(panel, nameHandle, 50);
    await expect.poll(() => width(panel, wfName)).toBe(wfBefore + 50);
    expect(await panel.eval<boolean>(`!document.querySelector('#panel-profiler .wf-ruler .column-menu-btn')`)).toBe(true);

    await panel.eval(`(document.querySelector('#panel-profiler [data-icon=ranked]').click(), true)`);
    const head = `document.querySelector('#panel-profiler .ranked-head')`;
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#profiler-ranked-list [role=option]')`), { timeout: 10000 }).toBe(true);
    const own = `document.querySelector('#profiler-ranked-list [role=option] .ranked-own')`;
    await expectDividerSpace(panel, head);
    const ownBefore = await width(panel, own);
    await drag(panel, HANDLE('#panel-profiler .ranked-head', 'Own time'), -24);
    await expect.poll(() => width(panel, own)).toBe(ownBefore + 24);
    await rightClick(panel, `${head}.firstElementChild`);
    await pick(panel, 'Waiting');
    const requestsLeft = () => panel.eval<number>(`Math.round(document.querySelector('#profiler-ranked-list [role=option] .ranked-requests').getBoundingClientRect().left - document.querySelector('#panel-profiler .ranked-head .ranked-requests').getBoundingClientRect().left)`);
    await expect.poll(() => panel.eval<string>(`getComputedStyle(document.querySelector('#profiler-ranked-list [role=option] .ranked-waiting')).display`)).toBe('none');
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
    await expectDividerSpace(panel, thead);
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
    // the page summary arrives after the table and pushes it down, so a drag before it presses where the handle was
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-memory .memory-summary')`), { timeout: 15000 }).toBe(true);
    const measure = `document.querySelector('#panel-memory .memory-table thead .memory-measure')`;
    await expectDividerSpace(panel, `document.querySelector('#panel-memory .memory-table thead')`);
    const measureBefore = await width(panel, measure);
    await drag(panel, HANDLE('#panel-memory .memory-table', 'Measure'), 60);
    await expect.poll(() => width(panel, measure)).toBe(measureBefore + 60);
    await panel.eval(`(document.querySelector('#panel-memory .memory-table caption .column-menu-btn').click(), true)`);
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('[role="menu"] [role^="menuitem"]')].map((i) => i.textContent.trim())`)).toEqual(['Measure', 'Change', 'Reset columns']);
    await pick(panel, 'Change');
    await expect.poll(() => shown(panel, `document.querySelector('#panel-memory .memory-table thead .memory-change')`)).toBe(false);
    panel.close();
  });

  const I18N_CASES: Array<[string, string, (app: Page, panel: Cdp) => Promise<void>]> = [
    ['Aurelia 2', 'http://localhost:4192/?plugins', (app) => app.locator('.nav-forms').click()],
    ['Aurelia 1', 'http://localhost:4175/plugin-demo?plugin', (_app, panel) => panel.eval(`([...document.querySelectorAll('#panel-i18n button')].find((b) => b.textContent.trim() === 'Re-translate page').click(), true)`)],
  ];
  const I18N_KEYS = `document.querySelector('#panel-i18n .i18n-keys-table thead')`;
  const I18N_MISSING = `document.querySelector('#panel-i18n .i18n-missing-table thead')`;
  const KEYS_HEADERS = `[...${I18N_KEYS}.querySelectorAll('th')].map((th) => th.textContent.trim())`;
  const i18nView = (panel: Cdp, view: string) => panel.eval(`(document.querySelector('#panel-i18n #tab-${view}').click(), true)`);
  const i18nButton = (panel: Cdp, label: string) => panel.eval(`([...document.querySelectorAll('#panel-i18n button')].find((b) => b.textContent.trim() === ${js(label)}).click(), true)`);

  async function openI18n(page: Page, port: string, url: string): Promise<Cdp> {
    await page.goto(url);
    await expect(page.locator('.plugins-on')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && ${VM}.barTabs.some((t) => t.id === 'i18n')`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'i18n', true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${I18N_KEYS}`), { timeout: 10000 }).toBe(true);
    // a lazily loading backend has only the active locale until the page switches, so de is loaded by switching to it
    await panel.eval(`(() => { const s = document.querySelector('#panel-i18n .i18n-locale select'); s.value = 'de'; s.dispatchEvent(new Event('change')); return true; })()`);
    await expect.poll(() => panel.eval<boolean>(`!!${VM}.i18nTab?.snapshot?.loaded.includes('de')`), { timeout: 10000 }).toBe(true);
    return panel;
  }

  for (const [name, url, produce] of I18N_CASES) {
    test(`i18n Keys and Missing columns resize, hide, survive reopening and reset on ${name}`, async () => {
      const first = context.pages()[0] ?? (await context.newPage());
      let panel = await openI18n(first, port, url);
      const keyCell = `${I18N_KEYS}.querySelector('.i18n-key-cell')`;
      // the locale columns reflow once their texts arrive, so the start width is read once it holds
      let keyBefore = -1;
      await expect.poll(async () => keyBefore === (keyBefore = await width(panel, keyCell)), { intervals: [500] }).toBe(true);
      await expectDividerSpace(panel, I18N_KEYS);
      await drag(panel, HANDLE('#panel-i18n .i18n-keys-table', 'Key'), 40);
      await expect.poll(() => width(panel, keyCell)).toBeGreaterThanOrEqual(keyBefore + 39);
      const keyWidth = await panel.eval<string>(`${HANDLE('#panel-i18n .i18n-keys-table', 'Key')}.getAttribute('aria-valuenow')`);
      expect(await panel.eval<string[]>(KEYS_HEADERS)).toEqual(['Key', 'en', 'de', 'Untranslated in']);
      await rightClick(panel, keyCell);
      await pick(panel, 'de');
      await expect.poll(() => panel.eval<string[]>(KEYS_HEADERS)).toEqual(['Key', 'en', 'Untranslated in']);

      await i18nView(panel, 'missing');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-i18n .i18n-missing-empty')`), { timeout: 10000 }).toBe(true);
      await i18nButton(panel, 'Record');
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-i18n .record-btn').getAttribute('aria-pressed')`)).toBe('true');
      await produce(first, panel);
      await expect.poll(() => panel.eval<boolean>(`!!${I18N_MISSING}`), { timeout: 10000 }).toBe(true);
      await expectDividerSpace(panel, I18N_MISSING);
      await drag(panel, HANDLE('#panel-i18n .i18n-missing-table', 'Key'), 40);
      const missingWidth = await panel.eval<string>(`${HANDLE('#panel-i18n .i18n-missing-table', 'Key')}.getAttribute('aria-valuenow')`);
      await rightClick(panel, `${I18N_MISSING}.querySelector('.i18n-key-cell')`);
      await pick(panel, 'Kind');
      await expect.poll(() => panel.eval<number>(`[...document.querySelectorAll('#panel-i18n .i18n-missing-table .i18n-kind-cell')].filter((c) => getComputedStyle(c).display !== 'none').length`)).toBe(0);
      await i18nButton(panel, 'Stop');
      panel.close();

      // closing the tab closes its DevTools; the new tab opens a fresh DevTools window
      const second = await context.newPage();
      await first.close();
      panel = await openI18n(second, port, url);
      await expect.poll(() => panel.eval<string[]>(KEYS_HEADERS)).toEqual(['Key', 'en', 'Untranslated in']);
      expect(await panel.eval<string>(`document.querySelector('#panel-i18n .i18n-keys-body').getAttribute('style')`)).toContain(`--col-key: ${keyWidth}px`);
      const missingBody = `document.querySelector('#panel-i18n .i18n-missing-body')`;
      expect(await panel.eval<string>(`${missingBody}.getAttribute('style')`)).toContain(`--col-key: ${missingWidth}px`);
      expect(await panel.eval<boolean>(`${missingBody}.classList.contains('col-hidden-kind')`)).toBe(true);

      await panel.eval(`(document.querySelector('#panel-i18n .i18n-keys-table caption .column-menu-btn').click(), true)`);
      await pick(panel, 'Reset columns');
      await expect.poll(() => panel.eval<string[]>(KEYS_HEADERS)).toEqual(['Key', 'en', 'de', 'Untranslated in']);
      expect(await panel.eval<string>(`document.querySelector('#panel-i18n .i18n-keys-body').getAttribute('style') ?? ''`)).not.toContain('--col-key');
      panel.close();
    });
  }

  // the button's right edge, the header row and the right edge of the last shown header text
  const i18nPlace = (panel: Cdp, table: string) => panel.eval<{ rowRight: number; buttonRight: number; buttonLeft: number; textRight: number; overlapsRow: boolean }>(`(() => {
    const t = document.querySelector('#panel-i18n ${table}');
    const row = t.querySelector('thead tr').getBoundingClientRect();
    const button = t.querySelector('caption .column-menu-btn').getBoundingClientRect();
    const texts = [...t.querySelectorAll('thead th')].filter((th) => getComputedStyle(th).display !== 'none').map((th) => {
      const range = document.createRange();
      range.selectNodeContents(th.firstChild);
      return range.getBoundingClientRect().right;
    });
    return { rowRight: row.right, buttonRight: button.right, buttonLeft: button.left, textRight: Math.max(...texts), overlapsRow: button.top < row.bottom && button.bottom > row.top };
  })()`);
  async function expectPlace(panel: Cdp, table: string): Promise<void> {
    const place = await i18nPlace(panel, table);
    expect(Math.abs(place.rowRight - place.buttonRight)).toBeLessThanOrEqual(8);
    expect(place.overlapsRow).toBe(true);
    expect(place.buttonLeft).toBeGreaterThan(place.textRight);
    // What the mouse really hits there: a header cell once lay over the button
    expect(await panel.eval<boolean>(`(() => { const b = document.querySelector('#panel-i18n ${table} caption .column-menu-btn'); const r = b.getBoundingClientRect(); return b.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })()`)).toBe(true);
  }

  for (const [name, url, produce] of I18N_CASES) {
    test(`i18n Place: the Keys and Missing Columns buttons sit at the right end of the header row, also with columns hidden, on ${name}`, async () => {
      const page = context.pages()[0] ?? (await context.newPage());
      const panel = await openI18n(page, port, url);
      await expect.poll(() => panel.eval<string[]>(KEYS_HEADERS)).toEqual(['Key', 'en', 'de', 'Untranslated in']);
      await expectPlace(panel, '.i18n-keys-table');
      await rightClick(panel, `${I18N_KEYS}.querySelector('.i18n-key-cell')`);
      await pick(panel, 'de');
      await expect.poll(() => panel.eval<string[]>(KEYS_HEADERS)).toEqual(['Key', 'en', 'Untranslated in']);
      await expectPlace(panel, '.i18n-keys-table');

      await i18nView(panel, 'missing');
      await i18nButton(panel, 'Record');
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-i18n .record-btn').getAttribute('aria-pressed')`)).toBe('true');
      await produce(page, panel);
      await expect.poll(() => panel.eval<boolean>(`!!${I18N_MISSING}`), { timeout: 10000 }).toBe(true);
      await expectPlace(panel, '.i18n-missing-table');
      await rightClick(panel, `${I18N_MISSING}.querySelector('.i18n-key-cell')`);
      await pick(panel, 'Count');
      await expect.poll(() => shown(panel, `${I18N_MISSING}.querySelector('.i18n-count-cell')`)).toBe(false);
      await expectPlace(panel, '.i18n-missing-table');
      await i18nButton(panel, 'Stop');

      await panel.eval(`(document.querySelector('#panel-i18n .i18n-missing-table caption .column-menu-btn').click(), true)`);
      await pick(panel, 'Reset columns');
      await i18nView(panel, 'keys');
      const columnsButton = `document.querySelector('#panel-i18n .i18n-keys-table caption .column-menu-btn')`;
      const listed = `[...document.querySelectorAll('#panel-i18n .column-menu-list .column-menu-item')].map((item) => item.textContent.trim())`;
      for (const [width, entries] of [['900px', ['Key', 'en', 'de']], ['400px', ['Key', 'en', 'de', 'Untranslated in']]] as const) {
        await panel.eval(`(document.querySelector('#panel-i18n .i18n-keys').style.width = '${width}', ${columnsButton}.click(), true)`);
        await expect.poll(() => panel.eval<string[]>(listed)).toEqual([...entries]);
        await panel.eval(`(${columnsButton}.click(), true)`);
        await expect.poll(() => panel.eval<string[]>(listed)).toEqual([]);
      }
      await panel.eval(`(document.querySelector('#panel-i18n .i18n-keys').style.width = '', ${columnsButton}.click(), true)`);
      await pick(panel, 'Reset columns');
      await expect.poll(() => panel.eval<string[]>(KEYS_HEADERS)).toEqual(['Key', 'en', 'de', 'Untranslated in']);
      panel.close();
    });
  }
});
