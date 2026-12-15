import { test, expect, type BrowserContext } from '@playwright/test';
import { connectSidebar, inspectInElements, launchWithDevTools, showPanel } from '../helpers/devtools-cdp';
import { getTabPopup } from '../helpers/extension-utils';

// Opt-in: the same dist build in the installed Microsoft Edge (EDGE=1), headless like the Chrome specs.

const NAMES = `[...document.querySelectorAll('#component-tree [role=treeitem] .node-name')].map((n) => n.textContent.trim())`;
const FIXTURES = [
  { version: 2, url: 'http://localhost:4192/' },
  { version: 1, url: 'http://localhost:4175/' },
];

test.describe('Microsoft Edge loads the build', () => {
  test.skip(!process.env.EDGE, 'set EDGE=1 to run the Edge check');
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools({ channel: 'msedge' }));
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of FIXTURES) {
    test(`Aurelia ${version}: detector, panel tree and Elements pane`, async () => {
      const browserVersion: string = (await (await fetch(`http://127.0.0.1:${port}/json/version`)).json()).Browser;
      expect(browserVersion).toMatch(/^Edg\//);
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();

      await expect.poll(() => getTabPopup(context, app.url()), { timeout: 10000, message: `${browserVersion}: detector popup` }).toContain(`popups/enabled-v${version}.html`);

      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string[]>(NAMES), { timeout: 15000, message: `${browserVersion}: panel tree` }).toContain('user-card');
      panel.close();

      const devtools = await inspectInElements(port, 'user-card');
      const sidebar = await connectSidebar(port);
      await expect.poll(() => sidebar.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`), { timeout: 10000, message: `${browserVersion}: Elements pane` }).toBe('user-card');
      sidebar.close();
      devtools.close();
    });
  }
});
