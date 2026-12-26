import { test, expect, type BrowserContext } from '@playwright/test';
import { SELECTED_PANEL, chooseRowAction, frontend, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// A property holding an element (plain-note's ref noteEl): hovering its row boxes the element, Reveal in Elements selects it.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ROW = `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name').textContent === 'noteEl')`;
const SELECTED_NODE = `(async () => {
  const UI = await import('./ui/legacy/legacy.js');
  const SDK = await import('./core/sdk/sdk.js');
  const node = UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode);
  return node ? node.localName() + '.' + node.getAttribute('class').split(' ')[0] : null;
})()`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

test.describe('Element values in real DevTools', () => {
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
    test(`hovering an element row boxes the element and Reveal in Elements selects it on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.plain-note')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'plain-note');

      await expect.poll(() => panel.eval<string>(`${ROW}?.querySelector('.property-value').textContent.trim()`)).toBe('HTMLSpanElement');
      const overlay = () => app.evaluate(() => {
        const host = document.querySelector('au-devtools-overlay') as HTMLElement | null;
        return host && !host.style.display.includes('none') ? { label: host.dataset.element ?? null, top: Math.round(parseFloat(host.style.top)), left: Math.round(parseFloat(host.style.left)) } : null;
      });
      const span = await app.evaluate(() => {
        const r = document.querySelector('.plain-note')!.getBoundingClientRect();
        return { top: Math.round(r.top), left: Math.round(r.left) };
      });

      await panel.eval(`(${ROW}.dispatchEvent(new MouseEvent('mouseenter')), true)`);
      await expect.poll(overlay).toEqual({ label: 'span.plain-note', ...span });
      await panel.eval(`(${ROW}.dispatchEvent(new MouseEvent('mouseleave')), true)`);
      await expect.poll(overlay).toBeNull();

      await panel.eval(chooseRowAction(ROW, 'Reveal in Elements'));
      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SELECTED_PANEL), { timeout: 10000 }).toBe('elements');
      await expect.poll(() => devtools.eval<string>(SELECTED_NODE)).toBe('span.plain-note');
      devtools.close();
      panel.close();
    });
  }
});
