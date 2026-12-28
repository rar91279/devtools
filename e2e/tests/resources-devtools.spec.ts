import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { SELECTED_PANEL, expectAppSource, expectFindFocus, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The Resources tab in real DevTools: listResources goes through inspectedWindow.eval and Open in Sources runs inspect()

const PROD_URL = 'http://localhost:4174';
const V1_URL = 'http://localhost:4175/';
const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const LABELS = `[...document.querySelectorAll('#panel-resources [role="treeitem"]')].map((el) => el.getAttribute('aria-label'))`;
const ITEM = (start: string) => `[...document.querySelectorAll('#panel-resources [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith(${js(start)}))`;
const USED_IN = `[...document.querySelectorAll('#panel-resources .resources-used-list li')].map((li) => li.textContent.replace(/\\s+/g, ' ').trim())`;
const USED_LINK = (name: string) => `[...document.querySelectorAll('#panel-resources .resources-used-link')].find((b) => b.textContent.trim() === ${js(name)})`;
const SELECTED_COMPONENT = `document.querySelector('#panel-components [role=treeitem][aria-selected="true"] .node-name')?.textContent.trim()`;
const CHIP = (text: string) => `[...document.querySelectorAll('#panel-resources .search-actions .layer-chip')].find((b) => b.textContent.trim() === ${js(text)})`;
const TABS = `[...document.querySelectorAll('[role="tablist"] [role="tab"]')].map((t) => t.id.replace('tab-', ''))`;

async function openApp(context: BrowserContext, url: string, ready: string): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator(ready).first()).toBeVisible();
  return app;
}

// A value converter's Used by components names the routed page that uses it; its link selects that page in Components
async function expectConverterUsedIn(panel: Cdp): Promise<void> {
  await panel.eval(`(${ITEM('probeLocale,')}.click(), true)`);
  await expect.poll(() => panel.eval<string[]>(USED_IN)).toEqual(['home-page · used 1 time']);
  expect(await panel.eval<string>(`document.querySelector('#panel-resources .resources-used-in .section-header').title`)).toBe('Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted. Record the Timeline to see which bindings call it.');
  expect(await panel.eval<boolean>(`!!document.querySelector('#panel-resources .resources-used-note')`)).toBe(false);
  await panel.eval(`(${USED_LINK('home-page')}.click(), true)`);
  await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
  await expect.poll(() => panel.eval<string>(SELECTED_COMPONENT), { timeout: 10000 }).toBe('home-page');
}

const CALLS = `[...document.querySelectorAll('#panel-resources .resources-calls li')].map((li) => li.textContent.replace(/\\s+/g, ' ').trim())`;

// Records while the locale signal makes home-page's binding call probeLocale again, then stops
async function recordConverterCall(app: Page): Promise<void> {
  await expect.poll(() => app.evaluate(() => typeof (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getConverterCalls)).toBe('function');
  await app.evaluate(() => {
    const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.configureTimeline({ recording: true });
    hook.dispatchSignal(0, 'locale');
  });
  await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getConverterCalls('probeLocale').calls.length)).toBeGreaterThan(0);
  await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline({ recording: false }));
}

// Called by names home-page with the expression, and its link selects home-page in Components
async function expectConverterCalls(panel: Cdp, row: RegExp, title: string): Promise<void> {
  await panel.eval(`(${ITEM('probeLocale,')}.click(), true)`);
  await expect.poll(() => panel.eval<string[]>(CALLS), { timeout: 10000 }).toEqual([expect.stringMatching(row)]);
  expect(await panel.eval<string>(`document.querySelector('#panel-resources .resources-calls .section-header').title`)).toBe(title);
  await panel.eval(`(document.querySelector('#panel-resources .resources-calls .resources-used-link').click(), true)`);
  await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
  await expect.poll(() => panel.eval<string>(SELECTED_COMPONENT), { timeout: 10000 }).toBe('home-page');
}

async function openResources(port: string, waitFor: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await panel.eval(`(${VM}.activeTab = 'resources', true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${ITEM(waitFor)}`), { timeout: 10000 }).toBe(true);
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
    expect(await panel.eval<string>(`${ITEM('user-card,')}.querySelector('.resources-count').textContent.trim()`)).toBe('2');
    expect(await panel.eval<string>(`document.querySelector('#panel-resources .resources-start search-row input').getAttribute('aria-controls')`)).toBe('resource-tree');
    await panel.eval(`(${ITEM('probeLocale,')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-resources .detail-state')?.textContent.trim()`)).toBe('value converter · used 1 time');
    panel.close();
  });

  test('Aurelia 2 production build: user-card is app and if shows only with Framework on', async () => {
    await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'user-card,');
    expect(await panel.eval<string[]>(LABELS)).toContain('user-card, 2 rendered');
    expect((await panel.eval<string[]>(LABELS)).some((l) => l.startsWith('if,'))).toBe(false);
    await panel.eval(`(${CHIP('Framework')}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${ITEM('if,')}`)).toBe(true);
    expect(await panel.eval<string[]>(LABELS)).toContain('user-card, 2 rendered');
    panel.close();
  });

  for (const [label, url, ready, waitFor] of [
    ['Aurelia 2', PROD_URL, 'p.home-page', 'user-card,'],
    ['Aurelia 1', V1_URL, 'counter', 'counter,'],
  ] as const) {
    test(`${label}: Not in use with Framework lists only resources nothing uses, and off again lists all`, async () => {
      await openApp(context, url, ready);
      const panel = await openResources(port, waitFor);
      await panel.eval(`(${CHIP('Framework')}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ITEM('if,')}`)).toBe(true);
      const rows = async () => (await panel.eval<string[]>(LABELS)).filter((l) => !/ \(\d+\)/.test(l));
      const all = await rows();
      await panel.eval(`(${CHIP('Not in use')}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ITEM(waitFor)}`)).toBe(false);
      const left = await rows();
      expect(left.length).toBeGreaterThan(0);
      expect(left.filter((l) => !/, not (rendered|used)$/.test(l))).toEqual([]);
      await panel.eval(`(${CHIP('Not in use')}.click(), true)`);
      await expect.poll(rows).toEqual(all);
      panel.close();
    });
  }

  for (const [label, url, ready, waitFor] of [
    ['Aurelia 2', PROD_URL, 'p.home-page', 'user-card,'],
    ['Aurelia 1', V1_URL, 'counter', 'counter,'],
  ] as const) {
    test(`${label}: Ctrl+F on a Resources row focuses Filter resources and DevTools does not open its own Find bar`, async () => {
      await openApp(context, url, ready);
      const panel = await openResources(port, waitFor);
      await expectFindFocus(panel, 'resources', 'Filter resources');
      panel.close();
    });
  }

  test('Aurelia 2: Open in Sources on user-card opens the UserCard class', async () => {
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

  test('Aurelia 2: Used by components names app as a plain link that selects it, and a query that matches nothing offers Clear filter', async () => {
    await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'user-card,');
    const filter = `document.querySelector('#panel-resources input[aria-label="Filter resources"]')`;
    const line = `document.querySelector('#panel-resources .resources-tree .empty')`;
    await panel.eval(`(${filter}.value = 'zzz', ${filter}.dispatchEvent(new Event('input')), true)`);
    await expect.poll(() => panel.eval<string>(`${line}?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`)).toBe('No resources match "zzz". Clear filter');
    await panel.eval(`(${line}.querySelector('button').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${ITEM('user-card,')}`)).toBe(true);
    expect(await panel.eval<[string, boolean]>(`[${filter}.value, document.activeElement === ${filter}]`)).toEqual(['', true]);

    await panel.eval(`(${ITEM('user-card,')}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${USED_LINK('app')}`)).toBe(true);
    expect(await panel.eval<[string, string, boolean]>(`[${USED_LINK('app')}.className, ${USED_LINK('app')}.title, ${USED_LINK('app')}.hasAttribute('data-icon')]`)).toEqual(['link-btn resources-used-link', 'Select the first app in Components', false]);
    await panel.eval(`(${USED_LINK('app')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
    await expect.poll(() => panel.eval<string>(SELECTED_COMPONENT), { timeout: 10000 }).toBe('app');
    panel.close();
  });

  test('Aurelia 2: Used by components on a value converter selects its component, and local-tag is local to service-scope', async () => {
    await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'probeLocale,');
    const labels = await panel.eval<string[]>(LABELS);
    expect(labels).toContain('probeLocale, used 1 time');
    expect(labels).toContain('local-tag, local to service-scope, 1 rendered');
    await panel.eval(`(${ITEM('local-tag,')}.click(), true)`);
    await expect.poll(() => panel.eval<string[]>(USED_IN)).toEqual(['service-scope · 1 instance · 1 rendered']);
    await expectConverterUsedIn(panel);
    panel.close();
  });

  test('Aurelia 1: Used by components on a value converter selects its component, and local-tag is local to service-scope', async () => {
    await openApp(context, V1_URL, 'counter');
    const panel = await openResources(port, 'probeLocale,');
    const labels = await panel.eval<string[]>(LABELS);
    expect(labels).toContain('probeLocale, used 1 time');
    expect(labels).toContain('local-tag, local to service-scope, 1 rendered');
    await expectConverterUsedIn(panel);
    panel.close();
  });

  test('Aurelia 2: Called by names the binding that called probeLocale and selects its component', async () => {
    const app = await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'probeLocale,');
    expect(await panel.eval<boolean>(`(${ITEM('probeLocale,')}.click(), !!document.querySelector('#panel-resources .resources-calls'))`)).toBe(false);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-resources .resources-used-in .section-header')?.title ?? ''`)).toMatch(/Record the Timeline to see which bindings call it\.$/);
    await recordConverterCall(app);
    await panel.eval(`(${ITEM('user-card,')}.click(), true)`);
    await expectConverterCalls(panel, /^home-page · msg\|probeLocale in text · \d+ calls?$/,'Bindings that called probeLocale while the Timeline recorded.');
    panel.close();
  });

  test('Aurelia 1: Called by names the component and expression that called probeLocale, without a target', async () => {
    const app = await openApp(context, V1_URL, 'counter');
    const panel = await openResources(port, 'probeLocale,');
    await recordConverterCall(app);
    await expectConverterCalls(panel, /^home-page · msg\|probeLocale · \d+ calls?$/, 'Bindings that called probeLocale while the Timeline recorded. Aurelia 1 does not pass the binding to a converter, so the target is not known.');
    panel.close();
  });

  test('Aurelia 2: Show in Services on a resource local to service-scope selects its registration there', async () => {
    await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'local-tag,');
    await panel.eval(`(${ITEM('local-tag,')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-resources .resources-services-link')?.textContent.trim() ?? ''`)).toBe('service-scope');
    expect(await panel.eval<string>(`[...document.querySelectorAll('#panel-resources [role=treeitem]')].find((el) => el.getAttribute('aria-label').startsWith('local-tag,')).querySelector('.node-kind:not(.resources-count)').textContent.trim()`)).toBe('local');
    await panel.eval(`(document.querySelector('#panel-resources .resources-services-link').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('services');
    const selected = `document.querySelector('#panel-services [role=tree] [role=treeitem][aria-selected="true"]')?.getAttribute('aria-label')`;
    await expect.poll(() => panel.eval<string>(selected), { timeout: 10000 }).toMatch(/^service-scope,/);
    const option = `document.querySelector('#panel-services [role=option][aria-selected="true"]')?.getAttribute('aria-label')`;
    await expect.poll(() => panel.eval<string>(option)).toMatch(/^au:resource:custom-element:local-tag,/);
    expect(await panel.eval<string>(`document.querySelector('#panel-services .services-list-pane').firstElementChild.textContent.trim()`))
      .toBe('local-tag is a resource; shown because you came from Resources.');
    panel.close();
  });

  test('Aurelia 2: the Registered in row keeps its place under the pointer while the page changes its tree', async () => {
    const app = await openApp(context, PROD_URL, 'p.home-page');
    const panel = await openResources(port, 'counter-badge,');
    await panel.eval(`(${ITEM('counter-badge,')}.click(), true)`);
    const link = `document.querySelector('#panel-resources .resources-services-link')`;
    await expect.poll(() => panel.eval<boolean>(`!!${link}`)).toBe(true);
    const box = `(() => { const b = ${link}; if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, kept: b.dataset.kept === '1' }; })()`;
    const rowHeight = (label: string) => `[...document.querySelectorAll('#panel-resources .facts dt')].find((dt) => dt.textContent.trim() === ${js(label)}).nextElementSibling.getBoundingClientRect().height`;
    await panel.eval(`(${link}.dataset.kept = '1', ${link}.scrollIntoView({ block: 'center' }), true)`);
    const start = (await panel.eval<{ x: number; y: number; w: number; h: number }>(box))!;
    await panel.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: start.x + start.w / 2, y: start.y + start.h / 2 });
    expect(Math.abs((await panel.eval<number>(rowHeight('Registered in'))) - (await panel.eval<number>(rowHeight('Class'))))).toBeLessThanOrEqual(1);
    for (let i = 0; i < 5; i++) {
      await app.locator('.toggle-panel-btn').click();
      await expect.poll(() => panel.eval<boolean>(`${VM}.resourcesTab?.busy === false && !${VM}.resourcesTab?.stale`)).toBe(true);
      await panel.eval(`new Promise((r) => setTimeout(r, 400))`);
      const now = (await panel.eval<{ x: number; y: number; kept: boolean }>(box))!;
      expect(now.kept).toBe(true);
      expect(Math.abs(now.x - start.x)).toBeLessThanOrEqual(0.5);
      expect(Math.abs(now.y - start.y)).toBeLessThanOrEqual(0.5);
    }
    expect(await panel.eval<boolean>(`${link}.matches(':hover')`)).toBe(true);
    panel.close();
  });

  test('Aurelia 1: highlight is listed once with its alias hl, and Used by components counts the use through hl', async () => {
    await openApp(context, V1_URL, 'counter');
    const panel = await openResources(port, 'highlight,');
    const labels = await panel.eval<string[]>(LABELS);
    expect(labels.filter((l) => /^(highlight|hl),/.test(l))).toEqual(['highlight, 3 rendered']);
    await panel.eval(`(${ITEM('highlight,')}.click(), true)`);
    const aliases = `[...document.querySelectorAll('#panel-resources .facts dt')].find((dt) => dt.textContent.trim() === 'Aliases')?.nextElementSibling.textContent.trim()`;
    await expect.poll(() => panel.eval<string>(aliases)).toBe('hl');
    await expect.poll(() => panel.eval<string[]>(USED_IN)).toEqual(['app · 1 instance · 3 rendered']);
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
