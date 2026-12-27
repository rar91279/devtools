import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady } from '../helpers/devtools-cdp';

// Every detail pane starts with the same bar: 26 px high, the name 8 px from the edge, the actions at the right end

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const TABS = ['services', 'resources', 'messaging', 'router', 'store'];

test.describe('Detail heads in real DevTools', () => {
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
    test(`have the same measures in every tab and the inspector on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['getComponentTree']);
      const width = (value: string) => panel.eval(`(document.querySelector('panel-app').style.width = '${value}', true)`);
      const measure = (bar: string, name: string) => panel.eval<{ height: number; left: number; color: string; outside: number }>(`(() => {
        const bar = document.querySelector('${bar}');
        const box = bar.getBoundingClientRect();
        const buttons = [...bar.querySelectorAll('button')].filter((b) => b.checkVisibility()).map((b) => b.getBoundingClientRect().right);
        return { height: box.height, left: Math.round(bar.querySelector('${name}').getBoundingClientRect().left - box.left), color: getComputedStyle(bar).backgroundColor, outside: buttons.filter((right) => right > box.right).length };
      })()`);

      const colors = new Set<string>();
      for (const tab of TABS) {
        await panel.eval(`(${VM}.activeTab = '${tab}'${tab === 'messaging' ? `, ${VM}.messagingTab.subTab = 'subscribers'` : ''}, true)`);
        const bar = `#panel-${tab} .detail-bar`;
        // a container of the Services tree changes the list, so only its services are tried
        const rows = tab === 'services' ? '.services-row' : ':is([role="option"], [role="treeitem"])';
        const shown = `!!document.querySelector('${bar}')?.checkVisibility()`;
        // tree rows can be groups without a detail, so rows are tried until one has it
        await expect.poll(() => panel.eval<boolean>(`(async () => {
          for (const row of document.querySelectorAll('#panel-${tab} ${rows}')) {
            if (${shown}) break;
            row.click();
            await new Promise((done) => setTimeout(done, 100));
          }
          return ${shown};
        })()`), { timeout: 15000 }).toBe(true);
        await width('1200px');
        const wide = await measure(bar, '.detail-name');
        expect([tab, wide.height, wide.left, wide.outside]).toEqual([tab, 26, 8, 0]);
        colors.add(wide.color);
        await width('280px');
        const narrow = await measure(bar, '.detail-name');
        expect([tab, narrow.left, narrow.outside]).toEqual([tab, 8, 0]);
        await width('');
      }

      await panel.eval(`(${VM}.activeTab = 'components', true)`);
      const row = `[...document.querySelectorAll('#panel-components [role="treeitem"]')].find((el) => el.textContent.includes('counter'))`;
      await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${row}.click(), true)`);
      const header = '#panel-components .component-header';
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${header}')`)).toBe(true);
      const inspector = await measure(header, '.component-name');
      expect([inspector.height, inspector.left]).toEqual([26, 8]);
      colors.add(inspector.color);
      expect(colors.size).toBe(1);
      panel.close();
    });
  }
});
