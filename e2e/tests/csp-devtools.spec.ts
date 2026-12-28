import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady } from '../helpers/devtools-cdp';

// A page whose Content Security Policy blocks eval: the hook still reads the tree and records,
// and Evaluate and Log to console still run, because DevTools evaluates with eval allowed.

const CSP = "script-src 'self'; object-src 'none'";
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const NAMES = `[...document.querySelectorAll('#component-tree [role=treeitem] .node-name')].map((n) => n.textContent.trim())`;
const ROW = (name: string) => `[...document.querySelectorAll('#component-tree [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${JSON.stringify(name)})`;
const EVALUATE = `[...document.querySelectorAll('#panel-components inspector-view .section-header')].find((h) => h.querySelector('.section-title')?.textContent.trim() === 'Evaluate')`;

test.describe('Strict CSP page in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
    await context.route('http://localhost:4192/', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': CSP } });
    });
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('lists the tree, records a click and still runs Evaluate', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    const response = await app.goto('http://localhost:4192/');
    expect(response!.headers()['content-security-policy']).toBe(CSP);
    await expect(app.locator('user-card').first()).toBeVisible();
    // A protocol evaluate may use eval; page code run from a timer may not
    const pageEval = await app.evaluate(() => new Promise((resolve) => setTimeout(() => { try { resolve(typeof new Function('return 1')); } catch (error) { resolve((error as Error).name); } })));
    expect(pageEval).toBe('EvalError');

    const panel = await openPanelReady(port, app, ['configureTimeline']);
    await expect.poll(() => panel.eval<string[]>(NAMES), { timeout: 15000 }).toContain('user-card');

    await panel.eval(`(${ROW('app')}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`)).toBe('app');
    await panel.eval(`(() => { const h = ${EVALUATE}; if (h.getAttribute('aria-expanded') === 'false') h.click(); return true; })()`);
    await panel.eval(`(() => { const input = document.querySelector('#panel-components .expression-input'); input.value = 'this.users.length'; input.dispatchEvent(new Event('input')); return true; })()`);
    await expect.poll(() => panel.eval<boolean>(`document.querySelector('#panel-components .run-btn').disabled`)).toBe(false);
    await panel.eval(`(document.querySelector('#panel-components .run-btn').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components .evaluate .result-value')?.textContent.trim()`)).toBe('2');
    expect(await panel.eval<boolean>(`!!document.querySelector('#panel-components .evaluate [role=alert]')`)).toBe(false);
    await panel.eval(`(document.querySelector('#panel-components [aria-label="Log to console: the result of the expression"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('panel-app [role=status]').textContent.trim()`)).toBe('Logged to console');

    await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    await app.evaluate(() => (document.querySelector('button.increment-btn') as HTMLButtonElement).click());
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('#panel-timeline [role=option] .timeline-title')].map((t) => t.textContent.trim())`)).toContain('click → increment()');
    panel.close();
  });
});
