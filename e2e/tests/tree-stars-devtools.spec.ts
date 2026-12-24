import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { connectSidebar, inspectInElements, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Stars and search qualifiers in the Components tab of the real DevTools panel

const js = JSON.stringify;
const ROWS = `[...document.querySelectorAll('#component-tree [role=treeitem]')]`;
const NAME = (row: string) => `${row}.querySelector('.node-name').textContent.trim()`;
const ROW = (name: string) => `${ROWS}.find((r) => ${NAME('r')} === ${js(name)})`;
const TREE = `document.querySelector('#component-tree').$au['au:resource:custom-element'].viewModel`;
const MATCH_NAMES = `${TREE}.matchIds.map((id) => ${TREE}.rows.find((r) => r.id === id).label)`;
const HEADER = `document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`;
const STAR = `document.querySelector('#panel-components inspector-view .component-header .star-btn')`;

async function search(panel: Cdp, text: string) {
  await panel.eval(`(document.querySelector('.tree-search input').focus(), true)`);
  await panel.send('Input.insertText', { text });
}

async function openPanel(app: Page, port: string, url: string, ready: string): Promise<Cdp> {
  await app.goto(url);
  await expect(app.locator(ready).first()).toBeVisible();
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!${ROW(ready)}`), { timeout: 15000 }).toBe(true);
  return panel;
}

test.describe('Stars and search qualifiers in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`Stars survive reopening DevTools on ${name}`, async () => {
      const first = context.pages()[0] ?? (await context.newPage());
      let panel = await openPanel(first, port, url, 'user-card');
      await panel.eval(`(${ROW('user-card')}.click(), true)`);
      await expect.poll(() => panel.eval<string>(HEADER)).toBe('user-card');
      expect(await panel.eval<string>(`${STAR}.getAttribute('aria-pressed')`)).toBe('false');
      await panel.eval(`(${STAR}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${STAR}.getAttribute('aria-pressed')`)).toBe('true');
      const cards = await panel.eval<number>(`${ROWS}.filter((r) => ${NAME('r')} === 'user-card').length`);
      await expect.poll(() => panel.eval<number>(`${ROWS}.filter((r) => r.querySelector('.node-kind.starred')).length`)).toBe(cards);
      panel.close();

      // closing the tab closes its DevTools; the new tab opens a fresh DevTools window
      const second = await context.newPage();
      await first.close();
      panel = await openPanel(second, port, url, 'user-card');
      await search(panel, 'is:starred');
      await expect.poll(() => panel.eval<string[]>(MATCH_NAMES), { timeout: 10000 }).toEqual(Array(cards).fill('user-card'));
      expect(await panel.eval<boolean>(`${ROW('user-card')}.hidden`)).toBe(false);
      const shown = await panel.eval<string[]>(`${ROWS}.filter((r) => !r.hidden).map((r) => ${NAME('r')})`);
      expect(shown).not.toContain('counter');
      panel.close();
    });
  }

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`Star in the pane, find in the panel on ${name}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const devtools = await inspectInElements(port, 'user-card');
      const pane = await connectSidebar(port);
      const paneStar = `document.querySelector('sidebar-app inspector-view .component-header .star-btn')`;
      await expect.poll(() => pane.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
      expect(await pane.eval<string>(`${paneStar}.getAttribute('aria-pressed')`)).toBe('false');
      await pane.eval(`(${paneStar}.click(), true)`);
      await expect.poll(() => pane.eval<string>(`${paneStar}.getAttribute('aria-pressed')`)).toBe('true');
      devtools.close();

      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!${ROW('user-card')}`), { timeout: 15000 }).toBe(true);
      const cards = await panel.eval<number>(`${ROWS}.filter((r) => ${NAME('r')} === 'user-card').length`);
      await expect.poll(() => panel.eval<number>(`${ROWS}.filter((r) => r.querySelector('.node-kind.starred')).length`)).toBe(cards);
      await search(panel, 'is:starred');
      await expect.poll(() => panel.eval<string[]>(MATCH_NAMES), { timeout: 10000 }).toEqual(Array(cards).fill('user-card'));
      const shown = await panel.eval<string[]>(`${ROWS}.filter((r) => !r.hidden).map((r) => ${NAME('r')})`);
      expect(shown).toContain('user-card');
      expect(shown).not.toContain('counter');
      expect(await pane.eval<string>(`${paneStar}.getAttribute('aria-pressed')`)).toBe('true');
      pane.close();
      panel.close();
    });
  }

  test('Errors in real DevTools: has:errors matches broken-widget on Aurelia 2', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    const panel = await openPanel(app, port, 'http://localhost:4192/', 'user-card');
    await app.locator('.break-widget input').check();
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('broken-widget')}?.querySelector('.node-kind.errors')`), { timeout: 10000 }).toBe(true);
    await search(panel, 'has:errors');
    await expect.poll(() => panel.eval<string[]>(MATCH_NAMES)).toEqual(['broken-widget']);
    await search(panel, ' -broken');
    await expect.poll(() => panel.eval<string[]>(MATCH_NAMES)).toEqual([]);
    await panel.eval(`(document.querySelector('.tree-search input').value = '', document.querySelector('.tree-search input').dispatchEvent(new Event('input')), true)`);
    await search(panel, 'is:nothing');
    await expect.poll(() => panel.eval<string>(`document.querySelector('.tree-pane .empty[role=status]')?.textContent.trim()`)).toContain('Unknown filter is:nothing');
    panel.close();
  });

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`File word in Chrome on ${name}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      const panel = await openPanel(app, port, url, 'user-card');
      await search(panel, 'file:components/');
      await expect.poll(() => panel.eval<string[]>(MATCH_NAMES), { timeout: 10000 }).toContain('user-card');
      const matched = await panel.eval<string[]>(MATCH_NAMES);
      expect(matched).not.toContain('app');
      expect(matched).not.toContain('home-page');
      panel.close();
    });
  }
});
