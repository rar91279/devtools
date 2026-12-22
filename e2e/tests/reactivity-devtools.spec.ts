import { test, expect, type BrowserContext } from '@playwright/test';
import { frontend, launchWithDevTools, openInternals, SELECTED_PANEL, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Drives the real chrome.devtools path (see store-devtools.spec.ts): devtools.ts injects the hook and the
// Reactivity section loads through inspectedWindow.eval, on the production fixture build (and the v1 fixture).

const PROD_URL = 'http://localhost:4174/';
const js = JSON.stringify;
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const V1_URL = 'http://localhost:4175/';
const ROW = (property: string) => `document.querySelector('section.reactivity [data-flow-property=${js(property)}]')`;
const HEAD = (property: string) => `${ROW(property)}?.querySelector('.flow-head')`;
const GROUP_TEXTS = (property: string) => `[...${ROW(property)}.querySelectorAll('.flow-group')].map((g) => g.textContent.replace(/\\s+/g, ' ').trim())`;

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

  async function openCounterReactivity(panel: Cdp, name = 'counter') {
    await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
    const id = await panel.eval<string>(COMPONENT_ID(name));
    await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent`)).toBe(name);
    await panel.eval(openInternals());
    await panel.eval(`(() => { const h = document.querySelector('[data-section="reactivity"]'); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
  }

  test("loads Main Counter's data flow through inspectedWindow.eval and a hop selects app", async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(PROD_URL);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel);
    await expect.poll(() => panel.eval<string>(`${HEAD('value')}?.textContent.replace(/\\s+/g, ' ').trim()`), { timeout: 10000 }).toBe('value bindable twoWay');
    expect(await panel.eval<string[]>(GROUP_TEXTS('value'))).toEqual([
      'Comes from app · counter value.two-way="counter"',
      'Reacts here valueChanged()@watch logValue()get doubled',
      expect.stringContaining('Goes to'),
    ]);
    expect(await panel.eval<string>(GROUP_TEXTS('value') + '[2]')).toContain('counter-badge · count toView reacts: countChanged()');

    await panel.eval(`(${ROW('value')}.querySelector('.flow-from .flow-link').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent`)).toBe('app');
    await expect.poll(() => panel.eval<string>(`document.activeElement?.closest('[data-flow-property]')?.getAttribute('data-flow-property')`), { timeout: 10000 }).toBe('counter');
    expect(await panel.eval<string>(`${HEAD('counter')}.getAttribute('aria-expanded')`)).toBe('true');

    const devtools = await frontend(port);
    expect(await devtools.eval<string>(SELECTED_PANEL)).toMatch(/Aurelia$/);
    devtools.close();
    panel.close();
  });

  test("lists counter's fromView parity under Comes from and titles it as written by the view", async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(PROD_URL);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel);
    await expect.poll(() => panel.eval<boolean>(`!!${HEAD('parity')}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(() => { const h = ${HEAD('parity')}; if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    await expect.poll(() => panel.eval<string[]>(GROUP_TEXTS('parity'))).toEqual(['Comes from counter-badge · parity fromView']);
    const written = 'Written by the view (fromView); changing it in code updates nothing.';
    expect(await panel.eval<string>(`${HEAD('parity')}.querySelector('.flow-name').title`)).toBe(written);
    const propertyTitle = `[...document.querySelectorAll('#panel-components inspector-view .property-row .property-name')].find((n) => n.textContent.trim() === 'parity')?.title ?? null`;
    await expect.poll(() => panel.eval<string | null>(propertyTitle)).toBe(written);
    panel.close();
  });

  test('the Aurelia 1 counter shows twoWay, Comes from app and the Aurelia 2 note', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(V1_URL);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel);
    await expect.poll(() => panel.eval<string>(`${HEAD('value')}?.textContent.replace(/\\s+/g, ' ').trim()`), { timeout: 10000 }).toBe('value bindable twoWay');
    const groups = await panel.eval<string[]>(GROUP_TEXTS('value'));
    expect(groups[0]).toBe('Comes from app · counter value.two-way="counter"');
    expect(groups[1]).toBe('Reacts here valueChanged()get doubled');
    expect(groups[2]).toContain('counter-badge · count toView reacts: countChanged()');
    expect(await panel.eval<string>(`document.querySelector('section.reactivity .flow-note')?.textContent.trim()`)).toBe('@watch and getter dependencies need Aurelia 2.');
    panel.close();
  });

  for (const [fixture, url] of [['Aurelia 2', PROD_URL], ['Aurelia 1', V1_URL]]) test(`walks from counter's value to its doubled getter row and back on ${fixture}`, async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel);
    const getterLink = `[...${ROW('value')}.querySelectorAll('.flow-reacts button')].find((b) => b.textContent.trim() === 'get doubled')`;
    await expect.poll(() => panel.eval<string | null>(`${getterLink}?.getAttribute('aria-label') ?? null`), { timeout: 10000 }).toBe('Show the doubled row');
    await panel.eval(`(${HEAD('doubled')}.getAttribute('aria-expanded') === 'true' && ${HEAD('doubled')}.click(), true)`);
    await panel.eval(`(${getterLink}.click(), true)`);
    const focused = `document.activeElement?.closest('[data-flow-property]')?.getAttribute('data-flow-property')`;
    await expect.poll(() => panel.eval<string>(focused)).toBe('doubled');
    expect(await panel.eval<string[]>(`[${HEAD('doubled')}.getAttribute('aria-expanded'), ${HEAD('doubled')}.querySelector('.flow-kind').textContent.trim()]`)).toEqual(['true', 'getter']);

    const readsLink = `[...${ROW('doubled')}.querySelectorAll('.flow-from .flow-link')].find((b) => b.textContent.trim() === 'reads value')`;
    await panel.eval(`(${HEAD('value')}.getAttribute('aria-expanded') === 'true' && ${HEAD('value')}.click(), true)`);
    await panel.eval(`(${readsLink}.click(), true)`);
    await expect.poll(() => panel.eval<string>(focused)).toBe('value');
    expect(await panel.eval<string>(`${HEAD('value')}.getAttribute('aria-expanded')`)).toBe('true');
    panel.close();
  });

  for (const [fixture, url] of [['Aurelia 2', PROD_URL], ['Aurelia 1', V1_URL]]) test(`flow-card's user goes to the if on open and one step in to the text on ${fixture}`, async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${url}?flow`);
    await expect(app.locator('flow-card p')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel, 'flow-card');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('user')}?.querySelector('.flow-to .flow-hop')`), { timeout: 10000 }).toBe(true);
    expect(await panel.eval<string[][]>(`[...${ROW('user')}.querySelectorAll('.flow-to .flow-hop')].map((d) => [d.style.getPropertyValue('--depth'), d.textContent.replace(/\\s+/g, ' ').trim()])`)).toEqual([
      ['0', 'if · open'],
      ['1', 'p · text'],
    ]);
    panel.close();
  });

  for (const [fixture, url, property, outer] of [['Aurelia 1', `${V1_URL}?stress`, 'stressOn', 'if · stress toView'], ['Aurelia 2', PROD_URL, 'showSlow', 'if · (!many) toView']]) test(`app lists ${property}, read only inside an if view, and it goes to the inner if on ${fixture}`, async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel, 'app');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW(property)}`), { timeout: 10000 }).toBe(true);
    expect(await panel.eval<string>(`${HEAD(property)}.querySelector('.flow-kind').textContent.trim()`)).toBe('property');
    await panel.eval(`(${HEAD(property)}.getAttribute('aria-expanded') !== 'true' && ${HEAD(property)}.click(), true)`);
    await expect.poll(() => panel.eval<string[][]>(`[...${ROW(property)}.querySelectorAll('.flow-to .flow-hop')].map((d) => [d.style.getPropertyValue('--depth'), d.textContent.replace(/\\s+/g, ' ').trim()])`), { timeout: 10000 }).toEqual([
      ['0', outer],
      ['1', `if · ${property} toView`],
    ]);
    panel.close();
  });

  test('a burst of property changes on the page reloads the expanded section once', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(PROD_URL);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel, 'user-card');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('name')}`), { timeout: 10000 }).toBe(true);

    await app.evaluate(() => {
      const w = window as any;
      const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const original = hook.getDataFlow;
      w.__dataFlowCalls = 0;
      hook.getDataFlow = (...args: unknown[]) => {
        w.__dataFlowCalls++;
        return original.apply(hook, args);
      };
    });
    // a check that an unchanged page is not read again: give a late read time to happen
    await app.waitForTimeout(1500);
    expect(await app.evaluate(() => (window as any).__dataFlowCalls)).toBe(0);

    await app.evaluate(() => {
      const vm = (document.querySelector('user-card') as any).$au['au:resource:custom-element'].viewModel;
      vm.name = 'Ada Lovelace';
      vm.name = 'Grace Hopper';
      vm.name = 'Alan Turing';
    });
    await expect.poll(() => app.evaluate(() => (window as any).__dataFlowCalls), { timeout: 10000 }).toBe(1);
    // a check that the three writes cause one read only: give a second read time to happen
    await app.waitForTimeout(1500);
    expect(await app.evaluate(() => (window as any).__dataFlowCalls)).toBe(1);
    expect(await panel.eval<boolean>(`!!${ROW('name')}`)).toBe(true);
    panel.close();
  });

  for (const [fixture, url] of [['Aurelia 2', PROD_URL], ['Aurelia 1', V1_URL]]) test(`Alt+Enter on a Components tree row reveals the host in Elements on ${fixture}`, async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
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
