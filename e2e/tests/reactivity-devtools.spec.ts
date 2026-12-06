import { test, expect, type BrowserContext } from '@playwright/test';
import { frontend, launchWithDevTools, openInternals, SELECTED_PANEL, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Drives the real chrome.devtools path (see store-devtools.spec.ts): devtools.ts injects the hook and the
// Reactivity section loads through inspectedWindow.eval, on the production fixture build.

const PROD_URL = 'http://localhost:4174/';
const js = JSON.stringify;
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ROW = (id: string) => `document.querySelector('section.reactivity [id=${js(`tree-${id}`)}]')`;

async function altEnter(panel: Cdp) {
  for (const type of ['rawKeyDown', 'keyUp']) {
    await panel.send('Input.dispatchKeyEvent', { type, modifiers: 1, code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
  }
}

test.describe('Reactivity section in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('loads user-card dependencies through inspectedWindow.eval and Alt+Enter jumps to the Template row', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(PROD_URL);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(COMPONENT_ID('user-card')), { timeout: 10000 }).toBeTruthy();
    const id = await panel.eval<string>(COMPONENT_ID('user-card'));

    await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent`)).toBe('user-card');
    await panel.eval(openInternals());
    await panel.eval(`(() => { const h = document.querySelector('[data-section="reactivity"]'); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    await expect.poll(() => panel.eval<string>(`${ROW('name')}?.getAttribute('aria-label')`), { timeout: 10000 }).toBe('name, 2 used by');
    expect(await panel.eval<string>(`${ROW('initials')}?.getAttribute('aria-label')`)).toBe('initials, getter, 1 read, 1 used by');

    const entryId = await panel.eval<string>(`document.querySelector('section.reactivity [id^="tree-initials:usedBy:binding-"]').id`);
    const bindingId = entryId.split(':').at(-1);
    await panel.eval(`(document.getElementById(${js(entryId)}).focus(), true)`);
    await altEnter(panel);
    await expect.poll(() => panel.eval<string>(`document.activeElement?.closest('[data-binding-id]')?.getAttribute('data-binding-id')`)).toBe(bindingId);

    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();
    panel.close();
  });

  test('a burst of property changes on the page reloads the expanded section once', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(PROD_URL);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(COMPONENT_ID('user-card')), { timeout: 10000 }).toBeTruthy();
    const id = await panel.eval<string>(COMPONENT_ID('user-card'));
    await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent`)).toBe('user-card');
    await panel.eval(openInternals());
    await panel.eval(`(() => { const h = document.querySelector('[data-section="reactivity"]'); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    await expect.poll(() => panel.eval<string>(`${ROW('name')}?.getAttribute('aria-label')`), { timeout: 10000 }).toBe('name, 2 used by');

    await app.evaluate(() => {
      const w = window as any;
      const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const original = hook.getReactivity;
      w.__reactivityCalls = 0;
      hook.getReactivity = (...args: unknown[]) => {
        w.__reactivityCalls++;
        return original.apply(hook, args);
      };
    });
    await app.waitForTimeout(1500);
    expect(await app.evaluate(() => (window as any).__reactivityCalls)).toBe(0);

    await app.evaluate(() => {
      const vm = (document.querySelector('user-card') as any).$au['au:resource:custom-element'].viewModel;
      vm.name = 'Ada Lovelace';
      vm.name = 'Grace Hopper';
      vm.name = 'Alan Turing';
    });
    await expect.poll(() => app.evaluate(() => (window as any).__reactivityCalls), { timeout: 10000 }).toBe(1);
    await app.waitForTimeout(1500);
    expect(await app.evaluate(() => (window as any).__reactivityCalls)).toBe(1);
    expect(await panel.eval<string>(`${ROW('initials')}?.getAttribute('aria-label')`)).toBe('initials, getter, 1 read, 1 used by');
    panel.close();
  });

  test('Alt+Enter on a Components tree row reveals the host in Elements', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(PROD_URL);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(COMPONENT_ID('user-card')), { timeout: 10000 }).toBeTruthy();
    const id = await panel.eval<string>(COMPONENT_ID('user-card'));
    await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).focus(), true)`);
    await altEnter(panel);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('elements');
    await expect.poll(() => devtools.eval<string>(`(async () => {
      const UI = await import('./ui/legacy/legacy.js');
      const SDK = await import('./core/sdk/sdk.js');
      return UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode)?.localName();
    })()`)).toBe('user-card');
    devtools.close();
    panel.close();
  });
});
