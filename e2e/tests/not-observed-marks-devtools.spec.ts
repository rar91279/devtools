import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Not observed and dirty-checked marks in real DevTools: flow-card's `state` getter is dirty-checked on both
// fixtures (not configurable on Aurelia 2, no @computedFrom on Aurelia 1); the Aurelia 2 fixture is the production build,
// so the hook reads only public observer names.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const expandSection = (id: string) => `(() => {
  const internals = document.querySelector(${js(`${INSPECTOR} [data-section="internals"]`)});
  if (internals?.getAttribute('aria-expanded') === 'false') internals.click();
  const h = document.querySelector(${js(`${INSPECTOR} .section-header[data-section="${id}"]`)});
  if (h && h.getAttribute('aria-expanded') !== 'true') h.click();
  return h?.getAttribute('aria-expanded') ?? '';
})()`;
const NAME = (scope: string, name: string) =>
  `[...document.querySelectorAll(${js(`${INSPECTOR} ${scope}`)})].find((n) => n.textContent.trim() === ${js(name)})`;
const MARK = (scope: string, name: string) => `(() => { const n = ${NAME(scope, name)}; return n ? [n.classList.contains('not-observed'), n.getAttribute('title') ?? ''] : null; })()`;

const TREE = `document.querySelector('#component-tree').$au['au:resource:custom-element'].viewModel`;
const MATCH_NAMES = `[...new Set(${TREE}.matchIds.map((id) => ${TREE}.rows.find((r) => r.id === id).label))]`;
const NO_MATCH = `document.querySelector('.tree-pane .empty')?.textContent.trim() ?? ''`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

test.describe('Not observed marks in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url, fix } of [
    { version: 2, url: 'http://localhost:4174/?flow', fix: 'Dirty-checked: Aurelia cannot observe state (its getter is not configurable)' },
    { version: 1, url: 'http://localhost:4175/?flow', fix: "Dirty-checked: Aurelia re-reads state every 120 ms. Add @computedFrom('a', 'b')" },
  ]) {
    test(`marks flow-card's dirty-checked getter and leaves counter's value and injected ea unmarked on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('flow-card p')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');

      await select(panel, 'flow-card');
      await expect.poll(() => panel.eval<string>(expandSection('computed'))).toBe('true');
      await expect.poll(() => panel.eval<[boolean, string] | null>(MARK('.computed-row .property-name', 'state')), { timeout: 10000 }).toEqual([true, expect.stringContaining(fix)]);

      await select(panel, 'counter');
      await expect.poll(() => panel.eval<[boolean, string] | null>(MARK('.property-row .property-name', 'value'))).toEqual([false, expect.not.stringContaining('Not observed')]);
      await expect.poll(() => panel.eval<[boolean, string] | null>(MARK('.property-row .property-name', 'ea'))).toEqual([false, expect.not.stringContaining('Not observed')]);
      panel.close();
    });

    test(`has:dirty finds the components the inspector marks as dirty-checked on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('flow-card p')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string>(COMPONENT_ID('flow-card')), { timeout: 10000 }).toBeTruthy();

      await panel.eval(`(document.querySelector('.tree-search input').focus(), true)`);
      await panel.send('Input.insertText', { text: 'has:dirty' });
      await expect.poll(() => panel.eval<string[]>(MATCH_NAMES), { timeout: 10000 }).toContain('flow-card');
      await expect.poll(() => panel.eval<string[]>(MATCH_NAMES)).not.toContain('counter');
      for (const name of await panel.eval<string[]>(MATCH_NAMES)) {
        await select(panel, name);
        await expect.poll(() => panel.eval<string>(expandSection('computed'))).toBe('true');
        await expect.poll(() => panel.eval<number>(`document.querySelectorAll('${INSPECTOR} [title*="Dirty-checked"]').length`), { timeout: 10000, message: name }).toBeGreaterThan(0);
      }
      panel.close();
    });
  }

  for (const [version, url, fix] of [
    ['2', 'http://localhost:4192/?fault=1', 'Bind it directly, make it @observable, or @watch it.'],
    ['1', 'http://localhost:4175/?fault=1', 'Bind it directly or make it @observable (or use BindingEngine.propertyObserver).'],
  ]) {
    test(`Reactivity says why delivery-picker does not follow method on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('.delivery')).toHaveText('Delivery: Standard, 3 days');
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'delivery-picker');
      const mark = `document.querySelector('${INSPECTOR} [data-section="reactivity"][aria-expanded="false"] .section-count')?.textContent.trim()`;
      await expect.poll(() => panel.eval<string>(mark), { timeout: 10000 }).toBe('1 not observed');
      await expect.poll(() => panel.eval<string>(expandSection('reactivity'))).toBe('true');
      const body = `document.querySelector('${INSPECTOR} .reactivity-body')`;
      await expect.poll(() => panel.eval<string[]>(`[...${body}.querySelectorAll('.unobserved li')].map((li) => li.textContent.trim())`), { timeout: 10000 })
        .toEqual([`method: not observed. Changing it does not update the view. ${fix}`]);
      expect(await panel.eval<string>(`${body}.querySelector('.empty').textContent.trim()`)).toBe('Reads inside a method called from the template are not observed.');
      expect(await panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} [data-section="reactivity"] .section-count')`)).toBe(false);
      panel.close();
    });
  }

  for (const [version, url, fix] of [
    ['2', 'http://localhost:4174/', 'Bind it directly, make it @observable, or @watch it.'],
    ['1', 'http://localhost:4175/', 'Bind it directly or make it @observable (or use BindingEngine.propertyObserver).'],
  ]) {
    test(`the dotted name note of counter opens its sentence in Reactivity by mouse and by Enter on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'counter');
      const header = `document.querySelector('${INSPECTOR} [data-section="reactivity"]')`;
      const open = () => panel.eval<string>(`${header}.getAttribute('aria-expanded')`);
      const focused = `document.activeElement?.textContent.trim() ?? ''`;
      const sentence = `note: not observed. Changing it does not update the view. ${fix}`;
      const note = NAME('button.property-name', 'note');
      await expect.poll(() => panel.eval<boolean>(`!!${note}`), { timeout: 10000 }).toBe(true);
      expect([await open(), await panel.eval<boolean>(`!!${header}.querySelector('.section-count')`)]).toEqual(['false', false]);

      await panel.eval(`(${note}.click(), true)`);
      await expect.poll(() => panel.eval<string>(focused), { timeout: 10000 }).toBe(sentence);
      expect(await open()).toBe('true');
      expect(await panel.eval<number>(`document.querySelectorAll('${INSPECTOR} .flow-row').length`)).toBeGreaterThan(1);

      await panel.eval(`(${header}.click(), true)`);
      await expect.poll(open).toBe('false');
      await panel.eval(`(${note}.closest('.property-row').focus(), ${note}.focus(), true)`);
      for (const type of ['keyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' && { text: '\r' }) });
      await expect.poll(() => panel.eval<string>(focused), { timeout: 10000 }).toBe(sentence);
      expect(await open()).toBe('true');
      panel.close();
    });

    test(`the line below the rows of counter names note${version === '2' ? ', and parity has no underline' : ''} on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'counter');
      await expect.poll(() => panel.eval<string>(expandSection('reactivity'))).toBe('true');
      const line = `document.querySelector('${INSPECTOR} .unobserved-names')`;
      await expect.poll(() => panel.eval<string>(`${line}?.textContent.trim() ?? ''`), { timeout: 10000 }).toMatch(/^Not observed: (\w+, )*note(, \w+)*$/);
      expect(await panel.eval<string>(`${line}.textContent`)).not.toContain('parity');

      await panel.eval(`([...${line}.querySelectorAll('button')].find((b) => b.textContent.trim() === 'note').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.activeElement?.textContent.trim() ?? ''`), { timeout: 10000 }).toBe(`note: not observed. Changing it does not update the view. ${fix}`);

      // Only the Aurelia 2 fixture has a from-view binding here
      if (version === '2') {
        const written = [false, 'Written by the view (fromView); changing it in code updates nothing.'];
        await expect.poll(() => panel.eval<[boolean, string] | null>(MARK('.property-row .property-name', 'parity')), { timeout: 10000 }).toEqual(written);
        expect(await panel.eval<[boolean, string] | null>(MARK('.flow-name', 'parity'))).toEqual(written);
      }
      panel.close();
    });
  }

  test('has:dirty says so when no component has a dirty-checked property', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4174/');
    await expect(app.locator('user-card').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string>(COMPONENT_ID('counter')), { timeout: 10000 }).toBeTruthy();
    await panel.eval(`(document.querySelector('.tree-search input').focus(), true)`);
    await panel.send('Input.insertText', { text: 'has:dirty' });
    await expect.poll(() => panel.eval<string>(NO_MATCH), { timeout: 10000 }).toContain('No component has a dirty-checked property.');
    panel.close();
  });
});
