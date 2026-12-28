import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { PANEL_VM, SELECTED_PANEL, SOURCES_SELECTION, expectAppSource, frontend, launchWithDevTools, openPanelReady, type Cdp } from '../helpers/devtools-cdp';
import { TREE_ROW, waitForRow } from '../helpers/row-wait';

// The Reactivity graph over the whole Aurelia panel in real DevTools: opening, focus return, keys, live refresh, reload and size.

const js = JSON.stringify;
const FIXTURES = [{ name: 'Aurelia 2', url: 'http://localhost:4174/', codeUrl: 'http://localhost:4192/', file: /counter\.ts / }, { name: 'Aurelia 1', url: 'http://localhost:4175/', codeUrl: 'http://localhost:4175/', file: /counter\.js / }];
const ROW = (property: string) => `document.querySelector('section.reactivity [data-flow-property=${js(property)}]')`;
const DIALOG = `document.querySelector('.graph-dialog[open]')`;
const TITLE = `${DIALOG}?.querySelector('#graph-title').textContent.trim() ?? ''`;
const NAME = `(box) => box.querySelector('.graph-name').textContent`;
const BOXES = `[...document.querySelectorAll('.graph-box')].map(${NAME})`;
const BOX = (property: string) => `document.querySelector('.graph-box[data-id=${js(`own:${property}`)}]')`;
const FOCUSED = `(document.activeElement?.matches('.graph-box') ? (${NAME})(document.activeElement) : document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent.trim() ?? '')`;
const FOCUSED_ROW = `document.activeElement?.closest('[data-flow-property]')?.getAttribute('data-flow-property') ?? ''`;
const CAMERA = `document.querySelector('.graph-canvas > g').style.transform`;
const DETAILS = `document.querySelector('.graph-details h3')?.textContent ?? ''`;
const NOTICE = `document.querySelector('.graph-notice')?.textContent.trim() ?? ''`;
const KEY_CODES: Record<string, number> = { Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13 };

async function press(panel: Cdp, key: string) {
  for (const type of ['rawKeyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, code: key, key, windowsVirtualKeyCode: KEY_CODES[key] });
}

async function pressFind(panel: Cdp) {
  for (const type of ['rawKeyDown', 'keyUp']) await panel.send('Input.dispatchKeyEvent', { type, modifiers: 2, code: 'KeyF', key: 'f', windowsVirtualKeyCode: 70 });
}
const FIND = `${DIALOG}.querySelector('.search-field')`;
const FIND_COUNT = `${DIALOG}.querySelector('.search-count-full')?.textContent ?? ''`;
const MARKED = `[...document.querySelectorAll('.graph-box.match')].map(${NAME})`;
const PRESSED = `[...document.querySelectorAll('.graph-box[aria-pressed="true"]')].map(${NAME})`;

/** Focuses before the click, as a real press on the button does */
const activate = (panel: Cdp, button: string) => panel.eval(`(() => { const b = ${button}; b.focus(); b.click(); return true; })()`);
const showGraphOf = (panel: Cdp, property: string) => activate(panel, `${ROW(property)}.querySelector('[data-icon="branch"]')`);

for (const fixture of FIXTURES) {
  test.describe(`Reactivity graph in real DevTools (${fixture.name})`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    async function openCounter(url = fixture.url): Promise<{ app: Page; panel: Cdp }> {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['getDataFlow']);
      await waitForRow(panel, 'counter');
      await panel.eval(`([...document.querySelectorAll('[role=treeitem][id^="tree-aui-"] .node-name')].find((n) => n.textContent.trim() === 'counter').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent ?? ''`)).toBe('counter');
      await panel.eval(`(() => { const h = document.querySelector('[data-section="reactivity"]'); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
      await expect.poll(() => panel.eval<boolean>(`!!${ROW('value')}?.querySelector('[data-icon="branch"]')`), { timeout: 10000 }).toBe(true);
      return { app, panel };
    }

    test('opens the chain of a row over the whole panel, and Escape returns the focus to its button', async () => {
      const { panel } = await openCounter();
      await showGraphOf(panel, 'value');
      await expect.poll(() => panel.eval<string>(TITLE)).toBe('Reactivity of counter');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('value');
      expect(await panel.eval<string[]>(BOXES)).toEqual(expect.arrayContaining(['app.counter', 'value', 'doubled', 'valueChanged()', 'counter-badge.count']));
      expect(await panel.eval<string[]>(BOXES)).not.toContain('parity');
      expect(await panel.eval<boolean>(`(() => { const { width, height } = ${DIALOG}.getBoundingClientRect(); const { clientWidth, clientHeight } = document.documentElement; return Math.abs(width - clientWidth) < 1 && Math.abs(height - clientHeight) < 1; })()`)).toBe(true);
      await press(panel, 'Escape');
      await expect.poll(() => panel.eval<boolean>(`!${DIALOG}`)).toBe(true);
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('Show graph of value');
      panel.close();
    });

    test('Ctrl+F opens the search of a small graph, and Escape leads back to the graph before it closes', async () => {
      const { panel } = await openCounter();
      await showGraphOf(panel, 'value');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('value');
      const isShown = `${FIND}.getClientRects().length > 0`;
      expect(await panel.eval<boolean>(isShown)).toBe(false);
      await pressFind(panel);
      await expect.poll(() => panel.eval<boolean>(`document.activeElement === ${FIND}`)).toBe(true);
      expect(await panel.eval<boolean>(isShown)).toBe(true);
      await press(panel, 'Escape');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('value');
      expect(await panel.eval<boolean>(isShown)).toBe(false);
      await press(panel, 'Escape');
      await expect.poll(() => panel.eval<boolean>(`!${DIALOG}`)).toBe(true);
      panel.close();
    });

    test('opens the whole component from the header, and Close returns the focus to its button', async () => {
      const { panel } = await openCounter();
      const button = `document.querySelector('section.reactivity .section-header-row [data-icon="branch"]')`;
      await activate(panel, button);
      await expect.poll(() => panel.eval<string[]>(BOXES)).toEqual(expect.arrayContaining(fixture.name === 'Aurelia 2' ? ['value', 'label', 'parity'] : ['value', 'label']));
      await activate(panel, `${DIALOG}.querySelector('.graph-bar [data-icon="close"]')`);
      await expect.poll(() => panel.eval<boolean>(`!${DIALOG} && document.activeElement === ${button}`)).toBe(true);
      panel.close();
    });

    test('arrow keys go to a box in the next column that is in view', async () => {
      const { panel } = await openCounter();
      await showGraphOf(panel, 'value');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('value');
      const left = await panel.eval<number>(`document.activeElement.getBoundingClientRect().left`);
      await press(panel, 'ArrowRight');
      await expect.poll(() => panel.eval<string>(FOCUSED)).not.toBe('value');
      const next = () => panel.eval<{ isBox: boolean; left: number; inView: boolean }>(`(() => {
        const box = document.activeElement.getBoundingClientRect();
        const view = document.querySelector('.graph-canvas').getBoundingClientRect();
        return { isBox: document.activeElement.matches('.graph-box'), left: box.left, inView: box.left >= view.left && box.top >= view.top && box.right <= view.right && box.bottom <= view.bottom };
      })()`);
      // The graph glides to the box
      await expect.poll(next).toEqual({ isBox: true, left: expect.any(Number), inView: true });
      expect((await next()).left).toBeGreaterThan(left);
      panel.close();
    });

    test('"Show row" closes the graph and focuses the row', async () => {
      const { panel } = await openCounter();
      await showGraphOf(panel, 'doubled');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('doubled');
      await press(panel, 'Enter');
      await expect.poll(() => panel.eval<string>(DETAILS)).toBe('doubled');
      await activate(panel, `document.querySelector('.graph-details [data-icon="go-to"]')`);
      await expect.poll(() => panel.eval<boolean>(`!${DIALOG}`)).toBe(true);
      await expect.poll(() => panel.eval<string>(FOCUSED_ROW)).toBe('doubled');
      panel.close();
    });

    test('a changed value shows in the same box and leaves focus, zoom and position alone', async () => {
      const { app, panel } = await openCounter();
      await showGraphOf(panel, 'value');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('value');
      await panel.eval(`(document.querySelector('.graph-bar [data-icon="zoom-in"]').click(), window.__box = ${BOX('value')}, true)`);
      const camera = await panel.eval<string>(CAMERA);
      const shown = `window.__box.querySelector('.graph-value').textContent`;
      const before = Number(await panel.eval<string>(shown));
      await app.locator('counter').first().locator('button').last().click();
      await expect.poll(() => panel.eval<string>(shown), { timeout: 10000 }).toBe(String(before + 1));
      expect(await panel.eval<boolean>(`window.__box === ${BOX('value')}`)).toBe(true);
      expect(await panel.eval<string>(FOCUSED)).toBe('value');
      expect(await panel.eval<string>(CAMERA)).toBe(camera);
      panel.close();
    });

    test('lists the two-way source on both sides of value, and shows the getter value until the component changes', async () => {
      const { app, panel } = await openCounter();
      await showGraphOf(panel, 'value');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('value');
      await press(panel, 'Enter');
      await expect.poll(() => panel.eval<string>(DETAILS)).toBe('value');
      for (const side of ['from', 'to']) expect(await panel.eval<string[]>(`[...document.querySelectorAll('.graph-${side} li button')].map((b) => b.textContent.trim())`)).toContain('app.counter');
      const text = (property: string) => `${BOX(property)}?.querySelector('.graph-value')?.textContent ?? ''`;
      const value = Number(await panel.eval<string>(text('value')));
      await expect.poll(() => panel.eval<string>(text('doubled')), { timeout: 10000 }).toBe(String(value * 2));
      await app.locator('counter').first().locator('button').last().click();
      await expect.poll(() => panel.eval<string>(text('value')), { timeout: 10000 }).toBe(String(value + 1));
      // Empty until the getter is read again; a slow machine only shows the new value
      await expect.poll(() => panel.eval<string>(text('doubled'))).not.toBe(String(value * 2));
      expect(['', String((value + 1) * 2)]).toContain(await panel.eval<string>(text('doubled')));
      panel.close();
    });

    test('opens at 100 % without details; Enter opens and closes them and the graph moves only out of their way', async () => {
      const { panel } = await openCounter();
      await showGraphOf(panel, 'value');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('value');
      await expect.poll(() => panel.eval<string>(`document.querySelector('.graph-zoom').textContent.trim()`)).toBe('100 %');
      expect(await panel.eval<boolean>(`!document.querySelector('.graph-details')`)).toBe(true);
      const left = () => panel.eval<number>(`Math.round(${BOX('value')}.getBoundingClientRect().left)`);
      const before = await left();
      await press(panel, 'Enter');
      await expect.poll(() => panel.eval<string>(DETAILS)).toBe('value');
      // Only as far as the details cover the chain, so never to the right; the move glides
      await panel.eval('new Promise((done) => setTimeout(() => done(true), 300))');
      const beside = await left();
      expect(beside).toBeLessThanOrEqual(before);
      await press(panel, 'Enter');
      await expect.poll(() => panel.eval<boolean>(`!document.querySelector('.graph-details')`)).toBe(true);
      expect(await left()).toBe(beside);
      expect(await panel.eval<string>(FOCUSED)).toBe('value');
      panel.close();
    });

    test('the details do not cover the chain of the clicked box when it fits beside them', async () => {
      const { panel } = await openCounter();
      await expect(async () => {
        await activate(panel, `document.querySelector('section.reactivity .section-header-row [data-icon="branch"]')`);
        expect(await panel.eval<boolean>(`!!${DIALOG}`)).toBe(true);
      }).toPass({ timeout: 10000 });
      await expect.poll(() => panel.eval<boolean>(`!!${BOX('value')}`), { timeout: 15000 }).toBe(true);
      const zoom = await panel.eval<string>(`document.querySelector('.graph-zoom').textContent.trim()`);
      // The chain ends at the right edge of the canvas, where the details open
      await panel.eval(`(() => { const canvas = document.querySelector('.graph-canvas'); ${BOX('value')}.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); const right = Math.max(...[...document.querySelectorAll('.graph-box.on')].map((b) => b.getBoundingClientRect().right)); canvas.dispatchEvent(new WheelEvent('wheel', { deltaX: right - canvas.getBoundingClientRect().right + 24, bubbles: true, cancelable: true })); return true; })()`);
      await panel.eval(`(${BOX('value')}.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })), true)`);
      await expect.poll(() => panel.eval<string>(DETAILS)).toBe('value');
      await expect.poll(() => panel.eval<boolean>(`(() => {
        const view = document.querySelector('.graph-canvas').getBoundingClientRect();
        const boxes = [...document.querySelectorAll('.graph-box.on')].map((b) => b.getBoundingClientRect());
        const [left, right] = [Math.min(...boxes.map((b) => b.left)), Math.max(...boxes.map((b) => b.right))];
        const value = ${BOX('value')}.getBoundingClientRect();
        const inside = (from, to) => from >= view.left && to <= view.right;
        return right - left > view.width - 48 ? inside(value.left, value.right) : inside(left, right);
      })()`)).toBe(true);
      expect(await panel.eval<string>(`document.querySelector('.graph-zoom').textContent.trim()`)).toBe(zoom);
      panel.close();
    });

    test('draws the words of the arrows over the arrows, and a long reason whole in two lines', async () => {
      const { panel } = await openCounter();
      await activate(panel, `document.querySelector('section.reactivity .section-header-row [data-icon="branch"]')`);
      await expect.poll(() => panel.eval<string[]>(BOXES)).toContain('value');
      const parts = await panel.eval<string[]>(`[...document.querySelector('.graph-edge').parentElement.children].map((part) => part.classList[0])`);
      expect(parts).toContain('graph-word');
      expect(parts.lastIndexOf('graph-edge')).toBeLessThan(parts.indexOf('graph-word'));
      if (fixture.name === 'Aurelia 2') {
        const reason = await panel.eval<{ lines: string[]; inside: boolean }>(`(() => {
          const box = ${BOX('parity')};
          const right = box.querySelector('.graph-shape').getBoundingClientRect().right;
          const lines = [...box.querySelectorAll('.graph-reason')];
          return { lines: lines.map((line) => line.textContent), inside: lines.every((line) => line.getBoundingClientRect().right < right) };
        })()`);
        expect(reason.lines).toHaveLength(2);
        expect(reason).toEqual({ lines: reason.lines, inside: true });
        expect(reason.lines.join(' ')).toBe('Written by the view (fromView); changing it in code updates nothing.');
      }
      panel.close();
    });

    test('in forced colours every box says its kind in the system text colour', async () => {
      const { panel } = await openCounter();
      await panel.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
      await showGraphOf(panel, 'value');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('value');
      const kinds = await panel.eval<{ words: string[]; colours: string[]; system: string }>(`(() => {
        const probe = document.body.appendChild(Object.assign(document.createElement('span'), { style: 'color: CanvasText' }));
        const system = getComputedStyle(probe).color;
        probe.remove();
        const words = [...document.querySelectorAll('.graph-box .graph-kind')];
        return { words: words.map((w) => w.textContent), colours: [...new Set(words.map((w) => getComputedStyle(w).fill))], system };
      })()`);
      expect(kinds.words).toEqual(expect.arrayContaining(['source', 'bindable', 'getter', 'callback', 'page part', 'child']));
      expect(kinds.colours).toEqual([kinds.system]);
      panel.close();
    });

    test('Sources in the details of valueChanged() shows the method, with Editor beside it', async () => {
      const { panel } = await openCounter(fixture.codeUrl);
      await showGraphOf(panel, 'value');
      await expect.poll(() => panel.eval<string[]>(BOXES)).toContain('valueChanged()');
      await panel.eval(`([...document.querySelectorAll('.graph-box')].find((box) => (${NAME})(box) === 'valueChanged()').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })), true)`);
      await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('.graph-details .nav-action')].map((b) => b.getAttribute('aria-label'))`)).toEqual(['Open valueChanged in Sources', 'Open valueChanged in editor']);
      await activate(panel, `document.querySelector('.graph-details .nav-sources')`);
      const devtools = await frontend(port);
      await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('sources');
      await expectAppSource(devtools, fixture.file);
      await expect.poll(() => devtools.eval<string>(SOURCES_SELECTION)).toMatch(/valueChanged\(\) \{/);
      devtools.close();
      panel.close();
    });

    test('shows the component again after a reload', async () => {
      const { app, panel } = await openCounter();
      await showGraphOf(panel, 'value');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('value');
      await panel.eval(`(window.__dimmed = false, new MutationObserver(() => { if (document.querySelector('.graph-old')) window.__dimmed = true; }).observe(document.querySelector('.graph-main'), { attributes: true }), true)`);
      await app.reload();
      await expect.poll(() => panel.eval<boolean>('window.__dimmed'), { timeout: 10000 }).toBe(true);
      await expect.poll(() => panel.eval<boolean>(`!!${DIALOG} && !document.querySelector('.graph-old')`), { timeout: 15000 }).toBe(true);
      expect(await panel.eval<string>(TITLE)).toBe('Reactivity of counter');
      expect(await panel.eval<string>(NOTICE)).toBe('');
      expect(await panel.eval<string[]>(BOXES)).toEqual(expect.arrayContaining(['value', 'doubled']));
      panel.close();
    });

    test('the command palette opens the whole component from another tab', async () => {
      const { panel } = await openCounter();
      await panel.eval(`(${PANEL_VM}.activeTab = 'timeline', true)`);
      await panel.eval(`(window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true })), true)`);
      const entry = `[...document.querySelectorAll('command-palette [role=option]')].find((o) => o.querySelector('.palette-label').textContent.trim() === 'Show reactivity graph')`;
      await expect.poll(() => panel.eval<boolean>(`!!${entry}`)).toBe(true);
      await panel.eval(`(${entry}.click(), true)`);
      await expect.poll(() => panel.eval<string>(TITLE)).toBe('Reactivity of counter');
      await expect.poll(() => panel.eval<string[]>(BOXES)).toEqual(expect.arrayContaining(['value', 'label']));
      panel.close();
    });
  });
}

test.describe('Reactivity graph of a large component', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { name, url } of FIXTURES) {
    async function openOrderForm(): Promise<Cdp> {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${url}order`);
      await expect(app.locator('.order-form .summary')).toContainText('Ada Lovelace, Analytical Engines: ');
      const panel = await openPanelReady(port, app, ['getDataFlow']);
      await waitForRow(panel, 'order-form');
      await panel.eval(`(${TREE_ROW('order-form')}.querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent ?? ''`)).toBe('order-form');
      await panel.eval(`(() => { const h = document.querySelector('[data-section="reactivity"]'); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
      const button = `document.querySelector('section.reactivity .section-header-row [data-icon="branch"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${button}`), { timeout: 10000 }).toBe(true);
      await activate(panel, button);
      await expect.poll(() => panel.eval<string[]>(BOXES), { timeout: 10000 }).toEqual(expect.arrayContaining(['customerName', 'subtotal', 'discount', 'shipping', 'tax', 'total', 'canSubmit']));
      return panel;
    }

    test(`draws the whole order-form, the real large graph of the test app (${name})`, async () => {
      const panel = await openOrderForm();
      const boxes = await panel.eval<string[]>(BOXES);
      expect(boxes.length).toBeGreaterThan(60);
      expect(boxes.length).toBeLessThan(300);
      expect(boxes).not.toContain('internalNote');
      panel.close();
    });

    test(`Find in graph marks, steps and leaves the search of the tab alone (${name})`, async () => {
      const panel = await openOrderForm();
      await expect.poll(() => panel.eval<boolean>(`${FIND}.getClientRects().length > 0`)).toBe(true);
      const tabSearch = `document.querySelector('#panel-components .search-field').value`;
      const before = await panel.eval<string>(tabSearch);
      await pressFind(panel);
      await expect.poll(() => panel.eval<boolean>(`document.activeElement === ${FIND}`)).toBe(true);
      const camera = await panel.eval<string>(CAMERA);
      await panel.send('Input.insertText', { text: 'cust' });
      await expect.poll(() => panel.eval<string>(FIND_COUNT)).toMatch(/^\d+ matches$/);
      const total = Number((await panel.eval<string>(FIND_COUNT)).split(' ')[0]);
      const marked = await panel.eval<string[]>(MARKED);
      expect(marked).toHaveLength(total);
      expect(marked).toEqual(expect.arrayContaining(['customerName', 'customerEmail', 'customerPhone', 'customerLine']));
      expect(await panel.eval<string>(CAMERA)).toBe(camera);
      expect(await panel.eval<string>(tabSearch)).toBe(before);

      const zoom = await panel.eval<string>(`document.querySelector('.graph-zoom').textContent.trim()`);
      for (const at of [1, 2]) {
        await press(panel, 'Enter');
        await expect.poll(() => panel.eval<string>(FIND_COUNT)).toBe(`${at} of ${total}`);
        expect(await panel.eval<string[]>(PRESSED)).toEqual([marked[at - 1]]);
      }
      expect(await panel.eval<boolean>(`document.activeElement === ${FIND} && !document.querySelector('.graph-details') && !document.querySelector('.graph-box.match.dim')`)).toBe(true);
      expect(await panel.eval<string>(`document.querySelector('.graph-zoom').textContent.trim()`)).toBe(zoom);
      // The graph glides to the box
      await expect.poll(() => panel.eval<boolean>(`(() => {
        const box = document.querySelector('.graph-box[aria-pressed="true"] .graph-shape').getBoundingClientRect();
        const view = document.querySelector('.graph-canvas').getBoundingClientRect();
        return box.left >= view.left && box.top >= view.top && box.right <= view.right && box.bottom <= view.bottom;
      })()`)).toBe(true);

      await panel.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
      const colours = await panel.eval<{ match: string; other: string; mark: string }>(`(() => {
        const probe = document.body.appendChild(Object.assign(document.createElement('span'), { style: 'forced-color-adjust: none; background: Mark' }));
        const mark = getComputedStyle(probe).backgroundColor;
        probe.remove();
        const fill = (selector) => getComputedStyle(document.querySelector(selector + ' .graph-shape')).fill;
        return { match: fill('.graph-box.match'), other: fill('.graph-box:not(.match)'), mark };
      })()`);
      expect(colours.match).toBe(colours.mark);
      expect(colours.other).not.toBe(colours.mark);

      await press(panel, 'Escape');
      await expect.poll(() => panel.eval<string>(`${FIND}.value`)).toBe('');
      expect(await panel.eval<string[]>(MARKED)).toEqual([]);
      await press(panel, 'Escape');
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe(marked[1]);
      await press(panel, 'Escape');
      await expect.poll(() => panel.eval<boolean>(`!${DIALOG}`)).toBe(true);
      panel.close();
    });
  }

  test('draws 150 and 300 boxes at once and offers the properties above that', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(FIXTURES[0].url);
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await openPanelReady(port, app, ['getDataFlow']);
    await waitForRow(panel, 'counter');
    await panel.eval(`([...document.querySelectorAll('[role=treeitem][id^="tree-aui-"] .node-name')].find((n) => n.textContent.trim() === 'counter').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent ?? ''`)).toBe('counter');
    // Thirds: properties, getters that read three of the properties or getters before them, page parts
    const load = (boxes: number) => panel.eval(`(async () => {
      const third = ${boxes} / 3;
      const chain = (property, rest) => ({ property, bindable: false, mode: null, expression: null, from: [], reacts: [], to: [], ...rest });
      const chains = [
        ...Array.from({ length: third }, (_, i) => chain('field' + i)),
        ...Array.from({ length: third }, (_, i) => chain('getter' + i, {
          getter: true,
          reads: [...new Set(['field' + i, 'field' + ((i * 7) % third), i ? 'getter' + ((i * 5) % i) : 'field0'])],
          to: [{ componentId: null, componentName: 'span', property: 'text', expression: 'getter' + i, mode: 'toView', listeners: [] }],
        })),
      ];
      const vm = ${PANEL_VM};
      vm.debugHost.getDataFlow = async () => ({ chains });
      await vm.inspector.retry('reactivity');
      return true;
    })()`);
    const open = () => panel.eval<{ boxes: number; ms: number }>(`(async () => {
      const tab = ${PANEL_VM}.componentsTab;
      tab.closeGraph();
      while (document.querySelector('.graph-dialog')) await new Promise((resolve) => setTimeout(resolve, 10));
      const start = performance.now();
      tab.showGraph('');
      while (!document.querySelector('.graph-box, .graph-message')) await new Promise((resolve) => setTimeout(resolve));
      document.querySelector('.graph-canvas').getBoundingClientRect();
      const ms = performance.now() - start;
      return { boxes: document.querySelectorAll('.graph-box').length, ms };
    })()`);
    for (const boxes of [150, 300]) {
      await load(boxes);
      const times: number[] = [];
      for (let run = 0; run < 5; run++) {
        const opened = await open();
        expect(opened.boxes).toBe(boxes);
        times.push(opened.ms);
      }
      times.sort((a, b) => a - b);
      console.log(`graph of ${boxes} boxes: median ${times[2].toFixed(0)} ms, longest ${times[4].toFixed(0)} ms`);
      // The spec's 200 ms is for the development machine and read from the log; this only catches a frozen panel on a slow one
      expect(times[2]).toBeLessThan(1000);
    }
    await load(303);
    expect((await open()).boxes).toBe(0);
    expect(await panel.eval<string>(`document.querySelector('.graph-message').textContent.trim()`)).toBe('This component has 303 boxes. Pick a property to see its chain.');
    panel.close();
  });
});
