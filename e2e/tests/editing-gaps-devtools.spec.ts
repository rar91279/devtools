import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Editing a null field and a custom attribute bindable from the Components inspector in real DevTools.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ROW = (scope: string, name: string) =>
  `[...document.querySelectorAll(${js(`${scope} .property-row`)})].find((r) => r.querySelector('.property-name')?.textContent.trim() === ${js(name)})`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 15000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

async function edit(panel: Cdp, scope: string, name: string, text: string) {
  await expect.poll(() => panel.eval<boolean>(`!!${ROW(scope, name)}?.querySelector('.property-value.editable')`)).toBe(true);
  await panel.eval(`(${ROW(scope, name)}.querySelector('.property-value').click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${scope} .property-editor')`)).toBe(true);
  await panel.eval(`(() => { const input = document.querySelector('${scope} .property-editor'); input.value = ${js(text)}; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
}

async function evaluate(panel: Cdp, expression: string) {
  await panel.eval(`(() => { const h = [...document.querySelectorAll(${js(`${INSPECTOR} .section-header`)})].find((h) => h.textContent.includes('Evaluate')); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} .expression-input')`)).toBe(true);
  await panel.eval(`(() => { const input = document.querySelector('${INSPECTOR} .expression-input'); input.value = ${js(expression)}; input.dispatchEvent(new Event('input', { bubbles: true })); input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); return true; })()`);
}

const VALUE = (name: string) => `${ROW(INSPECTOR, name)}?.querySelector('.property-value')?.textContent.trim()`;
const RESULT = `document.querySelector('${INSPECTOR} .expression-result .result-value')?.textContent.trim() ?? null`;

test.describe('Editing gaps in real DevTools', () => {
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
    test(`a null field edited to JSON reaches the page on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('toggled-panel')).toBeVisible();
      await expect(app.locator('toggled-panel .selected-user')).toHaveText('');
      const panel = await showPanel(port, 'Aurelia', '/panel.html');

      await select(panel, 'toggled-panel');
      await expect.poll(() => panel.eval<string>(`${ROW(INSPECTOR, 'selectedUser')}?.querySelector('.property-value')?.textContent.trim()`)).toBe('null');
      await edit(panel, INSPECTOR, 'selectedUser', '{"name":"Ann"}');
      await expect(app.locator('toggled-panel .selected-user')).toHaveText('Ann', { timeout: 500 });
      panel.close();
    });

    test(`a number edited to Infinity reaches the page as Infinity on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');

      await select(panel, 'counter');
      await edit(panel, INSPECTOR, 'value', 'Infinity');
      await expect(app.locator('counter .counter-value').first()).toHaveText('Infinity');
      panel.close();
    });

    test(`a field reopened right after Escape stays open on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter .counter-label').first()).toHaveText('Main Counter:');
      const panel = await showPanel(port, 'Aurelia', '/panel.html');

      await select(panel, 'counter');
      await expect.poll(() => panel.eval<string>(VALUE('label'))).toBe('"Main Counter"');
      await panel.eval(`(${ROW(INSPECTOR, 'label')}.querySelector('.property-value').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} .property-editor')`)).toBe(true);
      await panel.eval(`(() => { document.querySelector('${INSPECTOR} .property-editor').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); ${ROW(INSPECTOR, 'label')}.querySelector('.property-value').click(); return true; })()`);
      await panel.eval(`new Promise((r) => setTimeout(() => r(true), 300))`);
      expect(await panel.eval<string>(`document.activeElement?.getAttribute('aria-label') ?? ''`)).toBe('Edit label');
      await panel.eval(`(() => { const input = document.activeElement; input.value = 'Renamed'; input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); return true; })()`);
      await expect(app.locator('counter .counter-label').first()).toHaveText('Renamed:', { timeout: 500 });
      panel.close();
    });
  }

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/?flow' },
    { version: 1, url: 'http://localhost:4175/?flow' },
  ]) {
    test(`the checkbox of a boolean editor writes with mouse and keyboard on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('p.flow-card')).toHaveCount(1);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const CHECKBOX = `document.querySelector('${INSPECTOR} .property-row input[type=checkbox]')`;
      const press = async (key: string, code: string, windowsVirtualKeyCode: number) => {
        for (const type of ['rawKeyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode });
      };
      const openEditor = async (value: string) => {
        await expect.poll(() => panel.eval<string>(VALUE('open'))).toBe(value);
        await panel.eval(`(${ROW(INSPECTOR, 'open')}.querySelector('.property-value').click(), true)`);
        await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label') ?? ''`)).toBe('Edit open');
      };

      await select(panel, 'flow-card');
      await expect.poll(() => panel.eval<string>(VALUE('open'))).toBe('true');
      expect(await panel.eval<boolean>(`!!${CHECKBOX}`)).toBe(false);
      await openEditor('true');
      const at = await panel.eval<{ x: number; y: number }>(`(() => { ${CHECKBOX}.scrollIntoViewIfNeeded(); const r = ${CHECKBOX}.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
      for (const type of ['mousePressed', 'mouseReleased']) await panel.send('Input.dispatchMouseEvent', { type, ...at, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 });
      await expect(app.locator('p.flow-card')).toHaveCount(0);
      await expect.poll(() => panel.eval<boolean>(`!!${CHECKBOX}`)).toBe(false);
      await expect.poll(() => panel.eval<boolean>(`document.activeElement === ${ROW(INSPECTOR, 'open')}`)).toBe(true);

      await openEditor('false');
      await press('Tab', 'Tab', 9);
      await expect.poll(() => panel.eval<boolean>(`document.activeElement === ${CHECKBOX}`)).toBe(true);
      await press(' ', 'Space', 32);
      await expect(app.locator('p.flow-card')).toHaveCount(1);
      await expect.poll(() => panel.eval<string>(VALUE('open'))).toBe('true');
      panel.close();
    });
  }

  for (const { version, url } of [
    { version: 1, url: 'http://localhost:4175/' },
    { version: 2, url: 'http://localhost:4192/' },
  ]) {
    test(`a keyboard edit keeps focus on the edited row and announces no tree update on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');

      await select(panel, 'counter');
      await expect.poll(() => panel.eval<string>(VALUE('value'))).toBe('0');
      expect(await panel.eval<boolean>(`!!${ROW(INSPECTOR, 'bindings')}`)).toBe(false);
      await panel.eval(`(() => {
        window.__statuses = [];
        new MutationObserver(() => window.__statuses.push(document.querySelector('panel-app > [role=status]').textContent.trim()))
          .observe(document.querySelector('panel-app > [role=status]'), { childList: true, characterData: true, subtree: true });
        ${ROW(INSPECTOR, 'value')}.focus();
        return true;
      })()`);
      const enter = async () => {
        await panel.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
        await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Enter', key: 'Enter', windowsVirtualKeyCode: 13 });
      };
      await enter();
      await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('aria-label') ?? ''`)).toBe('Edit value');
      await panel.send('Input.insertText', { text: '7' });
      await enter();
      await expect(app.locator('counter .counter-value').first()).toHaveText('7');
      await panel.eval(`new Promise((r) => setTimeout(() => r(true), 1500))`);
      const state = await panel.eval<{ focused: string; statuses: string[] }>(`({
        focused: document.activeElement?.closest('.property-row')?.querySelector('.property-name')?.textContent.trim() ?? document.activeElement?.tagName,
        statuses: window.__statuses,
      })`);
      expect(state.focused).toBe('value');
      expect(state.statuses.filter((s) => s.startsWith('Tree updated'))).toEqual([]);
      panel.close();
    });

    test(`Evaluate suggests this. for a property and a getter name on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');

      await select(panel, 'counter');
      const error = () => panel.eval<string | null>(`document.querySelector('${INSPECTOR} .expression-error')?.textContent.trim() ?? null`);
      await evaluate(panel, 'value + 1');
      await expect.poll(error).toBe('value is not defined. Did you mean this.value?');
      await evaluate(panel, 'doubled + 1');
      await expect.poll(error).toBe('doubled is not defined. Did you mean this.doubled?');
      await evaluate(panel, 'nope + 1');
      await expect.poll(error).toBe('nope is not defined');
      panel.close();
    });

    test(`leaving an unchanged editor after the app set null writes nothing on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('toggled-panel')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');

      await select(panel, 'toggled-panel');
      await edit(panel, INSPECTOR, 'selectedUser', 'Ann');
      await expect.poll(() => panel.eval<string>(VALUE('selectedUser'))).toBe('"Ann"');
      await evaluate(panel, 'this.selectedUser = null');
      await expect.poll(() => panel.eval<string>(VALUE('selectedUser'))).toBe('null');
      await panel.eval(`(${ROW(INSPECTOR, 'selectedUser')}.querySelector('.property-value').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} .property-editor')`)).toBe(true);
      await panel.eval(`(document.querySelector('${INSPECTOR} .property-editor').dispatchEvent(new FocusEvent('blur')), true)`);
      await expect.poll(() => panel.eval<boolean>(`!document.querySelector('${INSPECTOR} .property-editor')`)).toBe(true);
      await evaluate(panel, 'this.selectedUser === null');
      await expect.poll(() => panel.eval<string | null>(RESULT)).toBe('true');

      await select(panel, 'counter');
      await expect.poll(() => panel.eval<string | null>(RESULT)).toBeNull();
      expect(await panel.eval<string>(`document.querySelector('${INSPECTOR} .expression-input').value`)).toBe('');
      panel.close();
    });
  }

  test('a custom attribute bindable edit runs its change handler on the page', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('shadow-card')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await select(panel, 'shadow-card');
    await panel.eval(`(() => { const h = [...document.querySelectorAll(${js(`${INSPECTOR} .section-header`)})].find((h) => h.textContent.includes('Custom attributes')); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    const scope = `${INSPECTOR} .attribute-group`;
    await edit(panel, scope, 'color', 'red');
    await expect.poll(() => app.locator('shadow-card').evaluate((el) => el.style.outlineColor)).toBe('red');
    panel.close();
  });
});
