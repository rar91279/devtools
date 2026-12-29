import { test, expect, type BrowserContext } from '@playwright/test';
import { chooseRowAction, connect, launchWithDevTools, openPanelReady, realKey, targets, type Cdp } from '../helpers/devtools-cdp';
import { waitForRow } from '../helpers/row-wait';

// internalNote of order-form: nothing observes it, only submit() writes it. The watch creates its observer, and its name stays "not observed"

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const row = (name: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;
const MENU = `[...document.querySelectorAll('.row-menu [role^=menuitem]')].map((item) => item.textContent.trim())`;
const BADGE = `${row('internalNote')}?.querySelector('.watch-badge')?.textContent.trim() ?? ''`;
const NOT_OBSERVED = `(() => { const n = ${row('internalNote')}?.querySelector('.property-name'); return !!n && n.classList.contains('not-observed') && n.title.startsWith('Not observed: '); })()`;

for (const [version, url] of [[2, 'http://localhost:4192/order'], [1, 'http://localhost:4175/order']] as const) {
  test.describe(`Watches on fields that nothing observes in real DevTools, Aurelia ${version}`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('W logs the changes of internalNote, which stays not observed; a frozen value says why it cannot and offers no Edit value, nor does an item of a frozen array, and a reload brings nothing back', async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      const ready = () => expect(app.locator('.order-form .summary')).toContainText('Ada Lovelace, Analytical Engines: ');
      const order = async () => {
        // dispatched: on Linux a real click gives the window focus to the page, and the panel cannot take it back for the next key
        await app.locator('.order-form .accept-terms').evaluate((box: HTMLInputElement) => { if (!box.checked) box.click(); });
        await app.locator('.order-form .submit-order').dispatchEvent('click');
      };
      await app.goto(url);
      await ready();
      let target: { webSocketDebuggerUrl: string } | undefined;
      await expect.poll(async () => (target = (await targets(port)).find((t) => t.type === 'page' && t.url.startsWith(url)))).toBeTruthy();
      const page: Cdp = await connect(target!.webSocketDebuggerUrl);
      await page.send('Runtime.enable');
      const lines: string[][] = [];
      page.on('Runtime.consoleAPICalled', (event) => {
        const args = event.args.map((a: any) => String('value' in a ? a.value : a.description));
        if (event.type === 'log' && args[0].includes('order-form.internalNote:')) lines.push(args.slice(3));
      });
      const panel = await openPanelReady(port, app);
      const select = async () => {
        await waitForRow(panel, 'order-form');
        await panel.eval(`([...document.querySelectorAll('[role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'order-form').querySelector('.node-name').click(), true)`);
        await expect.poll(() => panel.eval<boolean>(NOT_OBSERVED), { timeout: 10000 }).toBe(true);
      };
      await select();

      await panel.eval(`(${row('internalNote')}.focus(), true)`);
      await realKey(panel, 'KeyW', 'w', 0);
      await expect.poll(() => panel.eval<string>(BADGE)).toBe('logs changes');
      await order();
      await expect.poll(() => lines.length).toBe(1);
      expect(lines[0].slice(0, 2)).toEqual(['', '→']);
      expect(lines[0][2]).toMatch(/^Sent at /);
      await expect.poll(() => panel.eval<string>(`${row('internalNote')}.querySelector('.property-value').textContent.trim()`)).toContain('Sent at ');
      expect(await panel.eval<boolean>(NOT_OBSERVED)).toBe(true);

      await panel.eval(chooseRowAction(row('internalNote'), 'Log changes to console'));
      await expect.poll(() => panel.eval<string>(BADGE)).toBe('');
      await app.locator('.order-form .submit-order').dispatchEvent('click');
      await expect.poll(() => panel.eval<boolean>(NOT_OBSERVED)).toBe(true);
      expect(lines).toHaveLength(1);

      await panel.eval(`(${row('limits')}.querySelector('button.disclosure').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${row('maxQuantity')}?.querySelector('.property-name').title ?? ''`))
        .toBe('Changes of maxQuantity cannot be logged: it is read-only, not enumerable or in a frozen object.');
      await panel.eval(`(${row('maxQuantity')}.querySelector('button[aria-label="More actions for maxQuantity"]').click(), true)`);
      await expect.poll(() => panel.eval<string[]>(MENU)).toEqual(['Log to console']);
      await panel.eval(`(document.activeElement.blur(), true)`);
      await realKey(panel, 'F2', 'F2', 0, { target: row('maxQuantity') });
      // the next key is handled after F2, so its result says that F2 opened nothing
      await realKey(panel, 'ArrowUp', 'ArrowUp', 0);
      await expect.poll(() => panel.eval<string>(`document.activeElement?.querySelector('.property-name')?.textContent.trim() ?? ''`)).toBe('limits');
      expect(await panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} .property-editor')`)).toBe(false);

      await panel.eval(`(${row('couriers')}.querySelector('button.disclosure').click(), true)`);
      await expect.poll(() => panel.eval<string>(`${row('0')}?.querySelector('.property-value').textContent.trim() ?? ''`)).toContain('Post');
      await panel.eval(`(${row('0')}.querySelector('button[aria-label="More actions for 0"]').click(), true)`);
      await expect.poll(() => panel.eval<string[]>(MENU)).toEqual(['Log to console']);
      await panel.eval(`(document.activeElement.blur(), true)`);
      await expect.poll(() => panel.eval<string[]>(MENU)).toEqual([]);
      await panel.eval(`(${row('couriers')}.querySelector('button[aria-label="More actions for couriers"]').click(), true)`);
      await expect.poll(() => panel.eval<string[]>(MENU)).toContain('Log to console');
      expect(await panel.eval<string[]>(MENU)).not.toContain('Add item');
      await panel.eval(`(document.activeElement.blur(), true)`);

      await panel.eval(chooseRowAction(row('internalNote'), 'Log changes to console'));
      await expect.poll(() => panel.eval<string>(BADGE)).toBe('logs changes');
      await app.reload();
      await ready();
      await select();
      // a check that no watch comes back: DevTools looks for it again during the first 5 seconds
      await app.waitForTimeout(6000);
      expect(await panel.eval<string>(BADGE)).toBe('');
      await order();
      await expect.poll(() => panel.eval<string>(`${row('internalNote')}.querySelector('.property-value').textContent.trim()`), { timeout: 10000 }).toContain('Sent at ');
      expect(lines).toHaveLength(1);
      panel.close();
    });
  });
}
