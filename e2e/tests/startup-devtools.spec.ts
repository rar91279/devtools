import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { PANEL_VM, launchWithDevTools, openInternals, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

// Measure startup reloads through inspectedWindow.reload({ injectedScript }), which only exists in real DevTools

const V1_URL = 'http://localhost:4175/';
const js = JSON.stringify;
const PANE = '#panel-components .inspector-pane';
const ROWS = '#panel-components [role=treeitem]';
const BUTTON = `document.querySelector('${PANE} .startup-measure')`;

const select = async (panel: Cdp, name: string) => {
  const row = `[...document.querySelectorAll('${ROWS}')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
  await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
  await panel.eval(`(${row}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => selected(panel)).toBe(name);
};
const selected = (panel: Cdp) => panel.eval<string | null>(`document.querySelector('${ROWS}[aria-selected=true] .node-name')?.textContent.trim() ?? null`);
const openHooks = async (panel: Cdp) => {
  await expect.poll(async () => {
    await panel.eval(openInternals(PANE));
    return panel.eval<string>(`(() => { const h = document.querySelector('${PANE} [data-section="lifecycle"]'); if (h && h.getAttribute('aria-expanded') !== 'true') h.click(); return h?.getAttribute('aria-expanded') ?? ''; })()`);
  }).toBe('true');
  await expect.poll(() => panel.eval<string | null>(`${BUTTON}?.textContent.trim() ?? null`)).toBe('Measure startup');
};
const steps = (panel: Cdp) => panel.eval<string[]>(`[...document.querySelectorAll('${PANE} .startup-row')].map((r) => (r.querySelector('.startup-label') ?? r.querySelector('.startup-name')).textContent.trim())`);
const progress = (panel: Cdp) => panel.eval<string | null>(`document.querySelector('${PANE} .startup-progress [role=status]')?.textContent.trim() ?? null`);
const time = (panel: Cdp, step: string) => panel.eval<number>(`parseFloat([...document.querySelectorAll('${PANE} .startup-row')].find((r) => r.textContent.includes(${js(step)})).querySelector('.startup-time').textContent.replace(',', ''))`);
const loads = (app: Page) => {
  let count = 0;
  app.on('load', () => count++);
  return () => count;
};

test.describe('Startup of the selected component in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  const cases = [
    { version: 'Aurelia 2', url: '', hook: 'loading', order: ['canLoad', 'loading', 'Total'] },
    { version: 'Aurelia 1', url: V1_URL, hook: 'activate', order: ['canActivate', 'activate', 'Total'] },
  ];
  for (const { version, url, hook, order } of cases) {
    test(`${version}: measures the routed component with its async hook after one reload`, async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.route(/users\/1(\.json)?$/, async (route) => {
        if (route.request().resourceType() !== 'document') await new Promise((resolve) => setTimeout(resolve, 200));
        await route.continue();
      });
      await app.goto(`${url || `${baseURL}/`}users/1`);
      const panel = await openPanelReady(port, app);
      await select(panel, 'user-detail');
      await openHooks(panel);
      expect(await panel.eval<string>(`${BUTTON}.title`)).toBe("Reloads the page and times this component's startup");
      const count = loads(app);
      await panel.eval(`(${BUTTON}.click(), true)`);

      await expect.poll(() => panel.eval<string | null>(`${BUTTON}?.textContent.trim() ?? null`), { timeout: 30000 }).toBe('Measure again');
      expect(count()).toBe(1);
      expect(await selected(panel)).toBe('user-detail');
      const shown = await steps(panel);
      expect(shown.filter((step) => order.includes(step))).toEqual(order);
      expect(shown).not.toContain('unbinding');
      expect(await time(panel, hook)).toBeGreaterThan(150);
      const row = await panel.eval<string>(`[...document.querySelectorAll('${PANE} .startup-row')].find((r) => r.querySelector('.startup-label')?.textContent === ${js(hook)}).textContent.replace(/\\s+/g, ' ')`);
      expect(row).toContain('async');
      expect(row).toMatch(/waited for GET /);
      const overflow = await panel.eval<number>(`(() => { const el = document.querySelector('${PANE} startup-line'); el.style.width = '248px'; el.style.display = 'block'; const over = el.scrollWidth - el.clientWidth; const bar = el.querySelector('.startup-track').getBoundingClientRect().width; el.style.width = ''; return over > 0 ? -over : bar; })()`);
      expect(overflow).toBeGreaterThanOrEqual(79);

      await panel.eval(`([...document.querySelectorAll('${PANE} startup-line button')].find((b) => b.textContent.trim() === 'Show in Profiler').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler .profiler-loaded [role=status]')?.textContent ?? ''`)).toMatch(/^Startup of user-detail, measured /);
      expect(await panel.eval<string>(`document.querySelector('#panel-profiler [role=tree] [aria-selected=true]')?.getAttribute('aria-label') ?? ''`)).toMatch(/^user-detail (activate|attach), /);
      await panel.eval(`([...document.querySelectorAll('#panel-profiler .profiler-loaded button')][0].click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-profiler .profiler-loaded')`)).toBe(false);
      panel.close();
    });
  }

  test('Aurelia 2: waits for a component behind a button and shows its async binding()', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await app.click('.show-slow-btn');
    await app.click('.finish-loading-btn');
    await expect(app.locator('.slow-panel')).toHaveText('Slow panel loaded');
    const panel = await openPanelReady(port, app);
    await select(panel, 'slow-panel');
    await openHooks(panel);
    await panel.eval(`(${BUTTON}.click(), true)`);
    await expect.poll(() => progress(panel), { timeout: 30000 }).toBe('Waiting for slow-panel to start. Open the view that shows it.');
    // longer than the search after a plain reload: the panel keeps looking
    await new Promise((resolve) => setTimeout(resolve, 6000));
    expect(await progress(panel)).toBe('Waiting for slow-panel to start. Open the view that shows it.');
    await app.click('.show-slow-btn');
    await expect.poll(() => progress(panel)).toBe('Measuring the startup of slow-panel…');
    await new Promise((resolve) => setTimeout(resolve, 1500));
    await app.click('.finish-loading-btn');
    await expect.poll(() => panel.eval<string | null>(`${BUTTON}?.textContent.trim() ?? null`), { timeout: 15000 }).toBe('Measure again');
    expect(await selected(panel)).toBe('slow-panel');
    expect(await steps(panel)).toEqual(expect.arrayContaining(['render', 'binding', 'Total']));
    expect(await time(panel, 'binding')).toBeGreaterThan(1000);
    panel.close();
  });

  test('Aurelia 1: waits for a component behind a button, and Stop ends the search', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}?profile`);
    await app.click('.profile-card-btn');
    const panel = await openPanelReady(port, app);
    await select(panel, 'profile-card');
    await openHooks(panel);
    await panel.eval(`(${BUTTON}.click(), true)`);
    await expect.poll(() => progress(panel), { timeout: 30000 }).toMatch(/^Waiting for profile-card to start\./);
    await app.click('.profile-card-btn');
    await expect.poll(() => panel.eval<string | null>(`${BUTTON}?.textContent.trim() ?? null`), { timeout: 15000 }).toBe('Measure again');
    expect(await steps(panel)).toEqual(expect.arrayContaining(['render', 'bind', 'Total']));

    await panel.eval(`(${BUTTON}.click(), true)`);
    await expect.poll(() => progress(panel), { timeout: 30000 }).toMatch(/^Waiting for profile-card to start\./);
    await panel.eval(`(document.querySelector('${PANE} .startup-stop').click(), true)`);
    await expect.poll(() => progress(panel)).toBeNull();
    await expect.poll(() => panel.eval<string | null>(`document.querySelector('${PANE} .startup-error')?.textContent ?? null`)).toBe('profile-card did not start while recording.');
    expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().recording)).toBe(false);
    panel.close();
  });

  test('a Profiler recording of this page shows the startup without a reload', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    const panel = await openPanelReady(port, app);
    const count = loads(app);
    await panel.eval(`(${PANEL_VM}.profilerTab.start(), true)`);
    await expect.poll(() => panel.eval<boolean>(`${PANEL_VM}.profilerTab.recording`)).toBe(true);
    // slow-panel starts while recording
    await app.click('.show-slow-btn');
    await app.click('.finish-loading-btn');
    await expect(app.locator('.slow-panel')).toHaveText('Slow panel loaded');
    await select(panel, 'slow-panel');
    await openHooks(panel);
    expect(await panel.eval<string>(`${BUTTON}.title`)).toBe('Stop the running recording first.');
    await panel.eval(`(${PANEL_VM}.profilerTab.stop(), true)`);
    await expect.poll(() => steps(panel)).toContain('binding');
    expect(count()).toBe(0);
    panel.close();
  });
});
