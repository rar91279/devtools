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
  await expect.poll(() => panel.eval<string>(`document.querySelector('${PANEL}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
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

  expect(await cdp.eval<string>(`getComputedStyle(document.querySelector(${js(`${scope} .component-header`)})).overflow`)).toBe('visible');
  // focus and read together: a late re-render of the header can replace the focused button (Aurelia 1, 1 in 11)
  await expect.poll(() => cdp.eval<string>(`(() => {
    const star = document.querySelector(${js(`${scope} .star-btn`)});
    star.focus();
    return getComputedStyle(star).outlineStyle;
  })()`)).not.toBe('none');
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

  for (const [version, url] of [['2', 'http://localhost:4192/'], ['1', 'http://localhost:4175/']]) {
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

    test(`Computed kind follows the name or value: initials and displayName on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'user-card');
      await panel.eval(openInternals(PANEL));
      await panel.eval(`(() => { const h = document.querySelector(${js(`${PANEL} [data-section="computed"]`)}); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
      const gap = (name: string) => panel.eval<number>(`(() => { const row = [...document.querySelectorAll(${js(`${PANEL} .computed-row`)})].find((r) => [...r.querySelectorAll('.property-name')].some((n) => n.textContent.trim() === ${js(name)})); const value = [...row.querySelectorAll('.property-value')].pop(); const kind = row.querySelector('.row-tag'); return kind.getBoundingClientRect().left - value.getBoundingClientRect().right; })()`);
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll(${js(`${PANEL} .computed-row .row-tag`)}).length`)).toBeGreaterThan(1);
      await panel.eval(`document.querySelector(${js(`${PANEL} .computed-read[aria-label="Read displayName"]`)}).click()`);
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll(${js(`${PANEL} .computed-read[aria-label="Read displayName"]`)}).length`)).toBe(0);
      for (const name of ['initials', 'displayName']) {
        const px = await gap(name);        expect(px).toBeGreaterThanOrEqual(0);
        expect(px).toBeLessThanOrEqual(16);
      }
      // Sources and Editor, then Copy (18 px), then the menu at the right end
      const ends = await panel.eval<number[]>(`(() => { const row = document.querySelector(${js(`${PANEL} button[aria-label="More actions for initials"]`)}).closest('.computed-row'); const more = row.querySelector('.row-more').getBoundingClientRect(); const open = row.querySelector('.open-actions').getBoundingClientRect(); return [more.left - open.right, row.getBoundingClientRect().right - more.right]; })()`);
      expect(Math.min(...ends)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...ends)).toBeLessThanOrEqual(32);
      panel.close();
    });
  }
});
