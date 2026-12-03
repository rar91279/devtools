import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';

const node = (componentId: string, name: string, children: unknown[] = [], extra: Record<string, unknown> = {}) =>
  ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children, ...extra });

// The shape getComponentTreeV2 returns for e2e/fixtures/aurelia-app
function fixtureApps({ panel = true, users = 2 } = {}) {
  const cards = Array.from({ length: users }, (_, i) => node(`aui-u${i + 1}`, 'user-card'));
  return [node('aui-1', 'app', [
    node('aui-2', 'counter'),
    node('aui-3', 'counter'),
    node('aui-4', 'repeat', cards, { kind: 'template-controller' }),
    node('aui-5', 'plain-note', [], { containerless: true }),
    node('aui-6', 'if', panel ? [node('aui-7', 'toggled-panel')] : [], { kind: 'template-controller' }),
    node('aui-8', 'shadow-card', [node('aui-9', 'shadow-child', [], { inShadowRoot: true })]),
  ])];
}

async function openPanel(page: Page, extensionId: string) {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`chrome-extension://${extensionId}/panel.html`);
  await page.waitForSelector('panel-app', { timeout: 10000 });
  await page.evaluate(() => {
    const w = window as any;
    const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
    w.__vm = vm;
    w.__setCalls = [];
    vm.debugHost.watchComponent = async () => true;
    vm.debugHost.unwatchComponent = async () => true;
    vm.debugHost.setPropertyById = async (...args: unknown[]) => {
      w.__setCalls.push(args);
      return { ok: true };
    };
    vm.debugHost.selectComponentByKey = (key: string) => {
      vm.onElementPicked({
        customElementInfo: { name: key, key, instanceId: key, aliases: [], bindables: [{ name: 'value', value: 3, type: 'number' }], properties: [] },
        customAttributesInfo: [],
      });
    };
    vm.detectionState = 'detected';
  });
  await page.waitForSelector('components-tab', { state: 'attached' });
}

async function setTree(page: Page, apps: unknown[], load = true) {
  await page.evaluate(async ({ roots, reload }) => {
    const tab = (window as any).__vm.componentsTab;
    tab.debugHost.getComponentTreeV2 = async () => ({ version: 2, apps: roots, generatedAt: 0 });
    if (reload) await tab.loadComponentTree();
  }, { roots: apps, reload: load });
}

const row = (page: Page, id: string) => page.locator(`#tree-${id}`);
const activeId = (page: Page) => page.evaluate(() => document.activeElement?.id);

test.describe('Panel Components tab', () => {
  test('(a) renders containerless, if/repeat and shadow-DOM rows under the right parents', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());

    await expect(page.getByRole('tree', { name: 'Components' })).toBeVisible();
    await expect(row(page, 'aui-1')).toHaveAttribute('aria-level', '1');
    for (const id of ['aui-4', 'aui-5', 'aui-6', 'aui-8']) await expect(row(page, id)).toHaveAttribute('aria-level', '2');
    for (const id of ['aui-7', 'aui-u1', 'aui-9']) await expect(row(page, id)).toHaveAttribute('aria-level', '3');
    await expect(row(page, 'aui-5')).toHaveAttribute('aria-label', /containerless/);
    await expect(row(page, 'aui-9')).toHaveAttribute('aria-label', /shadow/);
    await expect(row(page, 'aui-6')).toHaveAttribute('aria-label', /template controller/);
    expect(await row(page, 'aui-5').getAttribute('aria-expanded')).toBeNull();
    await page.close();
  });

  test('(b) keeps the selection across refresh and insertion, and handles a detached selection', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());

    await row(page, 'aui-u2').click();
    await expect(row(page, 'aui-u2')).toHaveAttribute('aria-selected', 'true');
    await setTree(page, fixtureApps({ users: 3 }), false);
    await page.getByRole('button', { name: 'Refresh component tree' }).click();
    await expect(row(page, 'aui-u3')).toBeVisible();
    await expect(row(page, 'aui-u2')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('inspector-view .component-name')).toHaveText('aui-u2');

    await row(page, 'aui-7').click();
    await setTree(page, fixtureApps({ panel: false }));
    await expect(page.getByText('Component was detached', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Select parent' }).click();
    await expect(row(page, 'aui-6')).toHaveAttribute('aria-selected', 'true');
    expect(await activeId(page)).toBe('tree-aui-6');
    await page.close();
  });

  test('(c) has one tab stop and the tree keyboard pattern', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());

    await expect(page.locator('[role=treeitem][tabindex="0"]')).toHaveCount(1);
    await row(page, 'aui-1').focus();
    await page.keyboard.press('ArrowDown');
    expect(await activeId(page)).toBe('tree-aui-2');
    await page.keyboard.press('End');
    expect(await activeId(page)).toBe('tree-aui-9');
    await page.keyboard.press('Home');
    expect(await activeId(page)).toBe('tree-aui-1');
    await page.keyboard.press('u');
    expect(await activeId(page)).toBe('tree-aui-u1');
    await page.keyboard.press('ArrowLeft');
    expect(await activeId(page)).toBe('tree-aui-4');
    await page.keyboard.press('ArrowLeft');
    await expect(row(page, 'aui-4')).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('Enter');
    await expect(row(page, 'aui-4')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[role=treeitem][tabindex="0"]')).toHaveCount(1);
    await page.close();
  });

  test('(d) filters in place and Ctrl+F focuses the search', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());

    await row(page, 'aui-2').focus();
    await page.keyboard.press('Control+f');
    await expect(page.getByRole('searchbox', { name: 'Search components' })).toBeFocused();
    await page.keyboard.type('user');
    await expect(row(page, 'aui-u1').locator('mark')).toHaveText('user');
    await expect(row(page, 'aui-4')).toBeVisible();
    await expect(row(page, 'aui-1')).toBeVisible();
    await expect(row(page, 'aui-2')).toBeHidden();
    await expect(page.locator('.tree-count')).toHaveText('2 / 11');
    await page.close();
  });

  test('(e) applies pushed values and sends keyboard edits by id', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());
    await row(page, 'aui-2').click();
    const value = page.locator('inspector-view .property-row', { hasText: 'value' }).first();
    await expect(value.locator('.property-value')).toHaveText('3');

    const focusedBefore = await activeId(page);
    await page.evaluate(() => (window as any).__vm.onHookEvents([
      { kind: 'property-changed', seq: 1, t: 0, payload: { componentId: 'aui-2', propertyName: 'value', propertyType: 'bindable', oldValue: 3, newValue: 4, timestamp: 0 } },
    ], 0));
    await expect(value.locator('.property-value')).toHaveText('4', { timeout: 500 });
    await expect(value).toHaveClass(/changed/);
    expect(await activeId(page)).toBe(focusedBefore);

    await value.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('42');
    await page.keyboard.press('Enter');
    await expect.poll(() => page.evaluate(() => (window as any).__setCalls)).toEqual([['aui-2', 'value', 42]]);
    await page.close();
  });

  test('(f) follows tree-changed pushes without a refresh', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());
    await expect(row(page, 'aui-7')).toBeVisible();

    await setTree(page, fixtureApps({ panel: false }), false);
    await page.evaluate(() => (window as any).__vm.onHookEvents([{ kind: 'tree-changed', seq: 2, t: 0, payload: { added: [], removed: ['aui-7'] } }], 0));
    await expect(row(page, 'aui-7')).toHaveCount(0);
    await expect(row(page, 'aui-6')).not.toHaveAttribute('aria-expanded');
    await page.close();
  });

  test('keeps the selected row outlined in forced colors', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.emulateMedia({ forcedColors: 'active' });
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());
    await row(page, 'aui-2').click();
    const outline = await row(page, 'aui-2').evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
    await page.close();
  });
});
