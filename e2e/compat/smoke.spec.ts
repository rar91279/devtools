import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Smoke set against the Aurelia 2 release prepare.ts installed: one test per check, so the report reads as a result list.

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const INSPECTOR = '#panel-components inspector-view';
const NAMES = `[...document.querySelectorAll('#component-tree [role=treeitem] .node-name')].map((n) => n.textContent.trim())`;
const ROW = (name: string) => `[...document.querySelectorAll('#component-tree [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const PROPERTY = (name: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name').textContent === ${js(name)})`;
const TIMELINE_TITLES = `[...document.querySelectorAll('#panel-timeline [role=option] .timeline-title')].map((t) => t.textContent.trim())`;
const installed = () => JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'aurelia-app-compat', 'node_modules', 'aurelia', 'package.json'), 'utf8')).version;

test.describe('Aurelia 2 compat smoke', () => {
  let context: BrowserContext;
  let port: string;
  let app: Page;
  let panel: Cdp;

  test.beforeEach(async ({ baseURL }) => {
    test.info().annotations.push({ type: 'aurelia', description: installed() });
    ({ context, port } = await launchWithDevTools());
    app = context.pages()[0] ?? (await context.newPage());
    const errors: string[] = [];
    app.on('pageerror', (error) => errors.push(error.message));
    app.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    await app.goto(baseURL!);
    await expect(app.locator('user-card').first()).toBeVisible().catch(() => {
      throw new Error(`The fixture app did not start on aurelia ${installed()}: ${errors.join(' | ') || 'no page error'}`);
    });
    panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(NAMES), { timeout: 15000 }).toContain('user-card');
  });

  test.afterEach(async () => {
    if (panel && test.info().status !== test.info().expectedStatus) {
      await test.info().attach('panel text', { body: (await panel.eval<string>('document.body.innerText')) ?? '', contentType: 'text/plain' });
    }
    panel?.close();
    await context.close();
  });

  const startTimeline = async () => {
    await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
  };

  test('tree lists user-card', async () => {
    expect(await panel.eval<string[]>(NAMES)).toContain('app');
  });

  test('inspector edits users[0].name', async () => {
    await panel.eval(`(${ROW('app')}.querySelector('.node-name').click(), true)`);
    for (const name of ['users', '0']) {
      await expect.poll(() => panel.eval<boolean>(`!!${PROPERTY(name)}`)).toBe(true);
      await panel.eval(`(${PROPERTY(name)}.querySelector('.disclosure').click(), true)`);
    }
    await expect.poll(() => panel.eval<boolean>(`!!${PROPERTY('name')}`)).toBe(true);
    await panel.eval(`(${PROPERTY('name')}.querySelector('.property-value').click(), true)`);
    await panel.eval(`(() => { const e = document.querySelector(${js(`${INSPECTOR} .property-editor`)}); e.value = 'Ann'; e.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
    await expect(app.locator('user-card .user-name').first()).toHaveText('Ann');
  });

  test('Timeline records a navigation', async () => {
    await startTimeline();
    await app.evaluate(() => ([...document.querySelectorAll('a')].find((a) => a.textContent!.trim() === 'User 1') as HTMLAnchorElement).click());
    await expect.poll(() => panel.eval<string[]>(TIMELINE_TITLES)).toContain('Navigated to /users/1');
  });

  test('Store records an action', async () => {
    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    const labels = `[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(labels)).toContain('@init');
    await app.evaluate(() => (document.querySelector('.store-add-btn') as HTMLButtonElement).click());
    await expect.poll(() => panel.eval<string[]>(labels)).toContain('addItem');
  });

  test('Profiler lists an activity after a click', async () => {
    await panel.eval(`(${VM}.activeTab = 'profiler', true)`);
    const record = `document.querySelector('#panel-profiler .record-btn')`;
    await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
    await panel.eval(`(${record}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${record}.textContent.trim()`)).toBe('Stop');
    await app.evaluate(() => (document.querySelector('button.increment-btn') as HTMLButtonElement).click());
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler [role=status]').textContent`)).toMatch(/[1-9]\d* activit/);
    await panel.eval(`(${record}.click(), true)`);
    const first = `document.querySelector('#panel-profiler [role=listbox][aria-label="Activities"] [role=option]:not(#profiler-activity-all)')`;
    await expect.poll(() => panel.eval<string | null>(`${first}?.getAttribute('aria-label') ?? null`)).toMatch(/^click → increment\(\), /);
  });

  test('Timeline shows an Aurelia warning in the Warnings layer', async () => {
    await startTimeline();
    await app.evaluate(() => (document.querySelector('button.warn-btn') as HTMLButtonElement).click());
    await expect.poll(() => panel.eval<string[]>(TIMELINE_TITLES)).toContainEqual(expect.stringContaining('Fixture warning'));
  });
});
