import { test, expect, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// A component whose activation throws, shown after the panel opened, gets its row in every fresh panel (round 23 defect 1)

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const ROW = (name: string) => `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${JSON.stringify(name)})`;
const PANELS = Number(process.env.FAILED_ACTIVATION_PANELS ?? 25);

const CASES = [
  { version: 'Aurelia 2', url: 'http://localhost:4192/', ready: 'user-card', component: 'broken-widget', panels: PANELS, show: (app: Page) => app.locator('.break-widget input').check() },
  { version: 'Aurelia 1', url: 'http://localhost:4175/', ready: 'counter', component: 'failing-panel', panels: Math.ceil(PANELS / 5), show: (app: Page) => app.locator('button.fail-attached-btn').click() },
];

for (const { version, url, ready, component, panels, show } of CASES) {
  test(`${version}: a component whose activation throws after the panel opened gets its row in every fresh panel`, async () => {
    test.setTimeout(panels * 30000);
    const missing: string[] = [];
    for (let i = 0; i < panels; i++) {
      const { context, port } = await launchWithDevTools();
      try {
        const app = context.pages()[0] ?? (await context.newPage());
        await app.goto(url);
        await expect(app.locator(ready).first()).toBeVisible();
        const panel = await showPanel(port, 'Aurelia', '/panel.html');
        // shown as soon as the panel app runs, as the editor hook test does: its first tree read can race the component
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
        await panel.eval(`(window.__treeChanges = 0, ${VM}.onTreeChanged(() => window.__treeChanges++), true)`);
        await show(app);
        await expect.poll(() => panel.eval<boolean>(`!!${ROW(ready)}`), { timeout: 10000 }).toBe(true);
        const shown = await expect
          .poll(() => panel.eval<boolean>(`!!${ROW(component)}?.querySelector('.node-kind.errors')`), { timeout: 10000 })
          .toBe(true)
          .then(() => true, () => false);
        if (!shown) {
          const inHook = await app.evaluate((name) => JSON.stringify((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2()).includes(name), component);
          const row = await panel.eval<boolean>(`!!${ROW(component)}`);
          missing.push(`panel ${i + 1}: row ${row}, in hook tree ${inHook}, tree-changed ${await panel.eval<number>('window.__treeChanges')}`);
        }
        panel.close();
      } finally {
        await context.close();
      }
    }
    console.log(`${version} failed activation: ${missing.length} of ${panels} panels without the row\n${missing.join('\n')}`);
    expect(missing).toEqual([]);
  });
}
