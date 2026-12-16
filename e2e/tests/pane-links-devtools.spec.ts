import { test, expect, type BrowserContext } from '@playwright/test';
import { connectSidebar, frontend, inspectInElements, launchWithDevTools, openInternals, type Cdp } from '../helpers/devtools-cdp';

// Component links in the Elements pane select the target's host in Elements while following (round 55), else show it in the pane; the pane has no Aurelia panel bar (round 51 item 6)

const js = JSON.stringify;
const PANE = 'sidebar-app inspector-view';
const PANE_NAME = `document.querySelector('${PANE} .component-name')?.textContent.trim()`;
const VM = `document.querySelector('sidebar-app').$au['au:resource:custom-element'].viewModel`;
// Aurelia 2 links the container owner; Aurelia 1 containers name no owner, so its pane uses the Scope chain frame link
const OWNER = `[...document.querySelectorAll(${js(`${PANE} .container-tree button.container-owner`)})].at(-1)`;
const SCOPE_LINK = `document.querySelector(${js(`${PANE} .scope-chain .scope-select`)})`;
const DOLLAR0 = `(async () => {
  const UI = await import('./ui/legacy/legacy.js');
  const SDK = await import('./core/sdk/sdk.js');
  return UI.Context.Context.instance().flavor(SDK.DOMModel.DOMNode)?.localName();
})()`;
const PANEL_CONTROLS = `[...document.querySelectorAll('sidebar-app a, sidebar-app button')].filter((el) => /Open in Aurelia panel|Switch to the Aurelia tab/.test(el.textContent + ' ' + (el.getAttribute('aria-label') ?? ''))).length`;

const FIXTURES = [
  ['Aurelia 2', 'http://localhost:4192/', 'dependencies', OWNER, 'Select app', 'app'],
  ['Aurelia 1', 'http://localhost:4175/', 'scope', SCOPE_LINK, 'Select app view-model', 'body'],
] as const;

async function paneOn(port: string, url: string, context: BrowserContext): Promise<Cdp> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator('user-card').first()).toBeVisible();
  const devtools = await inspectInElements(port, 'user-card');
  devtools.close();
  const sidebar = await connectSidebar(port);
  await expect.poll(() => sidebar.eval<string>(PANE_NAME), { timeout: 15000 }).toBe('user-card');
  return sidebar;
}

async function openSection(sidebar: Cdp, section: string): Promise<void> {
  await sidebar.eval(openInternals(PANE));
  const header = `document.querySelector(${js(`${PANE} [data-section="${section}"]`)})`;
  await expect.poll(() => sidebar.eval<boolean>(`!!${header}`), { timeout: 10000 }).toBe(true);
  await sidebar.eval(`(${header}.getAttribute('aria-expanded') !== 'true' && ${header}.click(), true)`);
}

test.describe('Elements pane component links in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  // appHost: the element app renders into (Aurelia 1 starts it on <body aurelia-app>)
  for (const [name, url, section, link, label, appHost] of FIXTURES) {
    test(`${name}: the pane has no Aurelia panel bar`, async () => {
      const sidebar = await paneOn(port, url, context);
      expect(await sidebar.eval<number>(PANEL_CONTROLS)).toBe(0);
      expect(await sidebar.eval<boolean>(`!!document.querySelector('.open-panel-bar')`)).toBe(false);
      sidebar.close();
    });

    for (const follow of [true, false]) {
      test(`${name}: a component link ${follow ? 'selects the host of that component in Elements' : 'shows that component in the pane'} (Follow Elements selection ${follow ? 'on' : 'off'})`, async () => {
        const sidebar = await paneOn(port, url, context);
        if (!follow) await sidebar.eval(`(${VM}.applySetting('follow', false), true)`);
        await openSection(sidebar, section);
        await expect.poll(() => sidebar.eval<string>(`${link}?.getAttribute('aria-label')`), { timeout: 10000 }).toBe(label);
        await sidebar.eval(`(${link}.click(), true)`);
        await expect.poll(() => sidebar.eval<string>(PANE_NAME), { timeout: 10000 }).toBe('app');
        const devtools = await frontend(port);
        await expect.poll(() => devtools.eval<string>(DOLLAR0), { timeout: 10000 }).toBe(follow ? appHost : 'user-card');
        devtools.close();
        sidebar.close();
      });
    }
  }
});
