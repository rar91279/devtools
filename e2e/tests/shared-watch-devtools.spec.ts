import { test, expect, type BrowserContext } from '@playwright/test';
import { connectSidebar, inspectInElements, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The panel and the Elements pane watch the same component; the panel moving on must not stop the pane's live values.

const js = JSON.stringify;
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const VALUE = (scope: string, name: string) =>
  `[...document.querySelectorAll(${js(`${scope} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})?.querySelector('.property-value')?.textContent.trim() ?? null`;
const COUNTER_VM: Record<number, string> = {
  2: `document.querySelector('counter').$au['au:resource:custom-element'].viewModel`,
  1: `document.querySelector('counter').au.controller.viewModel`,
};

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 15000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

test.describe('One watch per surface in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`the Elements pane keeps live values after the panel selects another component on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const devtools = await inspectInElements(port, 'counter');
      devtools.close();
      const sidebar = await connectSidebar(port);
      await expect.poll(() => sidebar.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('counter');

      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'counter');
      await select(panel, 'app');
      await showPanel(port, 'elements', '/sidebar.html');
      await app.evaluate(`${COUNTER_VM[version]}.value = 42`);
      await expect.poll(() => sidebar.eval<string>(VALUE('sidebar-app inspector-view', 'value')), { timeout: 3000 }).toBe('42');
      await app.evaluate(`${COUNTER_VM[version]}.value = 43`);
      await expect.poll(() => sidebar.eval<string>(VALUE('sidebar-app inspector-view', 'value')), { timeout: 3000 }).toBe('43');
      sidebar.close();
      panel.close();
    });
  }
});
