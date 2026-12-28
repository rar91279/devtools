import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { SELECTED_PANEL, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Links from Timeline rows to Elements and the Router, and between Store actions and their Timeline rows, in real DevTools.

const js = JSON.stringify;
const V1_URL = 'http://localhost:4175/';
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const OPTION = (pattern: string) =>
  `[...document.querySelectorAll('#panel-timeline [role=option]')].find((o) => new RegExp(${js(pattern)}).test(o.querySelector('.timeline-title').textContent.trim()))`;
const DETAIL_BUTTON = (text: string) => `[...document.querySelectorAll('#panel-timeline .timeline-detail button')].find((b) => b.textContent.trim() === ${js(text)})`;
const FACTS = `[...document.querySelectorAll('#panel-timeline .timeline-detail dt')].map((dt) => dt.textContent.trim() + '=' + dt.nextElementSibling.textContent.trim())`;
const PAYLOAD_OPEN = `[...document.querySelectorAll('#panel-timeline .timeline-detail .section-header')].find((h) => h.textContent.includes('Payload'))?.getAttribute('aria-expanded')`;
const CURRENT_PATHS = `[...document.querySelectorAll('#panel-history [role=option][aria-selected="true"] .router-path')].map((el) => el.textContent.trim())`;
const SELECTED_NODE = `(async () => {
  const UI = await import('./ui/legacy/legacy.js');
  const SDK = await import('./core/sdk/sdk.js');
  const node = UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode);
  return node ? node.localName() + '.' + node.getAttribute('class') : null;
})()`;

async function openPanel(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
  return panel;
}

async function record(panel: Cdp, app: Page) {
  await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
  await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
}

async function selectRow(panel: Cdp, pattern: string) {
  await expect.poll(() => panel.eval<boolean>(`!!${OPTION(pattern)}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${OPTION(pattern)}.click(), true)`);
}

test.describe('Timeline and Store links in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Reveal in Elements on a recorded click selects the clicked button', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await openPanel(port);
    await record(panel, app);
    await app.locator('counter button.increment').first().click();
    await selectRow(panel, '^click → increment\\(\\)$');
    await expect.poll(() => panel.eval<string>(`${DETAIL_BUTTON('Elements')}?.getAttribute('aria-label')`)).toBe('Reveal button.increment in Elements');
    await panel.eval(`(${DETAIL_BUTTON('Elements')}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('elements');
    await expect.poll(() => devtools.eval<string>(SELECTED_NODE)).toBe('button.increment');
    devtools.close();
    panel.close();
  });

  test('Aurelia 1: Reveal in Elements on a recorded click selects the clicked button', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(V1_URL);
    await expect(app.locator('button.scope-ping')).toBeVisible();
    const panel = await openPanel(port);
    await record(panel, app);
    await app.locator('button.scope-ping').click();
    await selectRow(panel, '^click → ping\\(\\)$');
    await expect.poll(() => panel.eval<string>(`${DETAIL_BUTTON('Elements')}?.getAttribute('aria-label')`)).toBe('Reveal button.scope-ping.au-target in Elements');
    await panel.eval(`(${DETAIL_BUTTON('Elements')}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('elements');
    await expect.poll(() => devtools.eval<string>(SELECTED_NODE)).toBe('button.scope-ping au-target');
    devtools.close();

    await app.evaluate(() => document.querySelector('button.scope-ping')!.remove());
    await panel.eval(`(${DETAIL_BUTTON('Elements')}.click(), true)`);
    const note = `document.querySelector('#panel-timeline .timeline-reveal-note')?.textContent.trim() ?? ''`;
    await expect.poll(() => panel.eval<string>(note)).toBe('This element is no longer on the page.');
    panel.close();
  });

  test('Show in Router on a navigation row selects the same navigation in History', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('p.home-page')).toBeVisible();
    const panel = await openPanel(port);
    await record(panel, app);
    await app.locator('a.nav-about').click();
    await expect(app.locator('.about-page')).toBeVisible();
    await selectRow(panel, '^Navigated to');
    await expect.poll(async () => (await panel.eval<string[]>(FACTS)).slice(0, 2)).toEqual(['From=/', 'Path=/about']);
    expect(await panel.eval<string>(PAYLOAD_OPEN)).toBe('false');
    const id = await panel.eval<number>(`${VM}.timelineTab.selected.row.detail.id`);
    expect(typeof id).toBe('number');
    await panel.eval(`(${DETAIL_BUTTON('Show in Router')}.click(), true)`);

    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('router');
    await expect.poll(() => panel.eval<string[]>(CURRENT_PATHS), { timeout: 10000 }).toEqual([expect.stringMatching(/about$/)]);
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-selected')`)).toBe('true');
    panel.close();
  });

  test('Show in Timeline on a Store action selects its row', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('.store-count')).toHaveText('0');
    const panel = await openPanel(port);
    await record(panel, app);
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-timeline [role=option]').length`), { timeout: 10000 }).toBeGreaterThan(0);

    await panel.eval(`(${VM}.activeTab = 'store', true)`);
    const labels = `[...document.querySelectorAll('#panel-store .store-label')].map((el) => el.textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(labels), { timeout: 10000 }).toEqual(['increment', '@init']);
    await panel.eval(`(document.querySelector('#panel-store [role=option]').click(), true)`);
    const show = `document.querySelector('#panel-store button[aria-label="Show in Timeline: increment"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${show} && !${show}.disabled`)).toBe(true);
    await panel.eval(`(${show}.click(), true)`);

    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('timeline');
    const selected = `${VM}.timelineTab.selected?.row`;
    await expect.poll(() => panel.eval<boolean>(`!!${selected} && document.querySelector('#panel-timeline [role=option][aria-selected="true"]')?.id === ${VM}.timelineTab.selected.domId`)).toBe(true);
    expect(await panel.eval<string>(`${selected}.id`)).toMatch(/^store:default:1:/);
    await expect.poll(() => panel.eval<string>(`document.activeElement?.id`)).toBe(await panel.eval<string>(`${VM}.timelineTab.selected.domId`));
    const names = `[...document.querySelectorAll('#panel-timeline .timeline-title')].map((el) => [el.textContent.trim(), el.title])`;
    expect(await panel.eval<string[][]>(names)).toContainEqual(['click → dispatch increment', "click → {'type':'increment'}\nDouble-click or Alt+Enter: Select in Components"]);
    panel.close();
  });

  for (const { version, url, button, action, click, cause } of [
    { version: 2, url: 'http://localhost:4174/', button: '.store-add-btn', action: 'addItem', click: 'click → dispatch addItem', cause: 'Caused by click → dispatch addItem in store-panel' },
    { version: 1, url: V1_URL, button: '.add-todo-btn', action: 'addTodo', click: 'click → addTodo()', cause: 'Caused by click → app.addTodo()' },
  ])
    test(`A Store action has a row with its click as cause, and one after a timer has a row too, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator(button)).toBeVisible();
      const panel = await openPanel(port);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-timeline .layer-chip:last-child')?.textContent.trim()`), { timeout: 15000 }).toBe('Store');
      const rows = `[...document.querySelectorAll('#panel-timeline [role=option]')].map((o) => o.querySelector('.timeline-tag').textContent.trim() + ' ' + o.querySelector('.timeline-title').textContent.trim()).filter((text) => /^Store |^DOM event /.test(text))`;
      await record(panel, app);
      await app.locator(button).click();
      await expect.poll(() => panel.eval<string[]>(rows), { timeout: 10000 }).toEqual([`Store ${action}`, `DOM event ${click}`]);

      await panel.eval(`(${OPTION(`^${action}$`)}.click(), true)`);
      const causeLine = `document.querySelector('#panel-timeline .timeline-detail .cause-line')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`;
      await expect.poll(() => panel.eval<string>(causeLine)).toBe(cause);
      await panel.eval(`(${DETAIL_BUTTON('Show in Store')}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('store');
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-store [role=option][aria-selected="true"] .store-label')?.textContent.trim()`)).toBe(action);
      await expect.poll(() => panel.eval<string | null>(`document.activeElement?.getAttribute('aria-selected')`)).toBe('true');

      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      await app.evaluate(
        (v) =>
          void setTimeout(() => {
            if (v === 2) (document.querySelector('store-panel') as any).$au['au:resource:custom-element'].viewModel.addFromCode();
            else (document.querySelector('.add-todo-btn') as any).closest('[aurelia-app]').aurelia.root.viewModel.addTodo();
          }),
        version
      );
      await expect.poll(() => panel.eval<string[]>(rows), { timeout: 10000 }).toEqual([`Store ${action}`, `Store ${action}`, `DOM event ${click}`]);
      await panel.eval(`(${OPTION(`^${action}$`)}.click(), true)`);
      await expect.poll(() => panel.eval<number>(`${VM}.timelineTab.selected?.row.seq`)).toBe(2);
      expect(await panel.eval<string>(causeLine)).toBe('');
      panel.close();
    });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4174/'], ['Aurelia 1', V1_URL]])
    test(`keeps one row selected when the page reloads and numbers its rows again on ${name}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      const increment = app.locator('counter button.increment').first();
      await expect(increment).toBeVisible();
      const panel = await openPanel(port);
      await record(panel, app);
      const clicks = `[...document.querySelectorAll('#panel-timeline [role=option]')].filter((o) => o.querySelector('.timeline-title').textContent.trim() === 'click → increment()').length`;
      await increment.click();
      await expect.poll(() => panel.eval<number>(clicks), { timeout: 10000 }).toBe(1);
      const ids = `${VM}.timelineTab.items.map((item) => item.row.id)`;
      await panel.eval(`(${OPTION('^click → increment\\(\\)$')}.click(), true)`);
      const selected = await panel.eval<string>(`${VM}.timelineTab.selected.domId`);

      await app.reload();
      await expect(increment).toBeVisible();
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.configureTimeline().recording ?? false), { timeout: 15000 }).toBe(true);
      await increment.click();
      await increment.click();
      await expect.poll(() => panel.eval<number>(clicks), { timeout: 10000 }).toBe(3);
      const hookIds = await panel.eval<string[]>(ids);
      expect(new Set(hookIds).size).toBeLessThan(hookIds.length);
      expect(await panel.eval<string[]>(`[...document.querySelectorAll('#panel-timeline [role=option][aria-selected="true"]')].map((o) => o.id)`)).toEqual([selected]);
      panel.close();
    });

  test('Aurelia 1: Show in Router on a navigation row selects the same navigation in History', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(V1_URL);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await openPanel(port);
    await record(panel, app);
    await app.locator('a.nav-about').click();
    await expect(app).toHaveURL(/\/about$/);
    await selectRow(panel, '^Navigated to /about');
    // nobody counted the navigations of Aurelia 1 before our script came, so the first row says nothing
    await expect.poll(async () => (await panel.eval<string[]>(FACTS))[0]).toBe('Path=/about');
    expect(await panel.eval<string>(PAYLOAD_OPEN)).toBe('false');
    await app.locator('a.nav-user').click();
    await selectRow(panel, '^Navigated to /users/1');
    await expect.poll(async () => (await panel.eval<string[]>(FACTS)).slice(0, 2)).toEqual(['From=/about', 'Path=/users/1']);
    await selectRow(panel, '^Navigated to /about');
    const id = await panel.eval<number>(`${VM}.timelineTab.selected.row.detail.id`);
    expect(typeof id).toBe('number');
    await panel.eval(`(${DETAIL_BUTTON('Show in Router')}.click(), true)`);

    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('router');
    await expect.poll(() => panel.eval<string[]>(CURRENT_PATHS), { timeout: 10000 }).toEqual([expect.stringMatching(/about$/)]);
    panel.close();
  });
});
