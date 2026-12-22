import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Not observed and dirty-checked marks in real DevTools: flow-card's `state` getter is dirty-checked on both
// fixtures (not configurable on Aurelia 2, no @computedFrom on Aurelia 1); the Aurelia 2 fixture is the production build,
// so the hook reads only public observer names.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const expandSection = (id: string) => `(() => {
  const internals = document.querySelector(${js(`${INSPECTOR} [data-section="internals"]`)});
  if (internals?.getAttribute('aria-expanded') === 'false') internals.click();
  const h = document.querySelector(${js(`${INSPECTOR} .section-header[data-section="${id}"]`)});
  if (h && h.getAttribute('aria-expanded') !== 'true') h.click();
  return h?.getAttribute('aria-expanded') ?? '';
})()`;
const NAME = (scope: string, name: string) =>
  `[...document.querySelectorAll(${js(`${INSPECTOR} ${scope}`)})].find((n) => n.textContent.trim() === ${js(name)})`;
const MARK = (scope: string, name: string) => `(() => { const n = ${NAME(scope, name)}; return n ? [n.classList.contains('not-observed'), n.getAttribute('title') ?? ''] : null; })()`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe(name);
}

test.describe('Not observed marks in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url, fix } of [
    { version: 2, url: 'http://localhost:4174/?flow', fix: 'Dirty-checked: Aurelia cannot observe state (its getter is not configurable)' },
    { version: 1, url: 'http://localhost:4175/?flow', fix: "Dirty-checked: Aurelia re-reads state every 120 ms. Add @computedFrom('a', 'b')" },
  ]) {
    test(`marks flow-card's dirty-checked getter and leaves counter's value and injected ea unmarked on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('flow-card p')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');

      await select(panel, 'flow-card');
      await expect.poll(() => panel.eval<string>(expandSection('computed'))).toBe('true');
      await expect.poll(() => panel.eval<[boolean, string] | null>(MARK('.computed-row .property-name', 'state')), { timeout: 10000 }).toEqual([true, expect.stringContaining(fix)]);

      await select(panel, 'counter');
      await expect.poll(() => panel.eval<[boolean, string] | null>(MARK('.property-row .property-name', 'value'))).toEqual([false, expect.not.stringContaining('Not observed')]);
      await expect.poll(() => panel.eval<[boolean, string] | null>(MARK('.property-row .property-name', 'ea'))).toEqual([false, expect.not.stringContaining('Not observed')]);
      panel.close();
    });
  }
});
