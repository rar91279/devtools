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
    w.__selectCalls = [];
    vm.debugHost.getComponentTreeV2 = () => new Promise(() => {});
    vm.debugHost.watchComponent = async () => true;
    vm.debugHost.unwatchComponent = async () => true;
    vm.debugHost.setPropertyById = async (...args: unknown[]) => {
      w.__setCalls.push(args);
      return { ok: true };
    };
    vm.debugHost.selectComponentByKey = (key: string) => {
      w.__selectCalls.push(key);
      vm.onElementPicked({
        customElementInfo: { name: key, key, instanceId: key, aliases: [], bindables: [{ name: 'value', value: 3, type: 'number' }], properties: [] },
        customAttributesInfo: [],
      });
    };
    vm.status.state = 'detected';
  });
  await page.waitForSelector('components-tab', { state: 'attached' });
}

async function setTree(page: Page, apps: unknown[], load = true) {
  await page.evaluate(async ({ roots, reload }) => {
    const tab = (window as any).__vm.componentsTab;
    tab.debugHost.getComponentTreeV2 = async () => ({ version: 2, apps: roots, generatedAt: 0 });
    // An empty tree would otherwise be read again for 10 s before the empty state shows
    tab.navigationRetries = 0;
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
    await expect(row(page, 'aui-5')).toHaveAttribute('aria-label', /no host element/);
    await expect(row(page, 'aui-9')).toHaveAttribute('aria-label', /shadow DOM/);
    await expect(row(page, 'aui-6')).not.toHaveAttribute('aria-label', /template/);
    await expect(row(page, 'aui-6').locator('.node-kind')).toHaveCount(0);
    await expect(row(page, 'aui-9').locator('.node-kind').first()).toHaveText('shadow DOM');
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
    await page.getByRole('button', { name: 'Refresh components' }).click();
    await expect(row(page, 'aui-u3')).toBeVisible();
    await expect(row(page, 'aui-u2')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('inspector-view .component-name')).toHaveText('aui-u2');

    await row(page, 'aui-7').click();
    await setTree(page, fixtureApps({ panel: false }));
    await expect(page.locator('.notice-title', { hasText: 'This component is no longer on the page.' })).toBeVisible();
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
    await expect(page.getByRole('searchbox', { name: 'Find component' })).toBeFocused();
    await page.keyboard.type('user');
    await expect(row(page, 'aui-u1').locator('mark')).toHaveText('user');
    await expect(row(page, 'aui-4')).toBeVisible();
    await expect(row(page, 'aui-1')).toBeVisible();
    await expect(row(page, 'aui-2')).toBeHidden();
    await expect(page.locator('components-tab .tree-search .search-count')).toHaveText('2 matches');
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

const tabStops = (page: Page) => page.locator('[role=treeitem][tabindex="0"]');
const selectCalls = (page: Page) => page.evaluate(() => (window as any).__selectCalls as string[]);
const search = (page: Page) => page.getByRole('searchbox', { name: 'Find component' });

test.describe('Panel Components tab, remaining criteria', () => {
  test('Right expands then enters, * expands siblings and type-ahead cycles', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());

    for (const id of ['aui-6', 'aui-8']) {
      await row(page, id).focus();
      await page.keyboard.press('ArrowLeft');
      await expect(row(page, id)).toHaveAttribute('aria-expanded', 'false');
    }
    await row(page, 'aui-6').focus();
    await page.keyboard.press('ArrowRight');
    await expect(row(page, 'aui-6')).toHaveAttribute('aria-expanded', 'true');
    expect(await activeId(page)).toBe('tree-aui-6');
    await page.keyboard.press('ArrowRight');
    expect(await activeId(page)).toBe('tree-aui-7');

    await row(page, 'aui-6').focus();
    await page.keyboard.press('ArrowLeft');
    await row(page, 'aui-4').focus();
    await page.keyboard.press('*');
    for (const id of ['aui-6', 'aui-8']) await expect(row(page, id)).toHaveAttribute('aria-expanded', 'true');

    await row(page, 'aui-1').focus();
    await page.keyboard.press('u');
    expect(await activeId(page)).toBe('tree-aui-u1');
    await page.keyboard.press('u');
    expect(await activeId(page)).toBe('tree-aui-u2');
    await page.keyboard.press('Control+p');
    expect(await activeId(page)).toBe('tree-aui-u2');
    await page.close();
  });

  test('Properties of a built-in template controller start closed and leave the stored state alone', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    const pick = (name: string) => page.evaluate((n) => (window as any).__vm.onElementPicked({
      customElementInfo: { name: n, key: n, instanceId: n, aliases: [], bindables: [], properties: [{ name: 'items', value: 1, type: 'number' }] },
      customAttributesInfo: [],
    }), name);
    const header = page.locator('inspector-view .section-header', { has: page.locator('.section-title', { hasText: /^Properties$/ }) });
    await pick('repeat');
    await expect(header).toHaveAttribute('aria-expanded', 'false');
    await header.click();
    await expect(header).toHaveAttribute('aria-expanded', 'true');
    await pick('user-card');
    await expect(header).toHaveAttribute('aria-expanded', 'true');
    await pick('if');
    await expect(header).toHaveAttribute('aria-expanded', 'false');
    await page.close();
  });

  test('arrow keys move focus only; Enter selects and loads the inspector', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());

    await row(page, 'aui-1').focus();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    expect(await activeId(page)).toBe('tree-aui-3');
    expect(await selectCalls(page)).toEqual([]);
    await expect(row(page, 'aui-2')).toHaveAttribute('aria-selected', 'false');

    await page.keyboard.press('Enter');
    await expect(row(page, 'aui-3')).toHaveAttribute('aria-selected', 'true');
    expect(await selectCalls(page)).toEqual(['aui-3']);
    await expect(page.locator('inspector-view .component-name')).toHaveText('aui-3');
    await page.close();
  });

  test('keeps one tab stop when the focused row is removed and across search and clear', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps({ users: 3 }));
    await expect(tabStops(page)).toHaveCount(1);

    await row(page, 'aui-u3').focus();
    await setTree(page, fixtureApps({ users: 2 }));
    await expect(row(page, 'aui-u3')).toHaveCount(0);
    await expect.poll(() => activeId(page)).toBe('tree-aui-u2');
    await expect(tabStops(page)).toHaveCount(1);

    await row(page, 'aui-8').focus();
    await page.keyboard.press('ArrowLeft');
    await search(page).fill('counter');
    await expect(row(page, 'aui-4')).toBeHidden();
    await expect(tabStops(page)).toHaveCount(1);
    await search(page).press('Escape');
    await expect(row(page, 'aui-4')).toBeVisible();
    await expect(tabStops(page)).toHaveCount(1);
    await expect(row(page, 'aui-8')).toHaveAttribute('aria-expanded', 'false');
    await expect(row(page, 'aui-4')).toHaveAttribute('aria-expanded', 'true');
    await page.close();
  });

  test('search: no-match copy, badge words, Enter steps through matches', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());

    await search(page).fill('zzz');
    await expect(page.getByText('No components match "zzz".')).toBeVisible();
    await expect(page.locator('components-tab .tree-search .search-count')).toHaveText('No matches');
    await expect(page.getByRole('button', { name: 'Next match' })).toHaveAttribute('aria-disabled', 'true');
    await page.getByRole('button', { name: 'Clear search' }).click();
    await expect(search(page)).toHaveValue('');
    await expect(row(page, 'aui-2')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Next match' })).toHaveCount(0);

    await search(page).fill('containerless');
    await expect(row(page, 'aui-5')).toBeVisible();
    await expect(row(page, 'aui-2')).toBeHidden();
    await search(page).fill('no host');
    await expect(row(page, 'aui-5')).toBeVisible();

    await search(page).fill('user');
    await expect(page.locator('components-tab .tree-search .search-count')).toHaveText('2 matches');
    await search(page).press('Enter');
    await search(page).press('Enter');
    await expect(row(page, 'aui-u2')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('components-tab .tree-search .search-count')).toHaveText('2 of 2');
    await expect(search(page)).toBeFocused();
    await search(page).press('Enter');
    await expect(row(page, 'aui-u1')).toHaveAttribute('aria-selected', 'true');
    await search(page).press('Shift+Enter');
    await expect(row(page, 'aui-u2')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('panel-app > [role=status]')).toHaveText('Match 2 of 2: user-card');
    await page.getByRole('button', { name: 'Previous match' }).click();
    await expect(row(page, 'aui-u1')).toHaveAttribute('aria-selected', 'true');

    await search(page).press('ArrowDown');
    expect(await activeId(page)).toBe('tree-aui-u1');
    await search(page).focus();
    await search(page).press('Escape');
    await expect(search(page)).toHaveValue('');
    await search(page).press('ArrowDown');
    expect(await activeId(page)).toBe('tree-aui-u1');
    await page.close();
  });

  test('search: the only match is selected when nothing is, and template controllers have the grey of their condition', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());
    const color = (id: string) => row(page, id).locator('.node-name').evaluate((name) => getComputedStyle(name).color);
    const muted = await page.evaluate(() => {
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.color = 'var(--text-muted)';
      const value = getComputedStyle(probe).color;
      probe.remove();
      return value;
    });
    expect([await color('aui-6'), (await color('aui-5')) === muted]).toEqual([muted, false]);

    await search(page).fill('plain');
    await expect(row(page, 'aui-5')).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('components-tab .tree-search .search-count')).toHaveText('1 of 1');
    await expect(search(page)).toBeFocused();
    await search(page).fill('shadow-child');
    await expect(page.locator('components-tab .tree-search .search-count')).toHaveText('1 match');
    await search(page).fill('');
    await expect(row(page, 'aui-5')).toHaveAttribute('aria-selected', 'true');
    await page.close();
  });

  test('tree pane states: looking, empty, error with retry, busy refresh', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await expect(page.getByText('Looking for components…')).toBeVisible();

    await setTree(page, []);
    await expect(page.getByText('No components found in this app.')).toBeVisible();
    await expect(page.locator('components-tab').getByRole('button', { name: 'Refresh', exact: true })).toBeVisible();

    await setTree(page, fixtureApps());
    await page.evaluate(() => {
      const w = window as any;
      w.__treeCalls = 0;
      w.__vm.componentsTab.debugHost.getComponentTreeV2 = async () => {
        w.__treeCalls++;
        return { error: 'TypeError: x is undefined\n    at walk' };
      };
    });
    await page.getByRole('button', { name: 'Refresh components' }).click();
    const alert = page.locator('components-tab [role=alert]');
    await expect(alert).toContainText('Could not read the component tree.');
    await expect(alert).toContainText('TypeError: x is undefined');
    await expect(alert).not.toContainText('at walk');
    await expect(row(page, 'aui-2')).toBeVisible();
    await alert.getByRole('button', { name: 'Retry' }).click();
    await expect.poll(() => page.evaluate(() => (window as any).__treeCalls)).toBe(2);

    await page.evaluate(() => {
      const w = window as any;
      w.__vm.componentsTab.debugHost.getComponentTreeV2 = () => new Promise((resolve) => (w.__resolveTree = resolve));
    });
    await row(page, 'aui-3').focus();
    await page.evaluate(() => { void (window as any).__vm.componentsTab.loadComponentTree(); });
    const tree = page.getByRole('tree', { name: 'Components' });
    await expect(tree).toHaveAttribute('aria-busy', 'true');
    expect(await activeId(page)).toBe('tree-aui-3');
    await page.evaluate((apps) => (window as any).__resolveTree({ version: 2, apps, generatedAt: 0 }), fixtureApps());
    await expect(tree).toHaveAttribute('aria-busy', 'false');
    expect(await activeId(page)).toBe('tree-aui-3');
    await page.close();
  });

  test('announces count changes and keeps a detached selection read-only until it returns', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());

    await setTree(page, fixtureApps({ users: 3 }));
    await expect(page.locator('panel-app > [role=status]')).toHaveText('Tree updated, 10 components.');

    await row(page, 'aui-7').click();
    await expect(page.locator('inspector-view .property-value.editable')).not.toHaveCount(0);
    await setTree(page, fixtureApps({ panel: false, users: 3 }));
    await expect(page.locator('.notice-title', { hasText: 'This component is no longer on the page.' })).toBeVisible();
    await expect(page.locator('inspector-view .property-value.editable')).toHaveCount(0);
    await expect(page.locator('inspector-view .property-row', { hasText: 'value' }).first()).toContainText('3');

    await setTree(page, fixtureApps({ users: 3 }));
    await expect(page.locator('.notice-title', { hasText: 'This component is no longer on the page.' })).toHaveCount(0);
    await expect(row(page, 'aui-7')).toHaveAttribute('aria-selected', 'true');
    await page.close();
  });

  test('an edit error reverts the row and is announced as an alert', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await page.evaluate(() => {
      (window as any).__vm.debugHost.setPropertyById = async () => ({ error: 'read-only' });
    });
    await setTree(page, fixtureApps());
    await row(page, 'aui-2').click();
    const value = page.locator('inspector-view .property-row', { hasText: 'value' }).first();
    await value.focus();
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('42');
    await page.keyboard.press('Enter');
    await expect(page.locator('inspector-view [role=alert]')).toHaveText('Could not set value: read-only');
    await expect(value.locator('.property-value')).toHaveText('3');
    await page.close();
  });

  test('shows no notice and no alert when watching is unavailable', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await page.evaluate(() => {
      (window as any).__vm.debugHost.watchComponent = async () => false;
    });
    await setTree(page, fixtureApps());
    await row(page, 'aui-2').click();
    await expect(page.locator('inspector-view .component-name')).toBeVisible();
    await expect(page.getByText('Changes are checked every 0.5 s')).toHaveCount(0);
    await expect(page.locator('components-tab [role=alert]')).toHaveCount(0);
    await page.close();
  });

  test('selectComponent from another tab switches to Components and focuses the row', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setTree(page, fixtureApps());

    await page.getByRole('tab', { name: 'Timeline' }).click();
    await expect(page.getByRole('tab', { name: 'Timeline' })).toHaveAttribute('aria-selected', 'true');
    await page.evaluate(() => (window as any).__vm.selectComponent('aui-u2'));
    await expect(page.getByRole('tab', { name: 'Components' })).toHaveAttribute('aria-selected', 'true');
    await expect(row(page, 'aui-u2')).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => activeId(page)).toBe('tree-aui-u2');
    await page.close();
  });

  test.describe('console reference hints', () => {
    // Mirrors the hook: most recent first, deduped, five slots
    async function stubConsoleRefs(page: Page) {
      await page.evaluate(() => {
        const w = window as any;
        const host = w.__vm.debugHost;
        w.__slots = [];
        w.__reveals = [];
        const slots = () => Array.from({ length: 5 }, (_, n) => w.__slots[n] ?? null);
        host.selectConsoleReference = async (id: string) => {
          w.__slots = [id, ...w.__slots.filter((s: string) => s !== id)].slice(0, 5);
          return slots();
        };
        host.getConsoleReferences = async () => slots();
        host.revealInElements = async (id: string) => {
          w.__reveals.push(id);
          return true;
        };
      });
    }
    const hint = (page: Page, id: string) => row(page, id).locator('.console-hint');

    test('a single click selects and shows $au0; only a double click reveals', async ({ context, extensionId }) => {
      const page = await context.newPage();
      await openPanel(page, extensionId);
      await stubConsoleRefs(page);
      await setTree(page, fixtureApps());

      await row(page, 'aui-2').locator('.node-name').click();
      await expect(row(page, 'aui-2')).toHaveAttribute('aria-selected', 'true');
      await expect(hint(page, 'aui-2')).toHaveText('$au0');
      await expect(row(page, 'aui-2')).toHaveAttribute('aria-description', 'Console: $au0');
      await expect(page.locator('inspector-view .console-ref')).toHaveCount(0);
      expect(await page.evaluate(() => (window as any).__reveals)).toEqual([]);

      await row(page, 'aui-3').locator('.node-name').dblclick();
      await expect.poll(() => page.evaluate(() => (window as any).__reveals)).toEqual(['aui-3']);
      await expect(hint(page, 'aui-3')).toHaveText('$au0');

      await row(page, 'aui-2').focus();
      await page.keyboard.press('Alt+Enter');
      await expect.poll(() => page.evaluate(() => (window as any).__reveals)).toEqual(['aui-3', 'aui-2']);
      await page.close();
    });

    test('a hovered row shows its own older slot and unselected rows show none', async ({ context, extensionId }) => {
      const page = await context.newPage();
      await openPanel(page, extensionId);
      await stubConsoleRefs(page);
      await setTree(page, fixtureApps());

      for (const id of ['aui-2', 'aui-3', 'aui-5']) {
        await row(page, id).locator('.node-name').click();
        await expect(row(page, id)).toHaveAttribute('aria-selected', 'true');
      }
      await expect(hint(page, 'aui-2')).toBeHidden();
      await row(page, 'aui-2').hover();
      await expect(hint(page, 'aui-2')).toBeVisible();
      await expect(hint(page, 'aui-2')).toHaveText('$au2');
      await expect(hint(page, 'aui-8')).toHaveCount(0);
      await page.close();
    });

    test('hides the row hint in a narrow tree pane and the panel header has no Console line', async ({ context, extensionId }) => {
      const page = await context.newPage();
      await openPanel(page, extensionId);
      await stubConsoleRefs(page);
      await setTree(page, fixtureApps());

      await row(page, 'aui-2').locator('.node-name').click();
      await expect(hint(page, 'aui-2')).toBeVisible();
      await page.getByRole('separator', { name: 'Resize component tree' }).focus();
      await page.keyboard.press('Home');
      await expect.poll(() => page.locator('.tree-pane').evaluate((el) => el.getBoundingClientRect().width)).toBeLessThan(240);
      await expect(hint(page, 'aui-2')).toBeHidden();
      await expect(page.locator('inspector-view .console-ref')).toHaveCount(0);
      await page.close();
    });
  });
});
