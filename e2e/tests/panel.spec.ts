import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';

const TABS = ['Components', 'Timeline', 'Router', 'Services', 'Store'];

const component = {
  name: 'user-card',
  key: 'au:resource:custom-element:user-card',
  instanceId: 'aui-3',
  bindables: [{ name: 'user', value: 'Ana', type: 'string' }],
  properties: [],
};

async function openPanel(page: Page, extensionId: string, width = 1280) {
  await page.setViewportSize({ width, height: 720 });
  await page.goto(`chrome-extension://${extensionId}/panel.html`);
  await page.waitForSelector('panel-app', { timeout: 10000 });
}

function setPanel(page: Page, state: Record<string, unknown>) {
  return page.evaluate((next) => {
    const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
    Object.assign(vm, next);
  }, state);
}

async function detect(page: Page, withSelection = false) {
  await setPanel(page, { detectionState: 'detected', ...(withSelection ? { selectedElement: component } : {}) });
  await page.waitForSelector('components-tab', { state: 'attached' });
  await page.evaluate(() => {
    const tab = (document.querySelector('components-tab') as any).$au['au:resource:custom-element'].viewModel;
    tab.componentTree = [
      { key: 'aui-1', name: 'my-app', tagName: 'my-app', type: 'custom-element', hasChildren: true, childCount: 1, children: [
        { key: 'aui-3', name: 'user-card', tagName: 'user-card', type: 'custom-element', hasChildren: false, childCount: 0 },
      ] },
    ];
  });
  await page.waitForTimeout(100);
}

const componentsPanel = (page: Page) => page.locator('#panel-components');
const separator = (page: Page) => componentsPanel(page).getByRole('separator');
const startWidth = (page: Page) => componentsPanel(page).locator('.split-start').evaluate((el) => el.getBoundingClientRect().width);

test.describe('Aurelia panel', () => {
  test('loads without console errors and uses the shared inspector', async ({ context, extensionId }) => {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await openPanel(page, extensionId);
    await detect(page, true);

    await expect(page.locator('panel-app')).toBeVisible();
    expect(await page.locator('inspector-view').count()).toBeGreaterThanOrEqual(1);
    expect(await page.locator('[aria-live]').count()).toBe(1);
    await expect(page.locator('[aria-live]')).toHaveAttribute('role', 'status');
    expect(errors).toEqual([]);
    await page.close();
  });

  test('renders the five tabs and moves the selection with the arrow keys', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);

    const tablist = page.getByRole('tablist');
    const tabs = tablist.getByRole('tab');
    await expect(tabs).toHaveText(TABS);
    await expect(page.getByRole('tab', { selected: true })).toHaveText('Components');

    await page.getByRole('tab', { name: 'Components' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Timeline' })).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Timeline' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: 'Components' })).toHaveAttribute('aria-selected', 'false');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('tab', { name: 'Components' })).toHaveAttribute('aria-selected', 'true');
    await page.close();
  });

  test('shows placeholders with a split layout on the other tabs', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);

    for (const name of TABS.slice(1)) {
      await page.getByRole('tab', { name }).click();
      const panel = page.locator(`#panel-${name.toLowerCase()}`);
      await expect(panel).toBeVisible();
      await expect(panel).toContainText('Coming in a later version.');
      expect(await panel.getByRole('separator').count()).toBe(1);
    }
    expect(await page.locator('[role="tabpanel"]').count()).toBe(5);
    await page.close();
  });

  test('restores the last active tab after a reload', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await page.getByRole('tab', { name: 'Router' }).click();

    await page.reload();
    await page.waitForSelector('panel-app');
    await detect(page);
    await expect(page.getByRole('tab', { selected: true })).toHaveText('Router');
    await page.close();
  });

  test('resizes the Components split with the keyboard and resets with Enter', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);

    await expect(separator(page)).toHaveAttribute('aria-orientation', 'vertical');
    await expect(separator(page)).toHaveAttribute('aria-label', 'Resize component tree');
    await expect(separator(page)).toHaveAttribute('aria-valuenow', '35');
    const before = await startWidth(page);
    await separator(page).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect(Math.abs((await startWidth(page)) - before - 32)).toBeLessThanOrEqual(1);
    await page.keyboard.press('ArrowLeft');
    expect(Math.abs((await startWidth(page)) - before - 16)).toBeLessThanOrEqual(1);
    await page.keyboard.press('Enter');
    await expect(separator(page)).toHaveAttribute('aria-valuenow', '35');
    await page.close();
  });

  test('stacks below 720px and goes back side by side', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    const boxes = async () => ({
      start: (await componentsPanel(page).locator('.split-start').boundingBox())!,
      end: (await componentsPanel(page).locator('.split-end').boundingBox())!,
    });

    await page.setViewportSize({ width: 640, height: 720 });
    await expect(separator(page)).toHaveAttribute('aria-orientation', 'horizontal');
    let { start, end } = await boxes();
    expect(end.y).toBeGreaterThanOrEqual(start.y + start.height);

    await page.setViewportSize({ width: 1024, height: 720 });
    await expect(separator(page)).toHaveAttribute('aria-orientation', 'vertical');
    ({ start, end } = await boxes());
    expect(end.x).toBeGreaterThanOrEqual(start.x + start.width);
    await page.close();
  });

  test('collapses the tabs into a menu below 400px', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId, 360);
    await detect(page);

    await expect(page.getByRole('tablist')).toBeHidden();
    const menuButton = page.locator('button[aria-haspopup="menu"]', { hasText: 'Components' });
    await expect(menuButton).toBeVisible();
    await menuButton.click();
    await page.getByRole('menuitemradio', { name: 'Router' }).click();
    await expect(page.locator('#panel-router')).toBeVisible();
    await page.close();
  });

  test('labels the panel actions toolbar', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);

    const toolbar = page.getByRole('toolbar', { name: 'Panel actions' });
    await expect(toolbar.getByRole('button', { name: 'Pick a component on the page' })).toBeDisabled();
    await expect(toolbar.getByRole('button', { name: 'Highlight on hover' })).toBeDisabled();
    await expect(toolbar.getByRole('button', { name: 'Settings' })).toBeEnabled();
    await page.close();
  });

  for (const [variant, hasPreHook] of [['A', true], ['B', false]] as const) {
    test(`not detected variant ${variant} hides the tablist but keeps Settings`, async ({ context, extensionId }) => {
      const page = await context.newPage();
      await openPanel(page, extensionId);
      await setPanel(page, { hasPreHook, detectionState: 'not-found' });

      await expect(page.getByText('No Aurelia application detected')).toBeVisible();
      expect(await page.getByRole('tablist').count()).toBe(0);
      await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
      expect(await page.getByRole('button', { name: 'Reload page' }).count()).toBe(hasPreHook ? 0 : 1);
      expect(await page.locator('[aria-live]').count()).toBe(1);
      await page.close();
    });
  }

  test('supports the full keyboard path', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page, true);

    const tabUntil = async (predicate: () => Promise<boolean>) => {
      for (let i = 0; i < 25 && !(await predicate()); i++) await page.keyboard.press('Tab');
      expect(await predicate()).toBe(true);
    };
    const focused = (selector: string) => () => page.evaluate((s) => !!document.activeElement?.matches(s), selector);

    await tabUntil(focused('[role="tab"]'));
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Timeline' })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('tab', { name: 'Components' })).toBeFocused();

    await tabUntil(focused('[role="treeitem"]'));
    await page.keyboard.press('Enter');
    await expect(page.locator('[role="treeitem"][aria-selected="true"]')).toHaveCount(1);

    await tabUntil(focused('#panel-components [role="separator"]'));
    const before = Number(await separator(page).getAttribute('aria-valuenow'));
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    expect(Number(await separator(page).getAttribute('aria-valuenow'))).toBeGreaterThan(before);
    await page.keyboard.press('Enter');
    await expect(separator(page)).toHaveAttribute('aria-valuenow', '35');

    await tabUntil(focused('inspector-view .section-header'));
    const header = page.locator('inspector-view .section-header:focus');
    const expanded = await header.getAttribute('aria-expanded');
    await page.keyboard.press('Space');
    await expect(header).toHaveAttribute('aria-expanded', expanded === 'true' ? 'false' : 'true');
    await page.close();
  });
});

test.describe('Aurelia panel settings', () => {
  test('restores settings after a reload', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await page.getByRole('button', { name: 'Settings' }).click();
    const dialog = page.getByRole('dialog', { name: 'Settings' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('checkbox', { name: 'Follow Elements selection' })).toBeFocused();

    await dialog.getByRole('radio', { name: 'Light' }).check();
    await dialog.getByRole('checkbox', { name: 'Follow Elements selection' }).uncheck();
    await expect(page.locator('html')).toHaveClass('light');
    await expect(page.locator('[role="status"]')).toHaveText('Follow Elements selection off');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();

    await page.reload();
    await page.waitForSelector('panel-app');
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('radio', { name: 'Light' })).toBeChecked();
    await expect(page.getByRole('checkbox', { name: 'Follow Elements selection' })).not.toBeChecked();
    await page.close();
  });

  test('keeps working when storage throws', async ({ context, extensionId }) => {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      const deny = () => {
        throw new Error('storage denied');
      };
      Storage.prototype.getItem = deny;
      Storage.prototype.setItem = deny;
    });
    await openPanel(page, extensionId);
    await page.getByRole('button', { name: 'Settings' }).click();
    await page.getByRole('radio', { name: 'Dark' }).check();
    await expect(page.locator('html')).toHaveClass('dark');
    await page.getByRole('checkbox', { name: 'Highlight on hover' }).uncheck();
    await expect(page.getByRole('button', { name: 'Highlight on hover' })).toHaveAttribute('aria-pressed', 'false');
    expect(errors).toEqual([]);
    await page.close();
  });
});
