import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { lineIn } from '../helpers/fixture-line';
import { expectAppSource, frontend, launchWithDevTools, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const TABS = `[...document.querySelectorAll('.panel-bar [role=tab]')].map((t) => t.textContent.trim())`;
const ROWS = `[...document.querySelectorAll('#panel-problems [role=option]')]`;
const LABELS = `${ROWS}.map((row) => row.getAttribute('aria-label'))`;
const button = (label: string) => `[...document.querySelectorAll('#panel-problems button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent.trim()) === ${JSON.stringify(label)})`;

const FIXTURES = [
  { label: 'Aurelia 2', url: 'http://localhost:4192/', noTag: '?nostore', tag: 'store-panel', failing: 'broken-widget', message: 'AUR0000: fixture failure', thrown: `broken-widget.ts:${lineIn('aurelia-app/src/components/broken-widget.ts', 'throw new Error')}`, source: /components\/broken-widget\.ts/, warned: `app.ts:${lineIn('aurelia-app/src/app.ts', "console.warn('[DEV:aurelia] Fixture warning")}`, failed: `app.ts:${lineIn('aurelia-app/src/app.ts', "throw new Error('Fixture click failure')")}`, fail: (app: Page) => app.locator('.break-widget input').check() },
  { label: 'Aurelia 1', url: 'http://localhost:4175/', noTag: '?nobadge', tag: 'static-badge', failing: 'failing-panel', message: 'Fixture attached failure', thrown: `failing-panel.js:${lineIn('aurelia1-app/src/components/failing-panel.js', 'throw new Error')}`, source: /components\/failing-panel\.js/, warned: `app.js:${lineIn('aurelia1-app/src/app.js', "logger.warn('Fixture warning')")}`, failed: `app.js:${lineIn('aurelia1-app/src/app.js', "throw new Error('Fixture click failure')")}`, fail: (app: Page) => app.locator('button.fail-attached-btn').click() },
];

test.describe('Problems tab in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function open(url: string): Promise<{ app: Page; panel: Cdp }> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await openPanelReady(port, app, ['getErrors', 'getUnknownElements']);
    await expect.poll(() => panel.eval<string[]>(TABS), { timeout: 15000 }).toContain('Memory');
    return { app, panel };
  }

  for (const { label, url, noTag, tag, failing, message, thrown, source, warned, failed, fail } of FIXTURES) {
    test(`${label}: the unchanged fixture has no Problems tab`, async () => {
      const { panel } = await open(url);
      await expect.poll(() => panel.eval<boolean | null>(`${VM}.hasProblems`), { timeout: 15000 }).toBe(false);
      expect(await panel.eval<string[]>(TABS)).not.toContain('Problems');
      panel.close();
    });

    test(`${label}: a hook that throws, a rejection, a failed navigation and an unregistered tag are listed without a recording`, async () => {
      const { app, panel } = await open(url + noTag);
      await expect.poll(async () => (await panel.eval<string[]>(TABS)).at(-1), { timeout: 15000 }).toBe('Problems');
      expect(await panel.eval<string>(`${VM}.activeTab`)).toBe('components');

      await fail(app);
      await app.evaluate(() => void setTimeout(() => void Promise.reject(new Error('Fixture rejection'))));
      await app.evaluate(() => void (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.routerLoad('/users/fail'));
      await panel.eval(`(document.getElementById('tab-problems').click(), true)`);
      const labels = async () => (await panel.eval<string[]>(LABELS)).join('\n');
      await expect.poll(labels, { timeout: 15000 }).toContain('Fixture rejection');
      await expect.poll(labels).toContain('User fail could not be loaded');
      await expect.poll(labels).toContain(message);
      await expect.poll(labels).toContain(`, ${failing}, ${thrown}, `);
      const rows = await panel.eval<string[]>(LABELS);
      expect(rows.find((row) => row.includes('Fixture rejection'))).toMatch(/^Unhandled promise rejection, /);
      expect(rows.find((row) => row.includes('User fail'))).toMatch(/^Failed navigation, /);
      expect(rows.at(-1)).toBe(`Unregistered element, <${tag}> is not registered, app`);
      expect(await panel.eval<boolean>(`${VM}.timelineTab?.recording ?? false`)).toBe(false);

      await panel.eval(`(${ROWS}.at(-1).click(), true)`);
      const detail = `document.querySelector('#panel-problems [aria-label="Problem details"]').textContent.replace(/\\s+/g, ' ')`;
      await expect.poll(() => panel.eval<string>(detail)).toContain("Import or register it, or check the spelling in the component's template.");
      await panel.eval(`(${button('Select in Components')}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
      const selected = `document.querySelector('#panel-components [role=treeitem][aria-selected=true]')?.getAttribute('aria-label').split(',')[0].trim() ?? ''`;
      await expect.poll(() => panel.eval<string>(selected), { timeout: 10000 }).toBe('app');

      await panel.eval(`(document.getElementById('tab-problems').click(), true)`);
      await panel.eval(`(${ROWS}.at(-1).dispatchEvent(new MouseEvent('dblclick', { bubbles: true })), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('components');
      panel.close();
    });

    test(`${label}: an error thrown in a click handler names the component in Problems and in the Timeline`, async () => {
      const { app, panel } = await open(url);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const record = `document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
      await panel.eval(`(${record}.click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
      await app.locator('button.throw-btn').click();
      const row = `document.querySelector('#panel-timeline .timeline-row.layer-errors')?.getAttribute('aria-label') ?? ''`;
      await expect.poll(() => panel.eval<string>(row)).toMatch(/Fixture click failure.*, app$/);
      await expect.poll(async () => (await panel.eval<string[]>(TABS)).at(-1), { timeout: 15000 }).toBe('Problems');
      await panel.eval(`(document.getElementById('tab-problems').click(), true)`);
      await expect.poll(async () => (await panel.eval<string[]>(LABELS)).join('\n')).toContain(`, app, ${failed}, `);
      panel.close();
    });

    test(`${label}: an async click handler that fails later names the component in Problems and in the Timeline, and the page still reports it`, async () => {
      const { app, panel } = await open(url);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const record = `document.querySelector('#panel-timeline .record-btn[aria-pressed="false"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${record}`)).toBe(true);
      await panel.eval(`(${record}.click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
      await app.evaluate(() => {
        const v1 = document.querySelector('[aurelia-app]') as any ?? document.body;
        const viewModel = v1.aurelia?.root.viewModel ?? (document.querySelector('app') as any).$au['au:resource:custom-element'].viewModel;
        viewModel.throwError = async () => {
          await new Promise((resolve) => setTimeout(resolve, 50));
          throw new Error('Fixture late failure');
        };
      });
      const reported = app.waitForEvent('pageerror', (error) => error.message.includes('Fixture late failure'));
      await app.locator('button.throw-btn').click();
      await reported;
      const row = `document.querySelector('#panel-timeline .timeline-row.layer-errors')?.getAttribute('aria-label') ?? ''`;
      await expect.poll(() => panel.eval<string>(row)).toMatch(/Fixture late failure.*, app$/);
      await expect.poll(async () => (await panel.eval<string[]>(TABS)).at(-1), { timeout: 15000 }).toBe('Problems');
      await panel.eval(`(document.getElementById('tab-problems').click(), true)`);
      await expect.poll(() => panel.eval<string[]>(LABELS)).toContainEqual(expect.stringMatching(/^Unhandled promise rejection, .*Fixture late failure.*, app(, |$)/));
      panel.close();
    });

    test(`${label}: below a list without a warning the tab says that Aurelia warnings need the Timeline, until it records`, async () => {
      const { app, panel } = await open(url);
      await fail(app);
      await expect.poll(async () => (await panel.eval<string[]>(TABS)).at(-1), { timeout: 15000 }).toBe('Problems');
      await panel.eval(`(document.getElementById('tab-problems').click(), true)`);
      await expect.poll(async () => (await panel.eval<string[]>(LABELS)).join('\n'), { timeout: 15000 }).toContain(message);
      const note = `document.querySelector('#panel-problems .problems-list ~ .problems-note')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`;
      await expect.poll(() => panel.eval<string>(note)).toBe('Aurelia warnings appear here while the Timeline records. Timeline');

      await panel.eval(`(${button('Timeline')}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('timeline');
      const record = (pressed: boolean) => `document.querySelector('#panel-timeline .record-btn[aria-pressed="${pressed}"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${record(false)}`)).toBe(true);
      await panel.eval(`(${record(false)}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${record(true)}`)).toBe(true);
      await panel.eval(`(document.getElementById('tab-problems').click(), true)`);
      await expect.poll(() => panel.eval<string>(note)).toBe('');
      expect((await panel.eval<string[]>(LABELS)).join('\n')).toContain(message);
      panel.close();
    });

    test(`${label}: an Aurelia warning names the line of the app that printed it, in Problems and in the Timeline`, async () => {
      const { app, panel } = await open(url);
      await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
      const record = (pressed: boolean) => `document.querySelector('#panel-timeline .record-btn[aria-pressed="${pressed}"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${record(false)}`)).toBe(true);
      await panel.eval(`(${record(false)}.click(), true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
      await app.locator('button.warn-btn').click();
      const sources = (tab: string) => `document.querySelector('#panel-${tab} .open-actions .nav-sources')`;
      const name = (tab: string) => panel.eval<string>(`${sources(tab)}?.getAttribute('aria-label') ?? ''`);
      const warning = `document.querySelector('#panel-timeline .timeline-row.layer-warnings')`;
      await expect.poll(() => panel.eval<boolean>(`!!${warning}`)).toBe(true);
      await panel.eval(`(${warning}.click(), true)`);
      await expect.poll(() => name('timeline'), { timeout: 10000 }).toBe(`Open ${warned} in Sources`);

      await expect.poll(async () => (await panel.eval<string[]>(TABS)).at(-1)).toBe('Problems');
      await panel.eval(`(document.getElementById('tab-problems').click(), true)`);
      await expect.poll(async () => (await panel.eval<string[]>(LABELS)).join('\n')).toContain(`, ${warned}, `);
      await panel.eval(`(${ROWS}[0].click(), true)`);
      await expect.poll(() => name('problems')).toBe(`Open ${warned} in Sources`);
      await panel.eval(`(${sources('problems')}.click(), true)`);
      const devtools = await frontend(port);
      await expectAppSource(devtools, /\/app\.[jt]s .*warn\('.*Fixture warning/);
      devtools.close();
      panel.close();
    });

    test(`${label}: Sources on the row of a hook that throws shows the app's own file, and Clear keeps the tab and drops the badge`, async () => {
      const { app, panel } = await open(url);
      await fail(app);
      await expect.poll(async () => (await panel.eval<string[]>(TABS)).at(-1), { timeout: 15000 }).toBe('Problems');
      const badge = `!!document.querySelector('#panel-components .node-kind.errors')`;
      await expect.poll(() => panel.eval<boolean>(badge), { timeout: 10000 }).toBe(true);
      await panel.eval(`(document.getElementById('tab-problems').click(), true)`);
      const row = `${ROWS}.find((r) => r.getAttribute('aria-label').includes(${JSON.stringify(message)}))`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`)).toBe(true);
      await panel.eval(`(${row}.click(), true)`);
      const sources = `document.querySelector('#panel-problems .open-actions button')`;
      await expect.poll(() => panel.eval<string>(`${sources}?.getAttribute('aria-label') ?? ''`)).toBe(`Open ${thrown} in Sources`);
      const place = (width: string) => panel.eval<{ wrapped: boolean; left: number; right: number }>(`(() => {
        const bar = document.querySelector('#panel-problems .detail-bar');
        bar.style.width = '${width}';
        const [box, first, actions] = [bar, bar.firstElementChild, bar.querySelector('.open-actions')].map((el) => el.getBoundingClientRect());
        bar.style.width = '';
        return { wrapped: actions.top >= first.bottom, left: actions.left - first.left, right: box.right - actions.right };
      })()`);
      const narrow = await place('200px');
      expect(narrow.wrapped).toBe(true);
      expect(Math.abs(narrow.left)).toBeLessThanOrEqual(1);
      const wide = await place('700px');
      expect(wide.wrapped).toBe(false);
      expect(wide.right).toBeLessThanOrEqual(16);
      await panel.eval(`(${sources}.click(), true)`);
      const devtools = await frontend(port);
      await expectAppSource(devtools, source);
      devtools.close();

      await panel.eval(`(${button('Clear problems')}.click(), true)`);
      await expect.poll(() => panel.eval<number>(`${ROWS}.length`)).toBe(0);
      expect(await panel.eval<string>(`document.querySelector('#panel-problems .problems-body').textContent.trim()`)).toMatch(/^No problems\. /);
      await expect.poll(() => panel.eval<boolean>(badge)).toBe(false);
      expect((await panel.eval<string[]>(TABS)).at(-1)).toBe('Problems');
      expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getErrors())).toEqual([]);
      panel.close();
    });
  }
});
