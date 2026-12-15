import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { SELECTED_PANEL, expectAppSource, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The Resources tab in real DevTools: listResources goes through inspectedWindow.eval and Open in sources runs inspect()

const PROD_URL = 'http://localhost:4174';
const V1_URL = 'http://localhost:4175/';
const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const LABELS = `[...document.querySelectorAll('#panel-resources [role="treeitem"]')].map((el) => el.getAttribute('aria-label'))`;
const ITEM = (start: string) => `[...document.querySelectorAll('#panel-resources [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${js(start)}))`;
const USED_IN = `[...document.querySelectorAll('#panel-resources .resources-used-list li')].map((li) => li.textContent.replace(/\\s+/g, ' ').trim())`;
const USED_LINK = (name: string) => `[...document.querySelectorAll('#panel-resources .resources-used-link')].find((b) => b.textContent.trim() === ${js(name)})`;
const SELECTED_COMPONENT = `document.querySelector('#panel-components [role=treeitem][aria-selected="true"] .node-name')?.textContent.trim()`;
const TABS = `[...document.querySelectorAll('[role="tablist"] [role="tab"]')].map((t) => t.id.replace('tab-', ''))`;

async function openApp(context: BrowserContext, url: string, ready: string): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator(ready).first()).toBeVisible();
  return app;
}

// A value converter's Used in names the routed page that uses it; its link selects that page in Components
async function expectConverterUsedIn(panel: Cdp): Promise<void> {
  await panel.eval(`(${ITEM('probeLocale,')}.click(), true)`);
  await expect.poll(() => panel.eval<string[]>(USED_IN)).toEqual(['home-page · 1']);
  expect(await panel.eval<string>(`document.querySelector('#panel-resources .resources-used-note').textContent.trim()`)).toBe('Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted.');
  await panel.eval(`(${USED_LINK('home-page')}.click(), true)`);
  await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
  await expect.poll(() => panel.eval<string>(SELECTED_COMPONENT), { timeout: 10000 }).toBe('home-page');
}

const TAB_STATE = `document.querySelector('#panel-resources .resources-start')?.querySelector('.empty, state-notice')?.textContent.trim() ?? ''`;
const HOOK_ROW = (name: string) => `(() => { const list = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.listResources?.(); return list?.error ?? JSON.stringify(list?.rows?.filter((r) => r.name === ${js(name)}) ?? null); })()`;

async function openResources(port: string, waitFor: string, app?: Page): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await panel.eval(`(${VM}.activeTab = 'resources', true)`);
  try {
    await expect.poll(() => panel.eval<boolean>(`!!${ITEM(waitFor)}`), { timeout: 10000 }).toBe(true);
  } catch (error) {
    if (app) {
      const name = waitFor.replace(/,$/, '');
      const [labels, state] = await Promise.all([panel.eval<string[]>(LABELS), panel.eval<string>(TAB_STATE)]);
      const [hook, scope] = await Promise.all([app.evaluate(HOOK_ROW(name)), app.evaluate(`!!document.querySelector('service-scope')`)]);
      console.log(`RESOURCES-WATCH labels=${js(labels)} state=${js(state)} hook=${hook} serviceScopeRendered=${scope}`);
    }
    throw error;
  }
  return panel;
}

test.describe('Resources tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Aurelia 2: Resources follows Services and lists user-card with its rendered count and the value converters', async () => {
    await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'user-card,');
    const tabs = await panel.eval<string[]>(TABS);
    expect(tabs.indexOf('resources')).toBe(tabs.indexOf('services') + 1);
    const labels = await panel.eval<string[]>(LABELS);
    expect(labels).toContain('user-card, 2 rendered');
    expect(labels.some((l) => /^Value converters \(\d+\)/.test(l))).toBe(true);
    expect(labels).toContain('probeLocale, used 1 time');
    expect(labels.some((l) => l.startsWith('if,'))).toBe(false);
    panel.close();
  });

  test('Aurelia 2 production build: user-card is app and if shows only with Framework on', async () => {
    await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'user-card,');
    expect(await panel.eval<string[]>(LABELS)).toContain('user-card, 2 rendered');
    expect((await panel.eval<string[]>(LABELS)).some((l) => l.startsWith('if,'))).toBe(false);
    await panel.eval(`(document.querySelector('#panel-resources .layer-chip[aria-pressed]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${ITEM('if,')}`)).toBe(true);
    expect(await panel.eval<string[]>(LABELS)).toContain('user-card, 2 rendered');
    panel.close();
  });

  test('Aurelia 2: Open in sources on user-card opens the UserCard class', async () => {
    await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'user-card,');
    await panel.eval(`(${ITEM('user-card,')}.click(), true)`);
    const open = `document.querySelector('#panel-resources .open-actions button')`;
    await expect.poll(() => panel.eval<boolean>(`!!${open}`)).toBe(true);
    await panel.eval(`(${open}.click(), true)`);
    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /user-card\.ts /);
    devtools.close();
    panel.close();
  });

  test('Aurelia 2: Used in on a value converter selects its component, and local-tag is local to service-scope', async () => {
    await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'probeLocale,');
    const labels = await panel.eval<string[]>(LABELS);
    expect(labels).toContain('probeLocale, used 1 time');
    expect(labels).toContain('local-tag, local to service-scope, 1 rendered');
    await panel.eval(`(${ITEM('local-tag,')}.click(), true)`);
    await expect.poll(() => panel.eval<string[]>(USED_IN)).toEqual(['service-scope · 1']);
    await expectConverterUsedIn(panel);
    panel.close();
  });

  test('Aurelia 1: Used in on a value converter selects its component, and local-tag is local to service-scope', async () => {
    await openApp(context, V1_URL, 'counter');
    const panel = await openResources(port, 'probeLocale,');
    const labels = await panel.eval<string[]>(LABELS);
    expect(labels).toContain('probeLocale, used 1 time');
    expect(labels).toContain('local-tag, local to service-scope, 1 rendered');
    await expectConverterUsedIn(panel);
    panel.close();
  });

  test('Aurelia 2: Show in Services on a resource local to service-scope selects that container', async () => {
    const app = await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'local-tag,', app);
    await panel.eval(`(${ITEM('local-tag,')}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-resources .resources-services-link')`)).toBe(true);
    await panel.eval(`(document.querySelector('#panel-resources .resources-services-link').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('services');
    const selected = `document.querySelector('#panel-services [role=tree] [role=treeitem][aria-selected="true"]')?.getAttribute('aria-label')`;
    await expect.poll(() => panel.eval<string>(selected), { timeout: 10000 }).toMatch(/^service-scope,/);
    panel.close();
  });

  test('Aurelia 1: highlight is listed once with its alias hl, and Used in counts the use through hl', async () => {
    await openApp(context, V1_URL, 'counter');
    const panel = await openResources(port, 'highlight,');
    const labels = await panel.eval<string[]>(LABELS);
    expect(labels.filter((l) => /^(highlight|hl),/.test(l))).toEqual(['highlight, 3 rendered']);
    await panel.eval(`(${ITEM('highlight,')}.click(), true)`);
    const aliases = `[...document.querySelectorAll('#panel-resources .resources-facts dt')].find((dt) => dt.textContent.trim() === 'Aliases')?.nextElementSibling.textContent.trim()`;
    await expect.poll(() => panel.eval<string>(aliases)).toBe('hl');
    await expect.poll(() => panel.eval<string[]>(USED_IN)).toEqual(['app · 3']);
    panel.close();
  });

  test('Aurelia 1: Resources lists the fixture elements', async () => {
    await openApp(context, V1_URL, 'counter');
    const panel = await openResources(port, 'counter,');
    const labels = await panel.eval<string[]>(LABELS);
    expect(labels.some((l) => /^Custom elements \(\d+\)/.test(l))).toBe(true);
    expect(labels.some((l) => /^counter, \d+ rendered/.test(l))).toBe(true);
    panel.close();
  });

  test('listResources and getResourceUsage stay under 50 ms with the stress rows on (median of 7)', async () => {
    const app = await openApp(context, `${PROD_URL}?stress`, 'p.home-page');
    await expect.poll(() => app.evaluate(() => typeof (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.listResources)).toBe('function');
    const [list, usage] = await app.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const key = hook.listResources().rows.find((r: { name: string }) => r.name === 'probeLocale').key;
      const time = (run: () => void) => Array.from({ length: 7 }, () => {
        const start = performance.now();
        run();
        return performance.now() - start;
      }).sort((a, b) => a - b);
      return [time(() => hook.listResources()), time(() => hook.getResourceUsage(key))];
    });
    console.log(`listResources ms (sorted): ${list.map((t) => t.toFixed(2)).join(', ')}`);
    console.log(`getResourceUsage ms (sorted): ${usage.map((t) => t.toFixed(2)).join(', ')}`);
    expect(list[3]).toBeLessThan(50);
    expect(usage[3]).toBeLessThan(50);
  });
});
