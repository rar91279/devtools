import { test, expect, type BrowserContext, type ConsoleMessage, type Page } from '@playwright/test';
import { connectSidebar, inspectInElements, launchWithDevTools, openInternals, realKey, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Repeat context and Internals > Scope chain for the second user-card, in real DevTools on both fixtures

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const ROWS = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].filter((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const sectionHeader = (title: string, scope = INSPECTOR) =>
  `[...document.querySelectorAll(${js(`${scope} .section-header`)})].find((h) => h.querySelector('.section-title')?.textContent.trim() === ${js(title)})`;
const rowValue = (section: string, name: string, scope = INSPECTOR) =>
  `[...(${sectionHeader(section, scope)}?.closest('section')?.querySelectorAll('.property-row') ?? [])].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})?.querySelector('.property-value')?.textContent.trim()`;
const frameLabels = (scope: string) => `[...document.querySelectorAll(${js(`${scope} .scope-chain .scope-label`)})].map((l) => l.textContent.trim())`;
const FRAME_LABELS = frameLabels(INSPECTOR);
const REPEAT_FIRST = `${sectionHeader('Repeat context')}?.closest('section')?.querySelector('.property-name')?.textContent.trim()`;
const REPEAT_TEXT = `${sectionHeader('Repeat context')}?.closest('section')?.textContent`;
const ITEM_FRAME = `document.querySelector('${INSPECTOR} .scope-frame[data-frame-kind="repeat"]')`;
const TRUE_FLAGS = `[...${ITEM_FRAME}.querySelectorAll('.property-row')].filter((r) => r.querySelector('.property-value')?.textContent.trim() === 'true').map((r) => r.querySelector('.property-name').textContent.trim()).sort()`;

// Repeat context leaves the flags out; the scope chain is their one place
async function expectFlagsInScopeChain(panel: Cdp) {
  expect(await panel.eval<string>(REPEAT_TEXT)).not.toMatch(/\$(first|last|middle|even|odd)/);
  await panel.eval(`(${ITEM_FRAME}.querySelector('.scope-toggle').click(), true)`);
  await expect.poll(() => panel.eval<string[]>(TRUE_FLAGS)).toEqual(['$last', '$odd']);
}

async function selectSecond(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<number>(`${ROWS(name)}.length`), { timeout: 15000 }).toBeGreaterThan(1);
  await panel.eval(`(${ROWS(name)}[1].querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`${ROWS(name)}[1].getAttribute('aria-selected')`)).toBe('true');
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

/** A real Alt+L on a value of the app's scope logs the page's own array */
async function expectScopeValueLogged(panel: Cdp, app: Page) {
  const logs: ConsoleMessage[] = [];
  app.on('console', (message) => void (message.text().includes('app.users') && logs.push(message)));
  const row = `[...document.querySelectorAll('${INSPECTOR} .scope-frame[data-frame-kind="component"] .property-row')].find((r) => r.querySelector('.property-name').textContent.trim() === 'users')`;
  expect(await panel.eval<string[]>(`[...${row}.querySelectorAll('.row-action')].map((b) => b.getAttribute('aria-label'))`)).toEqual(['Copy users', 'More actions for users']);
  await realKey(panel, 'KeyL', 'l', 1, { target: row, effect: async () => logs.length > 0 });
  await expect.poll(() => logs[0]?.args().at(-1)?.evaluate((value) => Array.isArray(value) && value.length)).toBe(2);
}

async function expandScopeChain(panel: Cdp, scope = INSPECTOR) {
  await panel.eval(openInternals(scope));
  await expect.poll(() => panel.eval<boolean>(`!!${sectionHeader('Scope chain', scope)}`)).toBe(true);
  await panel.eval(`(() => { const h = ${sectionHeader('Scope chain', scope)}; if (h.getAttribute('aria-expanded') === 'false') h.click(); return true; })()`);
}

test.describe('Scope chain in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [build, url] of [['default build', 'http://localhost:4192/'], ['production build', 'http://localhost:4174/']]) {
    test(`Aurelia 2 user-card #2: Repeat context has the item and Scope chain names the repeat and app (${build})`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await selectSecond(panel, 'user-card');

      await expect.poll(() => panel.eval<string>(rowValue('Repeat context', '$index'))).toBe('1');
      expect(await panel.eval<string>(rowValue('Repeat context', 'user'))).toBeTruthy();
      expect(await panel.eval<string>(rowValue('Repeat context', '$previous'))).toBeTruthy();
      expect(await panel.eval<string>(REPEAT_FIRST)).toBe('user');

      await expandScopeChain(panel);
      await expect.poll(() => panel.eval<string[]>(FRAME_LABELS)).toEqual(['user-card view-model', 'repeat.for="user of users" · item 2 of 2', 'app view-model']);
      await expectFlagsInScopeChain(panel);
      await expectScopeValueLogged(panel, app);
      panel.close();
    });
  }

  test('Aurelia 2 toggled-panel under an if: Scope chain names app and offers Select', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('toggled-panel')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(`${ROWS('toggled-panel')}.length`), { timeout: 15000 }).toBe(1);
    await panel.eval(`(${ROWS('toggled-panel')}[0].querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('toggled-panel');

    await expandScopeChain(panel);
    await expect.poll(() => panel.eval<string[]>(FRAME_LABELS)).toEqual(['toggled-panel view-model', 'app view-model']);
    expect(await panel.eval<string[]>(`[...document.querySelectorAll(${js(`${INSPECTOR} .scope-chain .scope-select`)})].map((b) => b.getAttribute('aria-label'))`)).toEqual(['Select app view-model in Components']);
    panel.close();
  });

  test('Aurelia 2 role-chip in a with: the with frame is named; counter-badge: frames past the parent component are dimmed after the divider', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?scopes');
    await expect(app.locator('.selected-team role-chip')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(`${ROWS('role-chip')}.length`), { timeout: 15000 }).toBeGreaterThan(1);
    await panel.eval(`(${ROWS('role-chip')}.at(-1).querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('role-chip');
    await expandScopeChain(panel);
    await expect.poll(() => panel.eval<string[]>(FRAME_LABELS)).toEqual(['role-chip view-model', 'with.bind="selectedTeam"', 'app view-model']);

    await panel.eval(`(${ROWS('counter-badge')}[0].querySelector('.node-name').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('counter-badge');
    await expandScopeChain(panel);
    await expect.poll(() => panel.eval<string[]>(FRAME_LABELS)).toEqual(['counter-badge view-model', 'counter view-model', 'app view-model']);
    expect(await panel.eval<string[]>(`[...document.querySelectorAll(${js(`${INSPECTOR} .scope-chain .scope-divider`)})].map((d) => d.textContent.trim() + '|' + d.getAttribute('role'))`)).toEqual(['Reached only with $parent|separator']);
    expect(await panel.eval<boolean[]>(`[...document.querySelectorAll(${js(`${INSPECTOR} .scope-chain .scope-frame`)})].map((f) => f.classList.contains('beyond'))`)).toEqual([false, false, true]);
    panel.close();
  });

  test('Aurelia 2 Elements selection of the second team div: Repeat context has its team and Scope chain starts at its repeat item', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?scopes');
    await expect(app.locator('.team').nth(1)).toBeVisible();
    const devtools = await inspectInElements(port, '.team ~ .team');
    const sidebar = await connectSidebar(port);
    const pane = 'sidebar-app inspector-view';
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${pane} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('app');
    await expect.poll(() => sidebar.eval<string>(rowValue('Repeat context', '$index', pane))).toBe('1');
    expect(await sidebar.eval<string>(rowValue('Repeat context', 'team', pane))).toContain('Docs');
    await expandScopeChain(sidebar, pane);
    await expect.poll(async () => (await sidebar.eval<string[]>(frameLabels(pane)))[0]).toBe('repeat.for="team of teams" · item 2 of 2');
    devtools.close();
    sidebar.close();
  });

  test('Aurelia 1 user-card #2: Repeat context has the item and Scope chain names the repeat', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('user-card').nth(1)).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await selectSecond(panel, 'user-card');

    await expect.poll(() => panel.eval<string>(rowValue('Repeat context', '$index'))).toBe('1');
    expect(await panel.eval<string>(rowValue('Repeat context', 'user'))).toBeTruthy();
    expect(await panel.eval<string>(REPEAT_FIRST)).toBe('user');

    await expandScopeChain(panel);
    await expect.poll(() => panel.eval<string[]>(FRAME_LABELS)).toEqual(['user-card view-model', 'repeat.for="user of users" · item 2 of 2', 'app view-model']);
    await expectFlagsInScopeChain(panel);
    await expectScopeValueLogged(panel, app);
    panel.close();
  });

  test('Aurelia 1 Elements selection inside a with: the pane shows the with item and Scope chain starts at the with', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('div.first-user')).toHaveText('John Doe');
    const devtools = await inspectInElements(port, 'div.first-user');
    const sidebar = await connectSidebar(port);
    const pane = 'sidebar-app inspector-view';
    // Aurelia 1 keeps no controller on the app's host (body), so the pane names the binding context rather than app
    await expect.poll(() => sidebar.eval<string>(rowValue('Repeat context', 'name', pane)), { timeout: 10000 }).toBe('"John Doe"');
    await expandScopeChain(sidebar, pane);
    await expect.poll(async () => (await sidebar.eval<string[]>(frameLabels(pane)))[0]).toBe('with.bind="users[0]"');
    devtools.close();
    sidebar.close();
  });

  test('Aurelia 1 Elements selection of a message-log li: Repeat context has its message and Scope chain starts at its repeat item', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/about');
    await expect(app.locator('message-log')).toBeVisible();
    await app.evaluate(() => {
      const w = window as any;
      w.__fixtureEa.publish('counter:changed', { value: 1 });
      w.__fixtureEa.publish('counter:changed', { value: 2 });
    });
    await expect(app.locator('message-log li')).toHaveCount(2);
    const devtools = await inspectInElements(port, 'message-log li:nth-child(2)');
    const sidebar = await connectSidebar(port);
    const pane = 'sidebar-app inspector-view';
    await expect.poll(() => sidebar.eval<string>(`document.querySelector('${pane} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('message-log');
    await expect.poll(() => sidebar.eval<string>(rowValue('Repeat context', '$index', pane))).toBe('1');
    expect(await sidebar.eval<string>(rowValue('Repeat context', 'message', pane))).toBeTruthy();
    await expandScopeChain(sidebar, pane);
    await expect.poll(async () => (await sidebar.eval<string[]>(frameLabels(pane))).slice(0, 2)).toEqual(['repeat.for="message of messages" · item 2 of 2', 'message-log view-model']);
    expect(await sidebar.eval<string>(`document.querySelector('${pane} .scope-intro')?.textContent.trim()`)).toBe('Bindings on <li> look up names in these scopes, nearest first.');
    devtools.close();
    sidebar.close();
  });
});
