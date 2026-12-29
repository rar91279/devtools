import { test, expect, type BrowserContext } from '@playwright/test';
import { connectSidebar, frontend, inspectInElements, launchWithDevTools, SELECTED_PANEL, showPanel, type Cdp } from '../helpers/devtools-cdp';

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

/** The steps of a group as [nesting level in the list structure, text] */
const STEPS = (property: string, group: string) => `[...${ROW(property)}.querySelectorAll('.flow-${group} .flow-hop')].map((hop) => {
  let level = -1;
  for (let list = hop.closest('.flow-steps'); list; list = list.parentElement.closest('.flow-steps')) level++;
  return [level, hop.textContent.replace(/\\s+/g, ' ').trim()];
})`;
/** The row's own reasons, which stand above the groups */
const OWN_REASONS = (property: string) => `[...${ROW(property)}.querySelectorAll('.flow-groups > .flow-reason')].map((p) => p.textContent.trim())`;
const OPEN_ROW = (property: string) => `(${HEAD(property)}.getAttribute('aria-expanded') !== 'true' && ${HEAD(property)}.click(), true)`;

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
      'Comes from app.counter value.two-way="counter"',
      expect.stringContaining('Reacts here'),
      expect.stringContaining('Goes to'),
    ]);
    expect(await panel.eval<[number, string][]>(STEPS('value', 'reacts'))).toEqual([
      [0, 'valueChanged()'],
      [0, '@watch logValue()'],
      [0, 'get doubled'],
      [1, '<span class="counter-value"> title toView'],
    ]);
    expect(await panel.eval<string>(GROUP_TEXTS('value') + '[2]')).toContain('counter-badge.count toView reacts: countChanged()');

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
    const written = 'Written by the view (fromView); changing it in code updates nothing.';
    await expect.poll(() => panel.eval<string[]>(GROUP_TEXTS('parity'))).toEqual(['Comes from counter-badge.parity fromView']);
    expect(await panel.eval<string[]>(OWN_REASONS('parity'))).toEqual([written]);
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
    expect(groups[0]).toBe('Comes from app.counter value.two-way="counter"');
    expect(await panel.eval<[number, string][]>(STEPS('value', 'reacts'))).toEqual([
      [0, 'valueChanged()'],
      [0, 'get doubled'],
      [1, '<span class="counter-value"> title toView'],
    ]);
    expect(groups[2]).toContain('counter-badge.count toView reacts: countChanged()');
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

    expect(await panel.eval<[number, string][]>(STEPS('doubled', 'from'))).toEqual([
      [0, expect.stringMatching(/^reads value -?\d+$/)],
      [1, 'app.counter value.two-way="counter" twoWay'],
    ]);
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
    expect(await panel.eval<[number, string][]>(STEPS('user', 'to'))).toEqual([
      [0, 'if · open'],
      [1, '<p class="flow-card"> text'],
    ]);
    panel.close();
  });

  test("Template and Reactivity list what is bound in the default content of a slot on Aurelia 1", async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${V1_URL}panels?slots`);
    await expect(app.locator('.panel-default .info-hint')).toHaveText('Default help');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel, 'info-panel');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('hint')}`), { timeout: 10000 }).toBe(true);
    await panel.eval(OPEN_ROW('hint'));
    const steps = () => panel.eval<[number, string][]>(STEPS('hint', 'to')).then((list) => list.map(([, text]) => text));
    await expect.poll(steps).toEqual(['<i class="info-hint"> text toView', expect.stringContaining('help-text.text')]);
    for (const section of ['internals', 'template']) {
      const header = `document.querySelector('#panel-components inspector-view [data-section="${section}"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${header}`)).toBe(true);
      await panel.eval(`(${header}.getAttribute('aria-expanded') !== 'true' && ${header}.click(), true)`);
    }
    const rows = `[...document.querySelectorAll('#panel-components inspector-view .binding-row .binding-expr')].map((el) => el.textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(rows), { timeout: 10000 }).toEqual(['title', 'more()', 'hint']);
    panel.close();
  });

  for (const [fixture, url] of [['Aurelia 2', PROD_URL], ['Aurelia 1', V1_URL]]) test(`user-card's email comes from users[0] in one step and its getter goes to the avatar element on ${fixture}`, async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel, 'user-card');
    await expect.poll(() => panel.eval<boolean>(`!!${HEAD('email')}`), { timeout: 10000 }).toBe(true);
    await panel.eval(OPEN_ROW('email'));
    await expect.poll(() => panel.eval<[number, string][]>(STEPS('email', 'from'))).toEqual([[0, 'app.users[0].email email.bind="user.email"']]);
    expect(await panel.eval<string>(`${ROW('email')}.querySelector('.flow-from .flow-hop').title`)).toContain('repeat.for="user of users", item 1 of 2');
    expect(await panel.eval<string>(`${ROW('email')}.querySelector('.flow-from .flow-link').getAttribute('aria-label')`)).toBe('app.users[0].email, repeat.for="user of users", item 1 of 2');
    expect(await panel.eval<[number, string][]>(STEPS('email', 'to'))).toEqual([[0, '<p class="user-email"> text']]);
    expect(await panel.eval<string>(`${ROW('email')}.querySelector('.flow-to .flow-hop').title`)).toContain('The text of this element shows the value.');
    await panel.eval(OPEN_ROW('name'));
    const steps = await panel.eval<[number, string][]>(STEPS('name', 'reacts'));
    expect(steps.map(([level, step]) => [level, step.replace(/ toView$/, '')])).toContainEqual([1, '<div class="user-avatar"> text']);
    panel.close();
  });

  for (const [fixture, url] of [['Aurelia 2', PROD_URL], ['Aurelia 1', V1_URL]]) test(`flow-chain's name says it is one-time, names its own input as a writer and shows its value on the reads step on ${fixture}`, async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${url}?flow`);
    await expect(app.locator('.flow-chain-line')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel, 'flow-chain');
    await expect.poll(() => panel.eval<boolean>(`!!${HEAD('name')}`), { timeout: 10000 }).toBe(true);
    await panel.eval(OPEN_ROW('name'));
    await expect.poll(() => panel.eval<string[]>(OWN_REASONS('name'))).toEqual(['One time: later changes in the parent do not arrive.']);
    expect(await panel.eval<[number, string][]>(STEPS('name', 'from'))).toEqual([
      [0, 'app.users[0].name name.one-time="users[0].name"'],
      [0, '<input class="flow-chain-name"> value twoWay'],
    ]);
    expect(await panel.eval<[number, string][]>(STEPS('name', 'to'))).toEqual([[0, '<input class="flow-chain-name"> value twoWay']]);
    // Aurelia 1 has no row for a getter that only other getters read
    if (fixture === 'Aurelia 1') return panel.close();

    await panel.eval(OPEN_ROW('upper'));
    const value = `${ROW('upper')}.querySelector('.flow-from .flow-value')?.textContent.trim()`;
    await expect.poll(() => panel.eval<string>(value)).toBe(js(await app.locator('.flow-chain-name').inputValue()));
    const nested = await panel.eval<[number, string][]>(STEPS('upper', 'from'));
    expect(nested[1]).toEqual([1, 'app.users[0].name name.one-time="users[0].name" oneTime One time: later changes in the parent do not arrive.']);
    await app.locator('.flow-chain-name').fill('Grace');
    await expect.poll(() => panel.eval<string>(value), { timeout: 10000 }).toBe('"Grace"');
    panel.close();
  });

  // Aurelia 2 only: on Aurelia 1 the chain ends at the first getter that only another getter reads
  test('every nested level starts further right in the Elements pane at 280 px on Aurelia 2', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${PROD_URL}?flow`);
    await expect(app.locator('.flow-chain-line')).toBeVisible();
    const devtools = await inspectInElements(port, 'flow-chain');
    const pane = await connectSidebar(port);
    await expect.poll(() => pane.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`), { timeout: 15000 }).toBe('flow-chain');
    await pane.eval(`(document.body.style.width = '280px', true)`);
    await pane.eval(`(() => { const h = document.querySelector('[data-section="reactivity"]'); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    await expect.poll(() => pane.eval<boolean>(`!!${HEAD('name')}`), { timeout: 10000 }).toBe(true);
    await pane.eval(OPEN_ROW('name'));
    await expect.poll(() => pane.eval<[number, string][]>(STEPS('name', 'reacts'))).toHaveLength(7);
    const lefts = await pane.eval<number[]>(`[...${ROW('name')}.querySelectorAll('.flow-reacts .flow-hop')].map((hop) => hop.getBoundingClientRect().left)`);
    for (let i = 1; i < lefts.length; i++) expect(lefts[i]).toBeGreaterThan(lefts[i - 1]);
    expect(await pane.eval<boolean>(`(() => { const s = document.querySelector('section.reactivity'); return s.clientWidth <= 280 && s.scrollWidth <= s.clientWidth && [...s.querySelectorAll('.flow-hop > *')].every((el) => el.getBoundingClientRect().right <= s.getBoundingClientRect().right + 1); })()`)).toBe(true);
    pane.close();
    devtools.close();
  });

  for (const [fixture, url, property, outer] of [['Aurelia 1', `${V1_URL}?stress`, 'stressOn', 'if · stress toView'], ['Aurelia 2', PROD_URL, 'showSlow', 'if · (!many) toView']]) test(`app lists ${property}, read only inside an if view, and it goes to the inner if on ${fixture}`, async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await openCounterReactivity(panel, 'app');
    await expect.poll(() => panel.eval<boolean>(`!!${ROW(property)}`), { timeout: 10000 }).toBe(true);
    expect(await panel.eval<string>(`${HEAD(property)}.querySelector('.flow-kind').textContent.trim()`)).toBe('property');
    await panel.eval(OPEN_ROW(property));
    await expect.poll(() => panel.eval<[number, string][]>(STEPS(property, 'to')), { timeout: 10000 }).toEqual([
      [0, outer],
      [1, `if · ${property} toView`],
    ]);
    panel.close();
  });

  for (const [fixture, url] of [['Aurelia 2', PROD_URL], ['Aurelia 1', V1_URL]]) test(`the Elements pane shows the nested steps at 280 px with Internals collapsed on ${fixture}`, async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('counter').first()).toBeVisible();
    const devtools = await inspectInElements(port, 'counter');
    const pane = await connectSidebar(port);
    await expect.poll(() => pane.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`), { timeout: 15000 }).toBe('counter');
    await pane.eval(`(document.body.style.width = '280px', true)`);
    await pane.eval(`(() => { const h = document.querySelector('[data-section="reactivity"]'); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    await expect.poll(() => pane.eval<boolean>(`!!${HEAD('value')}`), { timeout: 10000 }).toBe(true);
    await pane.eval(OPEN_ROW('value'));
    expect(await pane.eval<string>(`document.querySelector('[data-section="internals"]').getAttribute('aria-expanded')`)).toBe('false');
    const nested = `[...${ROW('value')}.querySelectorAll('.flow-reacts li')].find((li) => li.querySelector('.flow-hop').textContent.trim() === 'get doubled')?.querySelector('li .flow-target')?.textContent.trim()`;
    await expect.poll(() => pane.eval<string>(nested)).toBe('<span class="counter-value"> title');
    expect(await pane.eval<boolean>(`(() => { const s = document.querySelector('section.reactivity'); return s.clientWidth <= 280 && s.scrollWidth <= s.clientWidth && [...s.querySelectorAll('.flow-hop > *')].every((el) => el.getBoundingClientRect().right <= s.getBoundingClientRect().right + 1); })()`)).toBe(true);
    pane.close();
    devtools.close();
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
