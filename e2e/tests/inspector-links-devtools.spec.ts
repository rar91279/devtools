import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, expectAppSource, frontend, launchWithDevTools, openInternals, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Links from the inspector and the Services detail to Components, the Router tab, Elements and Sources, in real DevTools.

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const SELECTED_COMPONENT = `document.querySelector('#panel-components [role=treeitem][aria-selected="true"] .node-name')?.textContent.trim()`;
const SELECTED_NODE = `(async () => {
  const UI = await import('./ui/legacy/legacy.js');
  const SDK = await import('./core/sdk/sdk.js');
  const node = UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode);
  return node ? node.localName() + '.' + node.getAttribute('class') : null;
})()`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

async function expand(panel: Cdp, section: string) {
  await panel.eval(openInternals(INSPECTOR));
  const header = `document.querySelector(${js(`${INSPECTOR} [data-section="${section}"]`)})`;
  await expect.poll(() => panel.eval<boolean>(`!!${header}`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${header}.getAttribute('aria-expanded') !== 'true' && ${header}.click(), true)`);
}

test.describe('Inspector links in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('a container owner link selects the owner component in Components', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('service-scope')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'counter');
    await expand(panel, 'dependencies');
    const owner = `[...document.querySelectorAll(${js(`${INSPECTOR} .container-tree button.container-owner`)})].at(-1)`;
    await expect.poll(() => panel.eval<string>(`${owner}?.getAttribute('aria-label')`), { timeout: 10000 }).toBe('Select app in Components');
    await panel.eval(`(${owner}.click(), true)`);
    await expect.poll(() => panel.eval<string>(SELECTED_COMPONENT)).toBe('app');
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe('app');
    panel.close();
  });

  test('Show in Router selects the route of the routed component', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/users/1`);
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'user-detail');
    await expand(panel, 'route');
    const show = `document.querySelector(${js(`${INSPECTOR} button[aria-label="Show in Router: /users/1"]`)})`;
    await expect.poll(() => panel.eval<boolean>(`!!${show}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${show}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${VM}.activeTab`)).toBe('router');
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-router [role="treeitem"][aria-selected="true"]')?.getAttribute('aria-label')`)).toMatch(/^users\/:id,/);
    await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label')`)).toMatch(/^users\/:id,/);
    panel.close();
  });

  test('Reveal in Elements on a slot selects the projected element', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('static-badge b.static-badge-label')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'static-badge');
    await expand(panel, 'slots');
    const reveal = `document.querySelector(${js(`${INSPECTOR} button[aria-label="Reveal default slot content in Elements"]`)})`;
    await expect.poll(() => panel.eval<boolean>(`!!${reveal}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${reveal}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('elements');
    await expect.poll(() => devtools.eval<string>(SELECTED_NODE)).toBe('b.static-badge-label');
    devtools.close();
    panel.close();
  });

  test('Open in Sources on a Services registration opens its class file', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    await expect(app.locator('service-scope')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    await panel.eval(`(${VM}.activeTab = 'services', true)`);

    const container = `document.querySelector('#panel-services [role="treeitem"][aria-label^="service-scope,"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${container}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${container}.querySelector(".node-name").click(), true)`);
    // The fixture build minifies class names and publishes the real ones
    const name = await app.evaluate(() => (window as any).__fixtureServiceNames.ScopedCounter as string);
    const option = `document.querySelector('#panel-services [role="option"][aria-label^="${name},"]')`;
    await expect.poll(() => panel.eval<boolean>(`!!${option}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${option}.click(), true)`);
    const open = `document.querySelector('#panel-services button[aria-label="Open ${name} in Sources"]')`;
    await expect.poll(() => panel.eval<string>(`${open}?.title`)).toBe(`Open the ${name} class in Sources (Alt+O)`);
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /services\.ts /);
    devtools.close();
    panel.close();
  });
});
