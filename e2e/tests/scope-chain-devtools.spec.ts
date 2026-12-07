import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openInternals, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Repeat context and Internals > Scope chain for the second user-card, in real DevTools on both fixtures

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const ROWS = (name: string) => `[...document.querySelectorAll('[role=treeitem]')].filter((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const sectionHeader = (title: string) =>
  `[...document.querySelectorAll(${js(`${INSPECTOR} .section-header`)})].find((h) => h.querySelector('.section-title')?.textContent.trim() === ${js(title)})`;
const rowValue = (section: string, name: string) =>
  `[...(${sectionHeader(section)}?.closest('section')?.querySelectorAll('.property-row') ?? [])].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})?.querySelector('.property-value')?.textContent.trim()`;
const FRAME_LABELS = `[...document.querySelectorAll(${js(`${INSPECTOR} .scope-chain .scope-label`)})].map((l) => l.textContent.trim())`;

async function selectSecond(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<number>(`${ROWS(name)}.length`), { timeout: 15000 }).toBeGreaterThan(1);
  await panel.eval(`(${ROWS(name)}[1].querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`${ROWS(name)}[1].getAttribute('aria-selected')`)).toBe('true');
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe(name);
}

async function expandScopeChain(panel: Cdp) {
  await panel.eval(openInternals(INSPECTOR));
  await expect.poll(() => panel.eval<boolean>(`!!${sectionHeader('Scope chain')}`)).toBe(true);
  await panel.eval(`(() => { const h = ${sectionHeader('Scope chain')}; if (h.getAttribute('aria-expanded') === 'false') h.click(); return true; })()`);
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

  for (const [build, url] of [['default build', 'http://localhost:4173/'], ['production build', 'http://localhost:4174/']]) {
    test(`Aurelia 2 user-card #2: Repeat context has the item and Scope chain names the repeat and app (${build})`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await selectSecond(panel, 'user-card');

      await expect.poll(() => panel.eval<string>(rowValue('Repeat context', '$index'))).toBe('1');
      expect(await panel.eval<string>(rowValue('Repeat context', 'user'))).toBeTruthy();

      await expandScopeChain(panel);
      await expect.poll(() => panel.eval<string[]>(FRAME_LABELS)).toEqual(['user-card view-model', 'repeat.for="user of users" · item 2 of 2', 'app view-model']);
      panel.close();
    });
  }

  test('Aurelia 2 toggled-panel under an if: Scope chain names app and offers Select', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4173/');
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
    await app.goto('http://localhost:4173/?scopes');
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

  test('Aurelia 1 user-card #2: Repeat context has the item', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('user-card').nth(1)).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await selectSecond(panel, 'user-card');

    await expect.poll(() => panel.eval<string>(rowValue('Repeat context', '$index'))).toBe('1');
    expect(await panel.eval<string>(rowValue('Repeat context', 'user'))).toBeTruthy();

    await expandScopeChain(panel);
    await expect.poll(() => panel.eval<string[]>(FRAME_LABELS)).toEqual(['user-card view-model', 'repeat item 2', 'app view-model']);
    panel.close();
  });
});
