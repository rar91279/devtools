import { test, expect, type BrowserContext } from '@playwright/test';
import { connectSidebar, inspectInElements, launchWithDevTools, openInternals, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Inspector geometry in real DevTools: the Star button keeps the title line, and every Computed name starts on one column

const js = JSON.stringify;
const PANEL = '#panel-components inspector-view';
const PANE = 'sidebar-app inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const HEIGHT = (selector: string) => `document.querySelector(${js(selector)}).getBoundingClientRect().height`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${PANEL} .component-name')?.textContent.trim()`)).toBe(name);
}

async function expectTitleLine(cdp: Cdp, scope: string) {
  await expect.poll(() => cdp.eval<boolean>(`!!document.querySelector(${js(`${scope} .star-btn`)})`)).toBe(true);
  const title = await cdp.eval<number>(HEIGHT(`${scope} .component-title`));
  const withoutStar = await cdp.eval<number>(`(() => {
    const star = document.querySelector(${js(`${scope} .star-btn`)});
    star.style.display = 'none';
    const height = ${HEIGHT(`${scope} .component-title`)};
    star.style.display = '';
    return height;
  })()`);
  expect(title).toBeLessThanOrEqual(withoutStar + 0.5);

  await cdp.eval(`(document.querySelector(${js(`${scope} .star-btn`)}).focus(), true)`);
  const ring = await cdp.eval<{ outline: string; overflow: string }>(`(() => {
    const button = getComputedStyle(document.querySelector(${js(`${scope} .star-btn`)}));
    return { outline: button.outlineStyle, overflow: getComputedStyle(document.querySelector(${js(`${scope} .component-header`)})).overflow };
  })()`);
  expect(ring.overflow).toBe('visible');
  expect(ring.outline).not.toBe('none');
}

test.describe('Inspector layout in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [version, url] of [['2', 'http://localhost:4190/'], ['1', 'http://localhost:4175/']]) {
    test(`Title line height: the Star button does not raise the header in the panel and the Elements pane on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'user-card');
      await expectTitleLine(panel, PANEL);
      panel.close();

      const devtools = await inspectInElements(port, 'user-card');
      const pane = await connectSidebar(port);
      await expect.poll(() => pane.eval<string>(`document.querySelector('${PANE} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
      await expectTitleLine(pane, PANE);
      pane.close();
      devtools.close();
    });

    test(`Setter name aligned: contact starts on the column of the other Computed names on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'user-card');
      await panel.eval(openInternals(PANEL));
      await panel.eval(`(() => { const h = document.querySelector(${js(`${PANEL} [data-section="computed"]`)}); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
      const nameLeft = (name: string) => panel.eval<number>(`[...document.querySelectorAll(${js(`${PANEL} .computed-row .property-name`)})].find((n) => n.textContent.trim() === ${js(name)}).getBoundingClientRect().left`);
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll(${js(`${PANEL} .computed-row .property-name`)}).length`)).toBeGreaterThan(2);
      const leaf = await nameLeft('initials');
      expect(Math.abs((await nameLeft('displayName')) - leaf)).toBeLessThanOrEqual(1);
      expect(Math.abs((await nameLeft('contact')) - leaf)).toBeLessThanOrEqual(1);
      panel.close();
    });
  }
});
