import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, expectAppSource, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The Components inspector in real DevTools: selection goes through inspectedWindow.eval and getCustomElementInfo on the host.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ATTRIBUTE_NAMES = `[...document.querySelectorAll(${js(`${INSPECTOR} .attribute-name`)})].map((n) => n.textContent.trim())`;
const HAS_ATTRIBUTES_SECTION = `[...document.querySelectorAll(${js(`${INSPECTOR} .section-title`)})].some((t) => t.textContent.trim() === 'Custom attributes')`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe(name);
}

test.describe('Components inspector in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('lists only real custom attributes, never the custom element itself', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4173/');
    await expect(app.locator('shadow-card')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'shadow-card');
    await expect.poll(() => panel.eval<boolean>(HAS_ATTRIBUTES_SECTION)).toBe(true);
    await panel.eval(`(() => { const h = [...document.querySelectorAll(${js(`${INSPECTOR} .section-header`)})].find((h) => h.textContent.includes('Custom attributes')); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    await expect.poll(() => panel.eval<string[]>(ATTRIBUTE_NAMES)).toEqual(['highlight']);

    await select(panel, 'user-card');
    await panel.eval('new Promise((r) => setTimeout(r, 500))');
    expect(await panel.eval<boolean>(HAS_ATTRIBUTES_SECTION)).toBe(false);
    panel.close();
  });

  test('Open in Sources lands on the component class file through the source map', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4173/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'user-card');
    const open = `document.querySelector(${js(`${INSPECTOR} button[aria-label="Open component class in Sources panel"]`)})`;
    await expect.poll(() => panel.eval<boolean>(`!!${open} && ${open}.getAttribute('aria-disabled') !== 'true'`)).toBe(true);
    await panel.eval(`(${open}.click(), true)`);

    const devtools = await frontend(port);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
    await expectAppSource(devtools, /user-card\.ts /);
    devtools.close();
    panel.close();
  });
});
