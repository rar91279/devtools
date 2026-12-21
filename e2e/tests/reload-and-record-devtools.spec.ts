import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// inspectedWindow.reload({ injectedScript }) only exists in real DevTools, so this cannot run on the bridged panel.

const V1_URL = 'http://localhost:4175/';
const js = JSON.stringify;
const showTab = (panel: Cdp, tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${js(tab)}).click(), true)`);
const options = (panel: Cdp) => panel.eval<string[]>(`[...document.querySelectorAll('#panel-timeline [role=option]')].map((o) => o.textContent.replace(/\\s+/g, ' ').trim())`);
const recordPressed = (panel: Cdp) => panel.eval<string>(`document.querySelector('#panel-timeline .record-btn').getAttribute('aria-pressed')`);
const reloadButton = (panel: Cdp) => panel.eval(`(document.querySelector('#panel-timeline button[aria-label="Reload and record"]').click(), true)`);

async function press(cdp: Cdp, modifiers: number, code: string, key: string, keyCode: number) {
  for (const type of ['rawKeyDown', 'keyUp']) await cdp.send('Input.dispatchKeyEvent', { type, modifiers, code, key, windowsVirtualKeyCode: keyCode });
}

test.describe('Reload and record in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function openTimeline(url: string): Promise<Cdp> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await showTab(panel, 'Timeline');
    await expect.poll(() => recordPressed(panel)).toBe('false');
    return panel;
  }

  test('Aurelia 2: records the first navigation without pressing Record', async ({ baseURL }) => {
    const panel = await openTimeline(`${baseURL}/users/2`);
    await reloadButton(panel);
    await expect.poll(async () => (await options(panel)).join('\n'), { timeout: 15000 }).toMatch(/Navigation Navigated to \//);
    const rows = await options(panel);
    expect(rows.join('\n')).not.toMatch(/Navigating to/);
    expect(rows.filter((row) => row.includes('Page loaded at'))).toHaveLength(0);
    expect(rows.filter((row) => /Lifecycle/.test(row))).toHaveLength(0);
    expect(await recordPressed(panel)).toBe('true');
    expect(await context.pages()[0].evaluate(() => Object.getOwnPropertyDescriptor(Node.prototype, '$au'))).toBeUndefined();

    await showTab(panel, 'Store');
    const labels = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`);
    await expect.poll(async () => (await labels()).at(-1), { timeout: 10000 }).toBeTruthy();
    expect((await labels()).at(-1)).not.toBe('@attached');
    panel.close();
  });

  test('Ctrl+Shift+E reloads and records and DevTools stays on the Aurelia panel', async ({ baseURL }) => {
    const panel = await openTimeline(`${baseURL}/`);
    await panel.eval(`(document.querySelector('#panel-timeline .record-btn').focus(), true)`);
    await press(panel, 2 | 8, 'KeyE', 'E', 69);
    await expect.poll(async () => (await options(panel)).join('\n'), { timeout: 15000 }).toMatch(/Navigation Navigated to \//);
    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();
    panel.close();
  });

  test('Aurelia 2: Reload and profile records the app start in the first activity', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await showTab(panel, 'Profiler');
    await panel.eval(`(document.querySelector('#panel-profiler button[aria-label="Reload and profile"]').click(), true)`);
    const record = `document.querySelector('#panel-profiler .record-btn')`;
    await expect.poll(() => panel.eval<string>(`${record}.textContent.trim()`)).toBe('Stop');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler [role=status]').textContent`), { timeout: 15000 }).toMatch(/Recording… \d+ s, [1-9]\d* activit/);
    await app.waitForTimeout(300);
    await panel.eval(`(${record}.click(), true)`);
    const first = `document.querySelector('#panel-profiler [role=listbox][aria-label="Activities"] [role=option]')`;
    await expect.poll(() => panel.eval<string | null>(`${first}?.getAttribute('aria-label') ?? null`), { timeout: 10000 }).toBeTruthy();
    await panel.eval(`(${first}.click(), true)`);
    const rows = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-profiler [role=tree] [role=treeitem]')].map((r) => r.getAttribute('aria-label'))`);
    await expect.poll(async () => (await rows()).join('\n')).toMatch(/^app activate, /m);
    expect((await rows()).join('\n')).toMatch(/^Navigation to \/, /m);
    expect(await panel.eval<string>(`${first}.getAttribute('aria-label')`)).toMatch(/^app activate, /);
    expect(await app.evaluate(() => Object.getOwnPropertyDescriptor(Node.prototype, '$au'))).toBeUndefined();
    panel.close();
  });

  test('Aurelia 2: Ranked adds up the user-card instances of the app start and filters by name', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await showTab(panel, 'Profiler');
    await panel.eval(`(document.querySelector('#panel-profiler button[aria-label="Reload and profile"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler [role=status]').textContent`), { timeout: 15000 }).toMatch(/Recording… \d+ s, [1-9]\d* activit/);
    await app.waitForTimeout(300);
    await panel.eval(`(document.querySelector('#panel-profiler .record-btn').click(), true)`);
    const first = `document.querySelector('#panel-profiler [role=listbox][aria-label="Activities"] [role=option]')`;
    await expect.poll(() => panel.eval<string | null>(`${first}?.getAttribute('aria-label') ?? null`), { timeout: 10000 }).toMatch(/^app activate, /);
    await panel.eval(`(${first}.click(), true)`);
    await panel.eval(`([...document.querySelectorAll('#panel-profiler .profiler-views button')].find((b) => b.textContent.trim() === 'Ranked').click(), true)`);
    const box = `[...document.querySelectorAll('#panel-profiler .profiler-toolbar button[aria-pressed]')].find((b) => b.textContent.trim() === 'Group by component')`;
    await expect.poll(() => panel.eval<boolean>(`!!${box}`)).toBe(true);
    await panel.eval(`(${box}.click(), true)`);
    const names = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-profiler [role=listbox][aria-label="Ranked components"] [role=option]')].map((o) => o.getAttribute('aria-label'))`);
    await expect.poll(async () => (await names()).find((n) => n.startsWith('user-card, ')) ?? '').toMatch(/^user-card, \d+ instances, /);
    const count = Number((await names()).find((n) => n.startsWith('user-card, '))!.match(/^user-card, (\d+) instances/)![1]);
    expect(count).toBeGreaterThanOrEqual(2);

    await panel.eval(`(() => { const input = document.querySelector('#panel-profiler input[aria-label="Filter components"]'); input.value = 'user'; input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
    await expect.poll(async () => (await names()).every((n) => n.startsWith('user-'))).toBe(true);
    expect((await names()).length).toBeGreaterThan(0);
    panel.close();
  });

  test('Aurelia 1: Reload and profile records the app start in the first activity', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(V1_URL);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await showTab(panel, 'Profiler');
    await panel.eval(`(document.querySelector('#panel-profiler button[aria-label="Reload and profile"]').click(), true)`);
    const record = `document.querySelector('#panel-profiler .record-btn')`;
    await expect.poll(() => panel.eval<string>(`${record}.textContent.trim()`)).toBe('Stop');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler [role=status]').textContent`), { timeout: 15000 }).toMatch(/Recording… \d+ s, [1-9]\d* activit/);
    await app.waitForTimeout(300);
    await panel.eval(`(${record}.click(), true)`);
    const first = `document.querySelector('#panel-profiler [role=listbox][aria-label="Activities"] [role=option]')`;
    await expect.poll(() => panel.eval<string | null>(`${first}?.getAttribute('aria-label') ?? null`), { timeout: 10000 }).toBeTruthy();
    // the router composes the start page before the root binds, so the activity takes the start page's name
    const label = await panel.eval<string>(`${first}.getAttribute('aria-label')`);
    test.info().annotations.push({ type: 'app start activity', description: label });
    expect(label).toMatch(/^home-page attach, <?[\d.]+ ms/);
    await panel.eval(`(${first}.click(), true)`);
    const rows = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-profiler [role=tree] [role=treeitem]')].map((r) => r.getAttribute('aria-label'))`);
    await expect.poll(async () => (await rows()).join('\n')).toMatch(/^app attach, /m);
    const compiles = (await rows()).filter((row) => row.includes('template compiled, ')).length;
    const detail = `[...document.querySelectorAll('#panel-profiler .profiler-detail-heading, #panel-profiler .profiler-detail-meta')].map((e) => e.textContent.trim()).join(' · ')`;
    const details: string[] = [];
    for (let i = 0; i < compiles; i++) {
      await panel.eval(`([...document.querySelectorAll('#panel-profiler [role=tree] [role=treeitem]')].filter((el) => el.getAttribute('aria-label').includes('template compiled, '))[${i}].click(), true)`);
      await expect.poll(() => panel.eval<string>(detail)).toContain('template compiled');
      details.push(await panel.eval<string>(detail));
    }
    test.info().annotations.push({ type: 'compile rows', description: details.join(' | ') });
    expect(details.some((detail) => detail.startsWith('app template compiled · '))).toBe(true);
    expect(await app.evaluate(() => Object.getOwnPropertyDescriptor(Node.prototype, 'aurelia'))).toBeUndefined();
    panel.close();
  });

  test('Aurelia 1: Reload and profile shows the start page router hook', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}?starthook`);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await showTab(panel, 'Profiler');
    await panel.eval(`(document.querySelector('#panel-profiler button[aria-label="Reload and profile"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler [role=status]').textContent`), { timeout: 15000 }).toMatch(/Recording… \d+ s, [1-9]\d* activit/);
    await app.waitForTimeout(300);
    await panel.eval(`(document.querySelector('#panel-profiler .record-btn').click(), true)`);
    const first = `document.querySelector('#panel-profiler [role=listbox][aria-label="Activities"] [role=option]')`;
    await expect.poll(() => panel.eval<string | null>(`${first}?.getAttribute('aria-label') ?? null`), { timeout: 10000 }).toBeTruthy();
    await panel.eval(`(${first}.click(), true)`);
    const rows = () => panel.eval<string[]>(`[...document.querySelectorAll('#panel-profiler [role=tree] [role=treeitem]')].map((r) => r.getAttribute('aria-label'))`);
    await expect.poll(async () => (await rows()).join('\n')).toMatch(/^app attach, /m);
    expect((await rows()).join('\n')).toMatch(/^home-page canActivate\(\), /m);
    panel.close();
  });

  test('Aurelia 1: records the initial route without pressing Record', async () => {
    const panel = await openTimeline(V1_URL);
    await reloadButton(panel);
    await expect.poll(async () => (await options(panel)).join('\n'), { timeout: 15000 }).toMatch(/Navigation Page loaded at \//);
    expect(await recordPressed(panel)).toBe('true');
    panel.close();
  });
});
