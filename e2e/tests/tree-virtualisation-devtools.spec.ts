import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// A page with 1,000 components in the real DevTools panel: the tree renders only the rows in view.

const js = JSON.stringify;
const ROWS = `[...document.querySelectorAll('#component-tree [role=treeitem]')]`;
const NAMES = `${ROWS}.map((r) => r.querySelector('.node-name').textContent.trim())`;
const ROW = (name: string) => `${ROWS}.find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const TREE = `document.querySelector('#component-tree').$au['au:resource:custom-element'].viewModel`;
const TAB = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.componentsTab`;
const IN_VIEW = (name: string) => `(() => { const row = ${ROW(name)}; if (!row) return false; const r = row.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`;
const ACTIVE_NAME = `document.activeElement?.querySelector?.('.node-name')?.textContent.trim()`;

async function key(panel: Cdp, key: string, keyCode: number, modifiers = 0) {
  await panel.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, code: key, key, windowsVirtualKeyCode: keyCode });
  await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, code: key, key, windowsVirtualKeyCode: keyCode });
}

async function toggle(panel: Cdp, label: string) {
  await panel.eval(`(document.querySelector('#settings-page') || document.querySelector('button[aria-label="Settings"]').click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#settings-page')`)).toBe(true);
  await panel.eval(`([...document.querySelectorAll('#settings-page label')].find((l) => l.textContent.trim().startsWith(${js(label)})).querySelector('input').click(), true)`);
  await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
}

async function expectSmallDom(panel: Cdp) {
  const shape = await panel.eval<{ rendered: number; visible: number; height: number; row: number }>(`(() => {
    const tree = ${TREE};
    return { rendered: ${ROWS}.length, visible: tree.visibleRows.length, height: document.querySelector('#component-tree .tree-body').scrollHeight, row: tree.rowHeight };
  })()`);
  expect(shape.visible).toBeGreaterThan(2000);
  expect(shape.rendered).toBeLessThanOrEqual(120);
  expect(Math.abs(shape.height - shape.visible * shape.row)).toBeLessThanOrEqual(8);

  const paint = await panel.eval<number>(`(async () => {
    const tab = ${TAB};
    const fetch = tab.debugHost.getComponentTreeV2.bind(tab.debugHost);
    let received = 0;
    tab.debugHost.getComponentTreeV2 = async (...args) => { const snapshot = await fetch(...args); received = performance.now(); return snapshot; };
    await tab.loadComponentTree();
    await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
    return performance.now() - received;
  })()`);
  expect(paint).toBeLessThanOrEqual(300);
}

async function openMany(url: string) {
  const { context, port } = await launchWithDevTools();
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(`${url}/?many=1000`);
  await expect(app.locator('last-item')).toBeAttached();
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<number>(`${TAB}?.componentTreeCount ?? 0`), { timeout: 15000 }).toBeGreaterThan(1000);
  return { context, app, panel };
}

test('Aurelia 1: a page with 1,000 components keeps the DOM small and paints a refreshed snapshot quickly', async () => {
  const { context, panel } = await openMany('http://localhost:4175');
  try {
    await expectSmallDom(panel);
  } finally {
    panel.close();
    await context.close();
  }
});

test.describe('Large component tree in real DevTools', () => {
  let context: BrowserContext;
  let app: Page;
  let panel: Cdp;

  test.beforeEach(async () => {
    ({ context, app, panel } = await openMany('http://localhost:4192'));
  });

  test.afterEach(async () => {
    panel.close();
    await context.close();
  });

  test('keeps the DOM small, keeps the full scroll height and paints a refreshed snapshot quickly', async () => {
    await expectSmallDom(panel);
  });

  test('End, Find component and the picker reach far rows, and the tree body hands the tab stop back', async () => {
    await panel.eval(`(${ROW('app')}.click(), ${ROW('app')}.focus(), true)`);
    await key(panel, 'End', 35);
    await expect.poll(() => panel.eval<string>(ACTIVE_NAME)).toBe('last-item');
    expect(await panel.eval<string>(`${ROW('last-item')}.getAttribute('tabindex')`)).toBe('0');
    expect(await panel.eval<boolean>(IN_VIEW('last-item'))).toBe(true);

    await key(panel, 'Home', 36);
    await expect.poll(() => panel.eval<string>(ACTIVE_NAME)).toBe('app');
    expect(await panel.eval<boolean>(`!!${ROW('last-item')}`)).toBe(false);
    await panel.eval(`(document.querySelector('.tree-search input').focus(), true)`);
    await panel.send('Input.insertText', { text: 'many-item' });
    await expect.poll(() => panel.eval<number>(`${TREE}.matchCount`)).toBe(1001);
    expect(await panel.eval<boolean>(`${TREE}.virtual`)).toBe(true);
    await key(panel, 'Enter', 13, 8);
    await key(panel, 'Enter', 13, 8);
    const lastMatch = `${TREE}.matchIds.at(-1)`;
    await expect.poll(() => panel.eval<string>(`document.getElementById('tree-' + ${lastMatch})?.getAttribute('aria-selected')`)).toBe('true');
    expect(await panel.eval<boolean>(`(() => { const r = document.getElementById('tree-' + ${lastMatch}).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; })()`)).toBe(true);

    await panel.eval(`(document.querySelector('.tree-search input').value = '', document.querySelector('.tree-search input').dispatchEvent(new Event('input')), true)`);
    await expect.poll(() => panel.eval<number>(`${TREE}.visibleRows.length`)).toBeGreaterThan(2000);
    await panel.eval(`(${ROW('app')}.click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('last-item')}`)).toBe(false);
    await panel.eval(`(document.querySelector('button[aria-keyshortcuts="Alt+P"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`document.querySelector('button[aria-keyshortcuts="Alt+P"]').getAttribute('aria-pressed')`)).toBe('true');
    await app.locator('last-item').scrollIntoViewIfNeeded();
    const last = (await app.locator('.last-item').boundingBox())!;
    await app.mouse.move(last.x + 2, last.y + 2);
    await expect.poll(() => panel.eval<boolean>(`!!${ROW('last-item')}?.classList.contains('picker-hover')`)).toBe(true);
    await app.mouse.click(last.x + 2, last.y + 2);
    await expect.poll(() => panel.eval<string>(`${ROW('last-item')}?.getAttribute('aria-selected')`)).toBe('true');
    expect(await panel.eval<boolean>(IN_VIEW('last-item'))).toBe(true);

    const body = `document.querySelector('#component-tree .tree-body')`;
    await panel.eval(`(${TREE}.scroller.scrollTop = 0, true)`);
    await expect.poll(() => panel.eval<string | null>(`${body}.getAttribute('tabindex')`)).toBe('0');
    expect(await panel.eval<number>(`${ROWS}.filter((r) => r.tabIndex === 0).length`)).toBe(0);
    // the pick clicked the page, so the DevTools window lost focus; Chrome holds back focus events of an unfocused window
    await panel.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await panel.eval(`(${body}.focus(), true)`);
    await expect.poll(() => panel.eval<string>(ACTIVE_NAME)).toBe('last-item');
    expect(await panel.eval<boolean>(IN_VIEW('last-item'))).toBe(true);
  });

  test('Hide template controllers lifts many-item rows past the hidden if and repeat, and End still reaches the last row', async () => {
    const level = `${TREE}.visibleRows.find((row) => row.label === 'many-item')?.level ?? 0`;
    await panel.eval(`(${ROW('app')}.click(), true)`);
    await expect.poll(() => panel.eval<number>(level)).toBeGreaterThan(0);
    const before = await panel.eval<number>(level);

    await toggle(panel, 'Hide template controllers');
    await expect.poll(() => panel.eval<boolean>(`${TREE}.visibleRows.some((row) => row.label === 'if' || row.label === 'repeat')`)).toBe(false);
    expect(await panel.eval<string[]>(NAMES)).not.toContain('if');
    expect(await panel.eval<number>(level)).toBe(before - 2);
    expect(await panel.eval<number>(`${ROWS}.length`)).toBeLessThanOrEqual(120);

    await panel.eval(`(${ROW('app')}?.focus() ?? ${ROWS}[0].focus(), true)`);
    await key(panel, 'Home', 36);
    await key(panel, 'End', 35);
    await expect.poll(() => panel.eval<string>(ACTIVE_NAME)).toBe('last-item');
    expect(await panel.eval<boolean>(IN_VIEW('last-item'))).toBe(true);
  });
});
