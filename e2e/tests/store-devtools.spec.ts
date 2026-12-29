import { test, expect, type BrowserContext } from '@playwright/test';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { lineIn } from '../helpers/fixture-line';
import { stable } from '../helpers/stable';
import { SELECTED_PANEL, connect, expectAppSource, frontend, launchWithDevTools, openPanelReady, realKey, type Cdp } from '../helpers/devtools-cdp';

// Unlike the bridged specs, this drives the real chrome.devtools path: devtools.ts injects the hook and
// toggles streaming, and pushed batches travel through the content script and runtime messaging.

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const V1_URL = 'http://localhost:4175/';
const labels = (panel: Cdp) =>
  panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`);

test.describe('Store tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('records live dispatches, also after the page reloads', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('.store-count')).toHaveText('0');
    const panel = await openPanelReady(port, app);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel)).toEqual(['@init']);

    await app.locator('.store-add-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['addItem', '@init']);

    await app.reload();
    await expect(app.locator('.store-count')).toHaveText('0');
    await expect.poll(() => labels(panel), { timeout: 10000 }).toEqual(['@init']);
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['increment', '@init']);
    panel.close();
  });

  test('an action filter that matches nothing leaves no row, says so and Clear filter brings the actions back', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    await expect(app.locator('.store-count')).toHaveText('0');
    const panel = await openPanelReady(port, app);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel)).toEqual(['@init']);
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['increment', '@init']);
    const filter = `document.querySelector('#panel-store input[aria-label="Filter actions"]')`;
    const line = `document.querySelector('#panel-store .store-no-match')`;
    await panel.eval(`(${filter}.value = 'zzz', ${filter}.dispatchEvent(new Event('input')), true)`);
    await expect.poll(() => panel.eval<string>(`${line}?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`)).toBe('No actions match "zzz". Clear filter');
    expect(await labels(panel)).toEqual([]);
    await panel.eval(`(${line}.querySelector('button').click(), true)`);
    await expect.poll(() => labels(panel)).toEqual(['increment', '@init']);
    expect(await panel.eval<[string, boolean, boolean]>(`[${filter}.value, document.activeElement === ${filter}, !!${line}]`)).toEqual(['', true, false]);
    panel.close();
  });

  test('with nothing chosen in Settings, a dispatch from code lists its store-panel.ts frame, which opens Sources', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    const panel = await openPanelReady(port, app);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel)).toEqual(['@init']);

    await app.locator('.store-code-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['addItem', '@init']);
    const frames = `[...document.querySelectorAll('#panel-store [role="region"][aria-label="Dispatched from"] ol.stack-trace li')]`;
    await expect.poll(() => panel.eval<string>(`${frames}[0]?.querySelector('.stack-fn').textContent ?? ''`)).toContain('addFromCode');
    await expect.poll(() => panel.eval<string>(`${frames}[0].querySelector('.link-btn').textContent`)).toBe(`store-panel.ts:${lineIn('aurelia-app/src/components/store-panel.ts', "type: 'addItem', text: 'code'")}`);
    await panel.eval(`(${frames}[0].querySelector('button').click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /store-panel\.ts /);
    devtools.close();
    panel.close();
  });

  for (const v of [
    { name: 'Aurelia 2', url: '', button: '.store-increment-btn', shown: '.store-count', action: 'increment' },
    { name: 'Aurelia 1', url: V1_URL, button: '.add-todo-btn', shown: 'span.store-state', action: 'addTodo' },
  ]) {
    test(`${v.name}: Enter and a double-click on an earlier row leave the page alone, and Show in Timeline waits for a recording`, async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(v.url || baseURL!);
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => labels(panel)).toEqual(['@init']);
      await app.locator(v.button).click();
      await expect.poll(() => labels(panel)).toEqual([v.action, '@init']);
      const shown = await app.locator(v.shown).textContent();
      const timelineButtons = `document.querySelectorAll('#panel-store button[aria-label^="Show in Timeline"]').length`;
      expect(await panel.eval<number>(timelineButtons)).toBe(0);

      const row = (at: number) => `document.querySelectorAll('#panel-store [role=option]')[${at}]`;
      await panel.eval(`(${row(1)}.click(), ${row(1)}.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), ${row(1)}.focus(), true)`);
      await panel.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
      await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
      await expect.poll(() => panel.eval<string[]>(`[${row(1)}.getAttribute('aria-selected'), ${row(1)}.title, ${row(0)}.getAttribute('aria-current')]`)).toEqual(['true', '', 'true']);
      expect(await stable(() => app.locator(v.shown).textContent())).toBe(shown);

      await panel.eval(`(${VM}.timelineTab.setRecording(true), true)`);
      await expect.poll(() => panel.eval<boolean>(`${VM}.timelineTab.recording`)).toBe(true);
      await app.locator(v.button).click();
      await expect.poll(() => labels(panel)).toEqual([v.action, v.action, '@init']);
      await panel.eval(`(${row(0)}.click(), true)`);
      await expect.poll(() => panel.eval<number>(timelineButtons)).toBe(1);
      expect(await panel.eval<string>(`document.querySelector('#panel-store button[aria-label^="Show in Timeline"]').title`)).toBe('Show this action in the Timeline, or the event nearest to it');
      panel.close();
    });
  }

  for (const v of [
    { name: 'Aurelia 2', url: '', button: '.store-increment-btn', shown: '.store-count', action: 'increment', hidden: true },
    { name: 'Aurelia 1', url: V1_URL, button: '.add-todo-btn', shown: 'span.store-state', action: 'addTodo', hidden: false },
  ]) {
    test(`${v.name}: Alt+Enter on an earlier row jumps to its state, and Open file… with Apply brings the exported state back`, async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(v.url || baseURL!);
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => labels(panel)).toEqual(['@init']);
      const before = (await app.locator(v.shown).textContent())!;
      await app.locator(v.button).click();
      await expect.poll(() => labels(panel)).toEqual([v.action, '@init']);
      await expect(app.locator(v.shown)).not.toHaveText(before);
      const after = (await app.locator(v.shown).textContent())!;

      const row = (at: number) => `document.querySelectorAll('#panel-store [role=option]')[${at}]`;
      const attribute = (at: number, name: string) => panel.eval<string | null>(`${row(at)}.getAttribute('${name}')`);
      const button = (text: string) => `[...document.querySelectorAll('#panel-store button')].find((b) => b.textContent.trim() === '${text}')`;
      const choose = async (text: string) => {
        await panel.eval(`(document.querySelector('#panel-store more-menu button[aria-haspopup="menu"]').click(), true)`);
        await expect.poll(() => panel.eval<boolean>(`!!${button(text)}`)).toBe(true);
        await panel.eval(`(${button(text)}.click(), true)`);
      };
      await panel.eval(`(${row(0)}.click(), true)`);
      await expect.poll(() => attribute(0, 'aria-selected')).toBe('true');
      await panel.eval(`(() => {
        window.__saved = null;
        HTMLAnchorElement.prototype.click = function () {
          const name = this.download;
          fetch(this.href).then((r) => r.text()).then((text) => (window.__saved = { name, text }));
        };
        return true;
      })()`);
      await choose('Export');
      await expect.poll(() => panel.eval<string | null>('window.__saved?.name ?? null')).toBe('default-state.json');

      await panel.eval(`(${row(1)}.click(), ${row(1)}.focus(), true)`);
      await expect.poll(() => attribute(1, 'aria-selected')).toBe('true');
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-store .store-jump')?.title ?? ''`)).toBe('Jump to state (Alt+Enter in the list)');
      const enter = { code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13, modifiers: 1 };
      await panel.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...enter });
      await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', ...enter });
      await expect(app.locator(v.shown)).toHaveText(before);
      await expect.poll(() => attribute(1, 'aria-current')).toBe('true');
      expect(await panel.eval<boolean>(`document.activeElement === ${row(1)}`)).toBe(true);

      await choose('Import…');
      const field = `document.querySelector('#store-import-input')`;
      await expect.poll(() => panel.eval<boolean>(`!!${field}`)).toBe(true);
      await panel.eval(`(() => {
        const input = document.querySelector('#store-import input[type=file]');
        const data = new DataTransfer();
        data.items.add(new File([window.__saved.text], window.__saved.name, { type: 'application/json' }));
        input.files = data.files;
        input.dispatchEvent(new Event('change', { bubbles: true }));
        return true;
      })()`);
      await expect.poll(() => panel.eval<boolean>(`${field}.value === window.__saved.text`)).toBe(true);
      const applyOff = () => panel.eval<string[]>(`[${button('Apply')}.getAttribute('aria-disabled') ?? 'on', document.querySelector('#store-import-hidden')?.textContent ?? '']`);
      if (v.hidden) {
        await expect.poll(applyOff).toEqual(['true', 'Some values were hidden when this was saved. Replace [hidden] first.']);
        await panel.eval(`(${field}.value = ${field}.value.replaceAll('[hidden]', 'fixture-token'), ${field}.dispatchEvent(new Event('input', { bubbles: true })), true)`);
      }
      await expect.poll(applyOff).toEqual(['on', '']);
      await panel.eval(`(${button('Apply')}.click(), true)`);
      await expect(app.locator(v.shown)).toHaveText(after);
      await expect.poll(async () => (await labels(panel))[0]).toBe('@import');
      panel.close();
    });
  }

  test('Record where they come from in the Dispatched from section turns the setting on, and the next dispatch lists its store-panel.ts frame', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    const panel = await openPanelReady(port, app);
    await panel.eval(`(${VM}.applySetting('recordOrigins', false), ${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel)).toEqual(['@init']);
    const region = `document.querySelector('#panel-store [role="region"][aria-label="Dispatched from"]')`;
    const selectNewest = () => panel.eval(`(document.querySelector('#panel-store [role="option"]').click(), true)`);

    await app.locator('.store-add-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['addItem', '@init']);
    await selectNewest();
    await expect.poll(() => panel.eval<string>(`${region}?.querySelector('.origin-note')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`)).toBe('Record where they come from');
    await panel.eval(`([...${region}.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Record where they come from').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${region}.querySelector('.origin-note')?.textContent.trim() ?? ''`)).toBe('Origin not recorded · Dispatch again to record it');
    expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.recordOrigins')`)).toBe('true');

    await app.locator('.store-code-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['addItem', 'addItem', '@init']);
    await selectNewest();
    await expect.poll(() => panel.eval<string>(`${region}.querySelector('ol.stack-trace li .stack-fn')?.textContent ?? ''`)).toContain('addFromCode');
    panel.close();
  });

  test('editing count on the current row sets the page state, and Jump to the previous row undoes it', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    const panel = await openPanelReady(port, app);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel)).toEqual(['@init']);
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['increment', '@init']);

    await panel.eval(`(() => { const row = [...document.querySelectorAll('#panel-store .property-row')].find((r) => r.querySelector('.property-name').textContent === 'count'); row.querySelector('.property-value.editable').click(); return true; })()`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-store .property-editor')`)).toBe(true);
    await panel.eval(`(() => { const input = document.querySelector('#panel-store .property-editor'); input.value = '5'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
    await expect(app.locator('.store-count')).toHaveText('5');
    await expect.poll(() => labels(panel)).toEqual(['@edit count', 'increment', '@init']);
    expect(await panel.eval<string | null>(`document.querySelector('#panel-store [role="option"][aria-selected="true"]').getAttribute('aria-current')`)).toBe('true');

    await panel.eval(`(document.querySelectorAll('#panel-store [role="option"]')[1].click(), true)`);
    await panel.eval(`(document.querySelector('#panel-store .store-jump').click(), true)`);
    await expect(app.locator('.store-count')).toHaveText('1');
    panel.close();
  });

  test('Export downloads the state from the DevTools panel', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(baseURL!);
    const panel = await openPanelReady(port, app);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel)).toEqual(['@init']);
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['increment', '@init']);

    const downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'au-devtools-download-'));
    const { webSocketDebuggerUrl } = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
    const browser = await connect(webSocketDebuggerUrl);
    await browser.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads, eventsEnabled: true });
    const names: string[] = [];
    browser.on('Browser.downloadWillBegin', (event) => names.push(event.suggestedFilename));
    await panel.eval(`(document.querySelector('#panel-store more-menu button[aria-haspopup="menu"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-store [role="menuitem"]')`)).toBe(true);
    await panel.eval(`([...document.querySelectorAll('#panel-store [role="menuitem"]')].find((b) => b.textContent.trim() === 'Export').click(), true)`);
    await expect.poll(() => names).toEqual(['default-state.json']);
    const file = path.join(downloads, 'default-state.json');
    await expect.poll(() => fs.existsSync(file)).toBe(true);
    await expect.poll(() => fs.readFileSync(file, 'utf8')).toContain('"count": 1');
    fs.rmSync(downloads, { recursive: true, force: true });
    browser.close();
    panel.close();
  });

  for (const [fixture, url, key] of [
    ['v2', '', 'count'],
    ['v1', 'http://localhost:4175/', 'filter'],
  ] as const) {
    test(`Filter state leaves the ${key} row and the status bar counts the actions (${fixture})`, async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => labels(panel), { timeout: 10000 }).toEqual(['@init']);
      expect(await panel.eval<string[]>(`[...document.querySelectorAll('footer[aria-label="Status"] .status-item')].map((item) => item.textContent.trim())`)).toEqual(['0 actions']);
      await panel.eval(`(() => { const input = document.querySelector('#panel-store input[aria-label="Filter state"]'); input.value = '${key}'; input.dispatchEvent(new Event('input')); return true; })()`);
      const names = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-find ~ property-list .property-name')].map((el) => el.textContent)`);
      await expect.poll(names).toEqual([key]);
      expect(await panel.eval<string>(`document.querySelector('#panel-store .store-find .search-count').textContent.trim()`)).toBe('1 match');
      panel.close();
    });
  }

  test('past the 8 MB budget the oldest state is not kept, and a change over 1 MB is not compared', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/?bigstate`);
    await expect(app.locator('.store-big-btn')).toBeVisible();
    const panel = await openPanelReady(port, app);
    // The hook attaches to the store on the Store tab's first read, so dispatches before it would show as one @attached row
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel), { timeout: 10000 }).toEqual(['@init']);
    // Three dispatches in one page task, so no panel read in between holds the first big state the page then drops
    await app.evaluate(() => { for (let n = 0; n < 3; n++) document.querySelector<HTMLButtonElement>('.store-big-btn')!.click(); });
    await expect.poll(() => labels(panel), { timeout: 10000 }).toHaveLength(4);
    expect(await labels(panel)).toEqual(['addBlob', 'addBlob', 'addBlob', '@init']);

    await panel.eval(`(document.querySelectorAll('#panel-store [role=option]')[2].click(), true)`);
    await expect.poll(() => panel.eval<string | null>(`document.querySelector('#panel-store .store-state-not-kept')?.textContent.trim() ?? null`)).toBe(
      'State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first.'
    );
    await panel.eval(`(() => { const h = document.querySelector('#panel-store [aria-label=Changes] .section-header'); if (h.getAttribute('aria-expanded') === 'false') h.click(); return true; })()`);
    await expect.poll(() => panel.eval<string | null>(`document.querySelector('#panel-store .store-changes-note')?.textContent.trim() ?? null`)).toBe('Too large to compare (over 1 MB).');
    panel.close();
  });

  test('a 50 000-row state opens group by group down to one item, and find reaches it', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/?bigstate`);
    await expect(app.locator('.store-big-list-btn')).toBeVisible();
    const panel = await openPanelReady(port, app);
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    await expect.poll(() => labels(panel), { timeout: 10000 }).toEqual(['@init']);
    await app.locator('.store-big-list-btn').click();
    await expect.poll(() => labels(panel), { timeout: 10000 }).toEqual(['addRows', '@init']);

    const ROWS = `[...document.querySelectorAll('#panel-store .store-find ~ property-list .property-row')]`;
    const names = () => panel.eval<string[]>(`${ROWS}.map((row) => row.querySelector('.property-name').textContent.trim())`);
    const open = (name: string) => panel.eval(`(${ROWS}.find((row) => row.querySelector('.property-name').textContent.trim() === ${JSON.stringify(name)}).querySelector('.disclosure').click(), true)`);
    await expect.poll(names).toEqual(['count', 'items', 'auth', 'rows']);
    await open('rows');
    await expect.poll(names).toEqual(['count', 'items', 'auth', 'rows', '[0 … 9999]', '[10000 … 19999]', '[20000 … 29999]', '[30000 … 39999]', '[40000 … 49999]']);
    await open('[40000 … 49999]');
    await expect.poll(async () => (await names()).length).toBe(109);
    await open('[49900 … 49999]');
    await expect.poll(async () => (await names()).slice(-2)).toEqual(['49998', '49999']);
    await open('49999');
    await expect.poll(async () => (await names()).slice(-3)).toEqual(['49999', 'id', 'name']);

    await panel.eval(`(() => { const input = document.querySelector('#panel-store input[aria-label="Filter state"]'); input.value = 'row 49999'; input.dispatchEvent(new Event('input')); return true; })()`);
    await expect.poll(names).toEqual(['rows', '[40000 … 49999]', '[49900 … 49999]', '49999', 'name']);
    expect(await panel.eval<string>(`document.querySelector('#panel-store .store-find .search-count').textContent.trim()`)).toBe('1 match');
    panel.close();
  });

  const PAUSE = `document.querySelector('#panel-store .store-pause')`;
  /** The panel's page evals run in order, so once this no-op answers, the Pause setting it sent before has reached the page */
  const pageEvalsDone = (panel: Cdp) => panel.eval<boolean>(`new Promise((resolve) => chrome.devtools.inspectedWindow.eval('0', () => resolve(true)))`);
  /** A real Ctrl+E on the tab itself, until the button reads `next` */
  const pressPause = (panel: Cdp, tab: string, button: string, next: string) =>
    realKey(panel, 'KeyE', 'e', 2, { target: `document.querySelector('${tab}')`, effect: async () => (await panel.eval<string>(`${button}.textContent.trim()`)) === next });
  for (const [fixture, url, button, action] of [
    ['v2', '', '.store-increment-btn', 'increment'],
    ['v1', 'http://localhost:4175/', '.add-todo-btn', 'addTodo'],
  ] as const) {
    test(`Pause skips actions until Resume (${fixture})`, async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => labels(panel), { timeout: 10000 }).toEqual(['@init']);
      await pressPause(panel, '#tab-store', PAUSE, 'Resume');
      await expect.poll(() => panel.eval<string>(`${PAUSE}.textContent.trim() + ' ' + ${PAUSE}.getAttribute('aria-pressed')`)).toBe('Resume true');
      await pageEvalsDone(panel);
      // dispatched: on Linux a real click gives the window focus to the page, and the panel cannot take it back for the next key
      await app.locator(button).dispatchEvent('click');
      await app.locator(button).dispatchEvent('click');
      await pressPause(panel, '#tab-store', PAUSE, 'Pause');
      await expect.poll(() => panel.eval<string>(`${PAUSE}.textContent.trim()`)).toBe('Pause');
      await pageEvalsDone(panel);
      await app.locator(button).dispatchEvent('click');
      await expect.poll(() => labels(panel)).toEqual([action, '@init']);
      await panel.eval(`(document.querySelector('footer[aria-label="Status"] button[aria-label="Refresh store state"]').click(), true)`);
      expect(await stable(() => labels(panel))).toEqual([action, '@init']);
      panel.close();
    });

    test(`Ctrl+E pauses and resumes the messages (${fixture})`, async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || baseURL!);
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${VM}.activeTab = 'messaging', document.querySelector('#tab-messages').click(), true)`);
      const pause = `[...document.querySelectorAll('#panel-messages button')].find((b) => /^(Pause|Resume)$/.test(b.textContent.trim()))`;
      await pressPause(panel, '#tab-messaging', pause, 'Resume');
      await expect.poll(() => panel.eval<string>(`${pause}.getAttribute('aria-pressed')`)).toBe('true');
      await pressPause(panel, '#tab-messaging', pause, 'Pause');
      await expect.poll(() => panel.eval<string>(`${pause}.getAttribute('aria-pressed')`)).toBe('false');
      panel.close();
    });
  }
});
