import { test, expect, type BrowserContext } from '@playwright/test';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import path from 'node:path';
import { SELECTED_PANEL, SOURCES_SELECTION, frontend, launchWithDevTools, openInternals, showPanel, type Cdp } from '../helpers/devtools-cdp';
import { waitForRow } from '../helpers/row-wait';

// Open template in Sources in real DevTools. The Aurelia Vite plugin names each .html module `<name>.$au.ts` in a build;
// the Aurelia 1 webpack build keeps no view in its source maps, so the entries stay hidden there.

const js = JSON.stringify;
const DEV_URL = 'http://localhost:4178/';
const FIXTURE = path.join(__dirname, '..', 'fixtures', 'aurelia-app');
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const MENU_ITEMS = `[...document.querySelectorAll(${js(`${INSPECTOR} [role="menuitem"]`)})].map((el) => el.textContent.trim())`;
const MENU_ITEM = (text: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} [role="menuitem"]`)})].find((el) => el.textContent.trim() === ${js(text)})`;
const TEMPLATE_ROW = `document.querySelector(${js(`${INSPECTOR} .template-file-row`)})?.textContent.replace(/\\s+/g, ' ').trim() ?? null`;

async function selectWithMenu(panel: Cdp, name: string) {
  await waitForRow(panel, name, 10000);
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`)).toBe(name);
  await panel.eval(openInternals(INSPECTOR));
  await panel.eval(`(() => { const h = document.querySelector(${js(`${INSPECTOR} [data-section="definition"]`)}); if (h && h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
  await panel.eval(`(document.querySelector(${js(`${INSPECTOR} button[aria-label="More actions"]`)}).click(), true)`);
  await expect.poll(() => panel.eval<string[]>(MENU_ITEMS)).toContain('Scroll into view');
}

test.describe('Open template in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { build, url } of [
    { build: 'preview', url: 'http://localhost:4173/' },
    { build: 'production', url: 'http://localhost:4174/' },
  ]) {
    test(`Aurelia 2 ${build} build: Open template in Sources opens the user-card template at line 1`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await selectWithMenu(panel, 'user-card');
      await expect.poll(() => panel.eval<string[]>(MENU_ITEMS), { timeout: 10000 }).toEqual(expect.arrayContaining(['Open template in Sources', 'Open template in editor']));
      await expect.poll(() => panel.eval<string | null>(TEMPLATE_ROW)).toBe('Template: user-card.html');
      await panel.eval(`(${MENU_ITEM('Open template in Sources')}.click(), true)`);
      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
      await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION), { timeout: 10000 }).toMatch(/\/src\/components\/user-card\.\$au\.ts import /);
      devtools.close();
      panel.close();
    });
  }

  test.describe('dev server', () => {
    let server: ChildProcess;

    test.beforeAll(async () => {
      test.setTimeout(90000);
      server = spawn('bun', ['x', 'vite', '--port', '4178', '--strictPort'], { cwd: FIXTURE, stdio: 'ignore' });
      await expect.poll(() => fetch(DEV_URL).then((r) => r.ok, () => false), { timeout: 60000 }).toBe(true);
    });

    test.afterAll(() => {
      if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F']);
      else server.kill();
    });

    test('Aurelia 2 dev server: the template row names user-card.html', async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(DEV_URL);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await selectWithMenu(panel, 'user-card');
      await expect.poll(() => panel.eval<string[]>(MENU_ITEMS), { timeout: 10000 }).toEqual(expect.arrayContaining(['Open template in Sources', 'Open template in editor']));
      await expect.poll(() => panel.eval<string | null>(TEMPLATE_ROW)).toBe('Template: user-card.html');
      panel.close();
    });
  });

  test('Aurelia 1: no view file in the source maps, so no template entries', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await selectWithMenu(panel, 'user-card');
    const inspector = `document.querySelector(${js(INSPECTOR)}).$au['au:resource:custom-element'].viewModel`;
    // the lookup has run once the class itself was located; give it the same time the v2 tests need
    await new Promise((resolve) => setTimeout(resolve, 3000));
    expect(await panel.eval<unknown>(`${inspector}.templateFile`)).toBeNull();
    expect(await panel.eval<string[]>(MENU_ITEMS)).not.toContain('Open template in Sources');
    expect(await panel.eval<string[]>(MENU_ITEMS)).not.toContain('Open template in editor');
    expect(await panel.eval<string | null>(TEMPLATE_ROW)).toBeNull();
    panel.close();
  });
});
