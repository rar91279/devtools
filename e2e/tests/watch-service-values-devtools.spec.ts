import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { lineIn } from '../helpers/fixture-line';
import { chooseRowAction, connect, launchWithDevTools, realKey, showPanel, targets, slowRate, type Cdp } from '../helpers/devtools-cdp';

// Log changes and Pause on a value of a service: ScopedCounter.count of service-scope, which "Ping scope" counts up.
// Aurelia 2 registers the dependencies after the constructor ran, so there the instance is the one of the root container.
// The console and the pause are read from the page target over CDP, the rows are driven in the real Aurelia panel

const js = JSON.stringify;
const V1_URL = 'http://localhost:4175/';
const WRITTEN_AT = lineIn('aurelia-app/src/components/service-scope.ts', 'this.counter.count++');
const S = '#panel-services section[aria-label="State"]';
const row = (name: string) => `[...document.querySelectorAll(${js(`${S} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const BADGE = `${row('count')}?.querySelector('.watch-badge')?.textContent.trim() ?? ''`;
const WATCHED = `document.querySelector(${js(`${S} .watched-count`)})?.textContent.trim() ?? ''`;
const HINT = '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)';
const item = (role: string, label: string) => `[...document.querySelectorAll('#panel-services [role=${role}]')].find((t) => t.getAttribute('aria-label').startsWith(${js(`${label},`)}))`;

async function openCount(context: BrowserContext, port: string, url: string) {
  const container = url === V1_URL ? 'service-scope' : 'Root container';
  const app: Page = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator('service-scope .scope-ping')).toBeVisible();
  // The Aurelia 2 production build minifies class names and publishes the real ones
  const name = await app.evaluate(() => ((window as any).__fixtureServiceNames?.ScopedCounter ?? 'ScopedCounter') as string);
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.type === 'page' && t.url.startsWith(url)))).toBeTruthy();
  const page: Cdp = await connect(target!.webSocketDebuggerUrl);
  await page.send('Runtime.enable');
  const lines: string[][] = [];
  page.on('Runtime.consoleAPICalled', (event) => {
    const args = event.args.map((a: any) => String('value' in a ? a.value : a.description));
    if (event.type === 'log' && args[0].includes(`${name}.count:`)) lines.push(args.slice(3));
  });
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  // A click before the panel has detected the app is lost
  await expect(async () => {
    await panel.eval(`(document.getElementById('tab-services').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${item('treeitem', container)}`), { timeout: 2000 }).toBe(true);
  }).toPass({ timeout: 20000 });
  const select = async (role: string, label: string) => {
    await expect.poll(() => panel.eval<boolean>(`!!${item(role, label)}`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${item(role, label)}.click(), true)`);
  };
  const show = async () => {
    await select('treeitem', container);
    await select('option', name);
    await expect.poll(() => panel.eval<boolean>(`!!${row('count')}`), { timeout: 10000 }).toBe(true);
  };
  await show();
  return { app, page, lines, panel, name, select, show };
}

for (const [version, url] of [[2, 'http://localhost:4192/'], [1, V1_URL]] as const) {
  test.describe(`Watches on values of a service in real DevTools, Aurelia ${version}`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('W logs each change, also while something else is shown, and the badge comes back with the row', async () => {
      const { app, lines, panel, name, select, show } = await openCount(context, port, url);
      await panel.eval(`(${row('count')}.focus(), true)`);
      await realKey(panel, 'KeyW', 'w', 0);
      await expect.poll(() => panel.eval<string>(BADGE)).toBe('logs changes');
      expect(await panel.eval<string>(WATCHED)).toBe('1 watched');

      await select('treeitem', 'di-modes');
      await app.locator('service-scope .scope-ping').click();
      await expect.poll(() => lines.length).toBe(1);
      expect(lines[0].slice(0, 3)).toEqual(['0', '→', '1']);
      // Aurelia 1 reports the change when the writer is gone
      if (version === 2) expect(lines[0][3]).toMatch(/at \S*ping \(http:\/\/localhost:4192\/assets\/\S+:\d+:\d+\)/);
      else expect(lines[0]).toHaveLength(3);

      await show();
      await expect.poll(() => panel.eval<string>(BADGE)).toBe(version === 2 ? `set from service-scope.ts:${WRITTEN_AT}` : 'logs changes');
      await panel.eval(chooseRowAction(row('count'), 'Log changes to console'));
      await expect.poll(() => panel.eval<string>(BADGE)).toBe('');
      await expect.poll(() => panel.eval<string>(WATCHED)).toBe('');
      await app.locator('service-scope .scope-ping').click();
      await expect(app.locator('.service-scope')).toHaveText('Scoped count: 2');
      expect(lines, name).toHaveLength(1);
      panel.close();
    });

    test('Pause stops at a change of the page and not at an edit in State', async () => {
      const { app, page, lines, panel } = await openCount(context, port, url);
      await panel.eval(chooseRowAction(row('count'), 'Pause when it changes'));
      await expect.poll(() => panel.eval<string>(BADGE)).toBe('pauses on change');
      await page.send('Debugger.enable');
      let pauses = 0;
      const paused = new Promise<void>((resolve) => page.on('Debugger.paused', () => {
        pauses++;
        resolve();
      }));

      await panel.eval(`(${row('count')}.querySelector('.property-value').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label') ?? ''`)).toBe('Edit count');
      await panel.eval(`(document.activeElement.value = '7', document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })), true)`);
      await expect(app.locator('.service-scope')).toHaveText('Scoped count: 7');
      await expect.poll(() => lines.length).toBe(1);
      expect(lines[0]).toEqual(['0', '→', '7']);
      expect(pauses).toBe(0);

      // not awaited: the evaluation only answers once the page resumes
      void page.send('Runtime.evaluate', { expression: `document.querySelector('service-scope .scope-ping').click()` });
      await paused;
      await page.send('Debugger.resume');
      expect(lines[1].slice(0, 3)).toEqual(['7', '→', '8']);
      expect(lines[1].at(-1)).toBe(HINT);
      panel.close();
    });

    test('the watch comes back after a reload', async () => {
      const { app, lines, panel, show } = await openCount(context, port, url);
      await panel.eval(chooseRowAction(row('count'), 'Log changes to console'));
      await expect.poll(() => panel.eval<string>(BADGE)).toBe('logs changes');
      // The devtools page still reads where the watched row stands; a reload before that ends the watch
      await new Promise((resolve) => setTimeout(resolve, 500 * (slowRate() || 1)));
      await app.reload();
      await expect(app.locator('service-scope .scope-ping')).toBeVisible();
      await show();
      await expect.poll(() => panel.eval<string>(BADGE), { timeout: 10000 }).toBe('logs changes');
      await app.locator('service-scope .scope-ping').click();
      await expect.poll(() => lines.length).toBe(1);
      panel.close();
    });
  });
}
