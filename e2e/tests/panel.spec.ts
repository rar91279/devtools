import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';

// panel.html alone has no page, so no plugin panel and no Plugins tab
const TABS = ['Overview', 'Components', 'Services', 'Resources', 'Timeline', 'Messaging', 'Profiler', 'Memory', 'Router', 'Store'];
const TAB_GROUPS: Record<string, string> = { Overview: 'overview', Components: 'inspect', Services: 'inspect', Resources: 'inspect', Timeline: 'performance', Messaging: 'performance', Profiler: 'performance', Memory: 'performance', Router: 'app', Store: 'app' };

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
    const { status, ...rest } = next as { status?: object };
    Object.assign(vm, rest);
    Object.assign(vm.status, status);
  }, state);
}

async function detect(page: Page, withSelection = false) {
  await setPanel(page, { status: { state: 'detected' }, ...(withSelection ? { selectedElement: component } : {}) });
  await page.waitForSelector('components-tab', { state: 'attached' });
  await setTree(page, [node('aui-1', 'my-app', [node('aui-3', 'user-card')])]);
}

const node = (componentId: string, name: string, children: unknown[] = [], kind = 'custom-element') =>
  ({ componentId, name, kind, containerless: false, inShadowRoot: false, appIndex: 0, children });

/** Resolves after the page drew its next frame, by which time Aurelia has rendered what the step before changed */
const nextFrame = (page: Page) => page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

// panel.html has no inspected window, so the tab's debug host gets a fixed snapshot
async function setTree(page: Page, apps: unknown[]) {
  await page.evaluate(async (roots) => {
    const tab = (document.querySelector('components-tab') as any).$au['au:resource:custom-element'].viewModel;
    tab.debugHost.getComponentTreeV2 = async () => ({ version: 2, apps: roots, generatedAt: 0 });
    // An empty tree would otherwise be read again for 10 s before the empty state shows
    tab.navigationRetries = 0;
    await tab.loadComponentTree();
  }, apps);
  await nextFrame(page);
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

  test('renders the tabs and moves the selection with the arrow keys', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);

    const tablist = page.getByRole('tablist');
    const tabs = tablist.getByRole('tab');
    await expect(tabs).toHaveText(TABS);
    await expect(page.getByRole('tab', { selected: true })).toHaveText('Components');

    await page.getByRole('tab', { name: 'Components' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Services' })).toBeFocused();
    await expect(page.getByRole('tab', { name: 'Services' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tab', { name: 'Components' })).toHaveAttribute('aria-selected', 'false');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('tab', { name: 'Components' })).toHaveAttribute('aria-selected', 'true');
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

  for (const width of [360, 554, 1200]) {
    test(`at ${width}px every tab is in the bar or in the More tabs menu, none clipped`, async ({ context, extensionId }) => {
      const page = await context.newPage();
      await openPanel(page, extensionId, width);
      await detect(page);

      const tablist = page.getByRole('tablist', { name: 'Aurelia panel' });
      const shown = await tablist.getByRole('tab').allTextContents();
      const more = page.getByRole('button', { name: 'More tabs' });
      const hidden = (await more.count()) ? await more.click().then(() => page.getByRole('menuitemradio').allTextContents()) : [];
      expect([...shown, ...hidden]).toEqual(TABS);
      if (width === 1200) {
        expect(hidden).toEqual([]);
        expect(await tablist.locator('.group-start').evaluateAll((tabs) => tabs.map((tab) => tab.id))).toEqual(['tab-components', 'tab-timeline', 'tab-router']);
      }
      if (width === 554) {
        // how many tabs fit depends on the system UI font, which differs between Windows and Linux
        expect(shown.length).toBeGreaterThanOrEqual(6);
        expect(hidden).toEqual(expect.arrayContaining(['Memory', 'Router', 'Store']));
        const menu = hidden.flatMap((label, i) => (i > 0 && TAB_GROUPS[label] !== TAB_GROUPS[hidden[i - 1]] ? ['|', label] : [label]));
        expect(await page.getByRole('menu').locator('> *').evaluateAll((items) => items.map((item) => (item.getAttribute('role') === 'separator' ? '|' : item.textContent!.trim())))).toEqual(menu);
        await expect(page.locator('#tab-overview img')).toHaveAttribute('alt', '');
        await expect(page.getByRole('tab', { name: 'Overview' })).toHaveCount(1);
        await expect(page.locator('.panel-logo')).toHaveCount(0);
      }
      if (width === 360) expect(hidden.length).toBeGreaterThan(0);
      const clipped = await tablist.evaluate((list) => list.scrollWidth > list.clientWidth);
      expect(clipped).toBe(false);
      if (!hidden.length) return page.close();

      await expect(more).toHaveAttribute('title', 'More tabs');
      const last = hidden.at(-1)!;
      await page.getByRole('menuitemradio', { name: last }).click();
      await expect(tablist.getByRole('tab', { name: last })).toHaveAttribute('aria-selected', 'true');
      await expect(page.locator(`#panel-${last.toLowerCase()}`)).toBeVisible();
      await page.close();
    });
  }

  test('labels the panel actions toolbar', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);

    const toolbar = page.getByRole('toolbar', { name: 'Panel actions' });
    expect(await toolbar.getByRole('button').evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label')))).toEqual(['Pick a component on the page', 'Settings']);
    await page.close();
  });

  for (const [variant, hasPreHook] of [['A', true], ['B', false]] as const) {
    test(`not detected variant ${variant} hides the tablist but keeps Settings`, async ({ context, extensionId }) => {
      const page = await context.newPage();
      await openPanel(page, extensionId);
      await setPanel(page, { status: { hasPreHook, state: 'not-found' } });

      await expect(page.getByText(variant === 'A' ? 'No Aurelia app on this page yet' : 'No Aurelia app detected')).toBeVisible();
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
    await expect(page.getByRole('tab', { name: 'Services' })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByRole('tab', { name: 'Components' })).toBeFocused();

    await tabUntil(focused('[role="treeitem"]'));
    await page.keyboard.press('Enter');
    await expect(page.locator('[role="treeitem"][aria-selected="true"]')).toHaveCount(1);
    await expect.poll(focused('.inspector-pane')).toBe(true);
    await page.keyboard.press('Escape');
    await expect.poll(focused('[role="treeitem"][aria-selected="true"]')).toBe(true);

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
    const dialog = page.getByRole('region', { name: 'Settings' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Settings' })).toBeFocused();

    await dialog.getByRole('checkbox', { name: 'Follow Elements selection' }).uncheck();
    await expect(page.locator('[role="status"]')).toHaveText('Follow Elements selection off');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByRole('button', { name: 'Settings' })).toBeFocused();

    await page.reload();
    await page.waitForSelector('panel-app');
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('checkbox', { name: 'Follow Elements selection' })).not.toBeChecked();
    await page.close();
  });

  test('keeps working when storage throws', async ({ context, extensionId }) => {
    const page = await context.newPage();
    const errors: string[] = [];
    // Settings scans the JetBrains ports, and Chrome logs each refused connection
    page.on('console', (message) => message.type() === 'error' && !message.text().startsWith('Failed to load resource') && errors.push(message.text()));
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
    await page.getByRole('checkbox', { name: 'Highlight on hover' }).uncheck();
    await expect(page.getByRole('status')).toHaveText('Highlight on hover off');
    expect(errors).toEqual([]);
    await page.close();
  });
});

async function openSidebar(page: Page, extensionId: string, width = 400) {
  await page.setViewportSize({ width, height: 720 });
  await page.goto(`chrome-extension://${extensionId}/sidebar.html`);
  await page.waitForSelector('sidebar-app', { timeout: 10000 });
  await page.evaluate((selected) => {
    const app = (document.querySelector('sidebar-app') as any).$au['au:resource:custom-element'].viewModel;
    Object.assign(app, { selectedElement: selected, selectedNodeType: 'custom-element' });
    app.status.state = 'detected';
  }, { ...component, properties: [{ name: 'count', value: 1, type: 'number' }] });
  await nextFrame(page);
}

// Stands in for the debug host answer a DevTools window would give after a tree selection.
function stubTreeSelection(page: Page) {
  return page.evaluate(() => {
    const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
    vm.debugHost.selectComponentByKey = (key: string) => {
      vm.selectedElement = {
        name: key === 'aui-1' ? 'my-app' : 'user-card',
        key,
        instanceId: key,
        bindables: [{ name: 'user', value: 'Ana', type: 'string' }],
        properties: [],
      };
    };
  });
}

const sectionTitles = (page: Page) => page.locator('inspector-view .section-title').allTextContents();
const liveValue = async (page: Page) => Number(await separator(page).getAttribute('aria-valuenow'));

test.describe('Aurelia panel shell acceptance', () => {
  test('tab list has one tab stop, wraps and supports Home/End', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);

    const tab = (name: string) => page.getByRole('tab', { name });
    await expect(page.locator('tab-bar').first().locator('[role="tab"][tabindex="0"]')).toHaveCount(1);
    await expect(page.locator('tab-bar').first().locator('[role="tab"][tabindex="-1"]')).toHaveCount(9);
    await expect(tab('Components')).toHaveAttribute('tabindex', '0');

    await tab('Components').focus();
    await page.keyboard.press('End');
    await expect(tab('Store')).toBeFocused();
    await expect(tab('Store')).toHaveAttribute('aria-selected', 'true');
    await expect(tab('Store')).toHaveAttribute('tabindex', '0');
    await page.keyboard.press('ArrowRight');
    await expect(tab('Overview')).toBeFocused();
    await expect(tab('Overview')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(tab('Store')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(tab('Overview')).toBeFocused();
    await expect(tab('Overview')).toHaveAttribute('aria-selected', 'true');
    await page.close();
  });

  test('falls back to Overview when the stored tab is invalid', async ({ context, extensionId }) => {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('au-devtools.panel.tab', 'bogus'));
    await openPanel(page, extensionId);
    await detect(page);

    await expect(page.getByRole('tab', { selected: true })).toHaveText('Overview');
    expect(errors).toEqual([]);
    await page.close();
  });

  test('Enter on a tree row updates the inspector header and the breadcrumb', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await stubTreeSelection(page);

    await expect(componentsPanel(page).getByText('Select a component in the tree or pick one on the page.')).toBeVisible();
    await page.getByRole('treeitem', { name: 'my-app' }).focus();
    await page.keyboard.press('ArrowRight');
    const row = page.getByRole('treeitem', { name: 'user-card' });
    await row.focus();
    await page.keyboard.press('Enter');

    await expect(row).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('inspector-view .component-name')).toHaveText('user-card');
    const crumbs = page.getByRole('navigation', { name: 'Component path' }).locator('.crumb');
    await expect(crumbs).toHaveText(['my-app']);
    await expect(page.getByRole('navigation', { name: 'Component path' })).toHaveText(/^\s*my-app\s*›\s*$/);
    await expect(page.locator('nav.breadcrumb [aria-current]')).toHaveCount(0);
    await page.close();
  });

  test('switching tabs keeps the split size and the selected component', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await stubTreeSelection(page);
    await page.getByRole('treeitem', { name: 'my-app' }).click();
    await separator(page).focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    const value = await separator(page).getAttribute('aria-valuenow');
    const width = await startWidth(page);

    await page.getByRole('tab', { name: 'Router' }).click();
    await expect(componentsPanel(page)).toBeHidden();
    await page.getByRole('tab', { name: 'Components' }).click();

    await expect(separator(page)).toHaveAttribute('aria-valuenow', value!);
    expect(await startWidth(page)).toBe(width);
    await expect(page.locator('inspector-view .component-name')).toHaveText('my-app');
    await page.close();
  });

  test('empty tree shows the empty notice', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await setTree(page, []);

    await expect(componentsPanel(page).getByText('No components found in this app.')).toBeVisible();
    await expect(page.getByRole('tree')).toBeHidden();
    await page.close();
  });

  test('selected custom-attribute row uses --text for its secondary text', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    for (const theme of ['light', 'dark']) {
      await page.evaluate((cls) => {
        document.documentElement.className = cls;
      }, theme);
      await setTree(page, [node('attr-1', 'tooltip', [], 'custom-attribute')]);
      const row = page.getByRole('treeitem', { name: /tooltip/ });
      await row.click();
      await expect(row).toHaveAttribute('aria-selected', 'true');
      const [kind, text] = await page.evaluate(() => {
        const probe = document.body.appendChild(document.createElement('span'));
        probe.style.color = 'var(--text)';
        const colors = [getComputedStyle(document.querySelector('[role="treeitem"] .node-kind')!).color, getComputedStyle(probe).color];
        probe.remove();
        return colors;
      });
      expect(kind, theme).toBe(text);
    }
    await page.close();
  });
});

test.describe('Aurelia panel split pane', () => {
  test('separator values are integers within bounds and Shift/Home/End resize', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);

    const [now, min, max] = await separator(page).evaluate((el) =>
      ['aria-valuenow', 'aria-valuemin', 'aria-valuemax'].map((name) => el.getAttribute(name)!)
    );
    for (const value of [now, min, max]) expect(value).toMatch(/^\d+$/);
    expect(Number(now)).toBeGreaterThanOrEqual(Number(min));
    expect(Number(now)).toBeLessThanOrEqual(Number(max));
    await expect(separator(page)).toHaveAttribute('tabindex', '0');

    const total = await componentsPanel(page).locator('split-pane').evaluate((el) => el.getBoundingClientRect().width);
    const before = await startWidth(page);
    await separator(page).focus();
    await page.keyboard.press('Shift+ArrowRight');
    expect(Math.abs((await startWidth(page)) - before - 64)).toBeLessThanOrEqual(1);
    await page.keyboard.press('Home');
    expect(Math.abs((await startWidth(page)) - 200)).toBeLessThanOrEqual(1);
    await page.keyboard.press('End');
    expect(Math.abs((await startWidth(page)) - (total - 240))).toBeLessThanOrEqual(1);
    await page.close();
  });

  test('dragging the separator resizes the panes', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);

    const before = await startWidth(page);
    const valueBefore = await liveValue(page);
    const box = (await separator(page).boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 50, y, { steps: 5 });
    await page.mouse.move(x + 100, y, { steps: 5 });
    await page.mouse.up();

    expect(Math.abs((await startWidth(page)) - before - 100)).toBeLessThanOrEqual(3);
    expect(await liveValue(page)).toBeGreaterThan(valueBefore);
    await page.close();
  });

  test('split size survives a reload and orientations are stored separately', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await separator(page).focus();
    await page.keyboard.press('Shift+ArrowRight');
    const sideBySide = await separator(page).getAttribute('aria-valuenow');
    expect(sideBySide).not.toBe('35');

    await page.reload();
    await page.waitForSelector('panel-app');
    await detect(page);
    await expect(separator(page)).toHaveAttribute('aria-valuenow', sideBySide!);

    await page.setViewportSize({ width: 640, height: 720 });
    await expect(separator(page)).toHaveAttribute('aria-orientation', 'horizontal');
    const stacked = await liveValue(page);
    await separator(page).focus();
    await page.keyboard.press('ArrowDown');
    await expect.poll(() => liveValue(page)).toBeGreaterThan(stacked);
    await page.keyboard.press('ArrowUp');
    await expect.poll(() => liveValue(page)).toBe(stacked);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');

    await page.setViewportSize({ width: 1280, height: 720 });
    await expect(separator(page)).toHaveAttribute('aria-orientation', 'vertical');
    await expect(separator(page)).toHaveAttribute('aria-valuenow', sideBySide!);
    await page.close();
  });
});

test.describe('Aurelia panel states', () => {
  test('disabled notice has no reload button', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setPanel(page, { status: { hasPreHook: false, state: 'disabled' } });

    await expect(page.getByText('Aurelia DevTools is disabled on this page')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reload page' })).toHaveCount(0);
    await page.close();
  });

  test('variant B reloads only on request and explains the missing pre-hook', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await page.evaluate(() => {
      const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
      (window as any).reloads = 0;
      vm.debugHost.reloadInspectedPage = () => (window as any).reloads++;
      vm.status.hasPreHook = false;
      vm.status.state = 'not-found';
    });

    await expect(page.getByText('No Aurelia app detected')).toBeVisible();
    await expect(page.getByText(/not active when this page loaded/i)).toBeVisible();
    // a check that the panel does not reload on its own: give a late reload time to happen
    await page.waitForTimeout(2500);
    expect(await page.evaluate(() => (window as any).reloads)).toBe(0);
    await page.getByRole('button', { name: 'Reload page' }).click();
    expect(await page.evaluate(() => (window as any).reloads)).toBe(1);
    await page.close();
  });

  test('variant A says later apps are picked up automatically and lists what to check', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setPanel(page, { status: { hasPreHook: true, state: 'not-found' } });

    await expect(page.getByText(/picked up automatically/i)).toBeVisible();
    await expect(page.locator('.notice-checks li')).toHaveText([
      'Production build? Some builds remove what DevTools needs to find the app.',
      'Opened the page before installing the extension? Reload the page.',
    ]);
    await expect(page.getByRole('link', { name: 'Troubleshooting' })).toHaveAttribute('href', 'https://rar91279.github.io/devtools/aurelia-devtools/2.0/troubleshooting.html');
    await page.close();
  });

  test('the Troubleshooting link uses the accent text colour in dark mode', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: 'dark' });
    await openPanel(page, extensionId);
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);
    await setPanel(page, { status: { hasPreHook: true, state: 'not-found' } });

    await expect(page.getByRole('link', { name: 'Troubleshooting' })).toHaveCSS('color', 'rgb(240, 154, 201)');
    await page.close();
  });

  test('extension reload shows an alert', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await setPanel(page, { status: { invalidated: true } });

    await expect(page.getByRole('alert')).toContainText('Extension was reloaded');
    await page.close();
  });

  test('announces the detected app in the one status region', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    const before = await page.locator('[aria-live]').elementHandle();
    await page.evaluate(async () => {
      const region = document.querySelector('[aria-live]')!;
      const texts: string[] = ((window as any).announced = []);
      new MutationObserver(() => texts.push(region.textContent!.trim())).observe(region, {
        childList: true,
        characterData: true,
        subtree: true,
      });
      const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
      vm.debugHost.getDetectionState = async () => ({ state: 'detected', version: 2, hasPreHook: true });
      await vm.refreshDetectionState();
    });

    await expect.poll(() => page.evaluate(() => (window as any).announced[0])).toBe('Aurelia 2 app detected');
    // The tree load right after detection must queue behind the 2s window, not replace the message.
    await page.waitForTimeout(500);
    await expect(page.locator('[aria-live]')).toHaveText('Aurelia 2 app detected');
    await expect(page.locator('[aria-live]')).toHaveCount(1);
    expect(await before!.evaluate((el) => el.isConnected)).toBe(true);
    await expect(page.locator('state-notice [aria-live]')).toHaveCount(0);
    await page.close();
  });
});

test.describe('Aurelia panel settings page', () => {
  test('the gear swaps the open tab for Settings and Back brings the tab back unchanged', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await page.getByRole('tab', { name: 'Timeline' }).click();
    const gear = page.getByRole('button', { name: 'Settings' });
    await gear.click();

    const settings = page.getByRole('region', { name: 'Settings' });
    await expect(settings).toBeVisible();
    await expect(gear).toHaveAttribute('aria-expanded', 'true');
    await expect(settings.getByRole('heading', { name: 'Settings' })).toBeFocused();
    await expect(page.getByRole('tablist')).toBeHidden();
    await expect(page.getByRole('status')).toHaveText('Settings');
    await page.mouse.click(600, 600);
    await expect(settings).toBeVisible();

    await settings.getByRole('button', { name: 'Back to Timeline' }).click();
    await expect(settings).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Timeline' })).toHaveAttribute('aria-selected', 'true');
    await expect(gear).toBeFocused();
    await expect(page.getByRole('status')).toHaveText('Timeline');
    await page.close();
  });

  test('? opens the Keyboard shortcuts view and Escape closes it', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await page.getByRole('button', { name: 'Settings' }).focus();
    await page.keyboard.press('Shift+?');
    const view = page.getByRole('region', { name: 'Keyboard shortcuts' });
    await expect(view.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeFocused();
    await expect(view.getByRole('rowgroup').filter({ has: page.getByRole('rowheader', { name: 'Any details with the button' }) }).getByRole('row', { name: /^Alt\+Shift\+O / })).toContainText('Open in editor');
    await expect(view.getByRole('button', { name: 'Back to Components' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(view).toHaveCount(0);
    await page.close();
  });

  test('Settings links to the Keyboard shortcuts view and Back returns to Settings', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    const settings = page.getByRole('region', { name: 'Settings' });
    expect(await settings.locator('legend').allTextContents()).toEqual(['Components', 'Recording', 'Privacy', 'Editor']);
    await expect(page.getByRole('button', { name: 'Pick a component on the page' })).toHaveCount(0);
    await expect(settings.getByRole('spinbutton', { name: /^Keep the last .*Timeline events$/ })).toBeVisible();
    expect(await settings.locator('label.setting-number').getAttribute('title')).toBe('Each kept event uses memory in the page and in DevTools.');
    expect(await settings.getByRole('checkbox', { name: 'Track updates' }).evaluate((box) => box.closest('fieldset')!.querySelector('legend')!.textContent)).toBe('Components');
    expect(await settings.getByRole('table').count()).toBe(0);
    const outline = await settings.getByRole('heading', { name: 'Settings' }).evaluate((h) => getComputedStyle(h).outlineStyle);
    expect(outline).toBe('none');
    await settings.getByRole('button', { name: 'Keyboard shortcuts' }).click();
    const view = page.getByRole('region', { name: 'Keyboard shortcuts' });
    await expect(view.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeFocused();
    await view.getByRole('button', { name: 'Back to Settings' }).click();
    await expect(settings.getByRole('button', { name: 'Keyboard shortcuts' })).toBeFocused();
    await page.close();
  });

  test('applies hover highlight immediately and offers no theme of its own', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await page.getByRole('button', { name: 'Settings' }).click();
    await expect(page.getByRole('radio')).toHaveCount(0);

    await page.getByRole('checkbox', { name: 'Highlight on hover' }).uncheck();
    expect(await page.evaluate(() => localStorage.getItem('au-devtools.hoverHighlight'))).toBe('false');
    await page.close();
  });

  test('ignores a theme stored by older versions', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: 'light' });
    await page.addInitScript(() => localStorage.setItem('au-devtools.theme', 'dark'));
    await openPanel(page, extensionId);
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await page.close();
  });

  test('outside DevTools the theme follows the OS colour scheme', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.emulateMedia({ colorScheme: 'dark' });
    await openPanel(page, extensionId);
    await expect(page.locator('html')).toHaveClass(/\bdark\b/);

    await page.emulateMedia({ colorScheme: 'light' });
    await expect(page.locator('html')).toHaveClass(/\blight\b/);
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/);
    await page.close();
  });
});

test.describe('Panel and sidebar together', () => {
  test('both surfaces render the same inspector sections in the same order', async ({ context, extensionId }) => {
    const panel = await context.newPage();
    await openPanel(panel, extensionId);
    await detect(panel);
    await setPanel(panel, { selectedElement: { ...component, properties: [{ name: 'count', value: 1, type: 'number' }] } });
    const sidebar = await context.newPage();
    await openSidebar(sidebar, extensionId);

    const panelTitles = await sectionTitles(panel);
    expect(panelTitles.length).toBeGreaterThan(0);
    expect(await sectionTitles(sidebar)).toEqual(panelTitles);
    expect(panelTitles).not.toContain('Timeline');
    await panel.close();
    await sidebar.close();
  });

  test('section expansion carries from the panel to the sidebar', async ({ context, extensionId }) => {
    const panel = await context.newPage();
    await openPanel(panel, extensionId);
    await detect(panel, true);
    const bindables = (page: Page) => page.locator('inspector-view .section-header', { hasText: 'Bindables' });
    await expect(bindables(panel)).toHaveAttribute('aria-expanded', 'true');
    await bindables(panel).click();
    await expect(bindables(panel)).toHaveAttribute('aria-expanded', 'false');

    const sidebar = await context.newPage();
    await openSidebar(sidebar, extensionId);
    await expect(bindables(sidebar)).toHaveAttribute('aria-expanded', 'false');
    await panel.close();
    await sidebar.close();
  });

  test('turning follow selection off in the sidebar shows the strip and unchecks it in the panel settings', async ({ context, extensionId }) => {
    const sidebar = await context.newPage();
    await openSidebar(sidebar, extensionId);
    const toolbar = sidebar.getByRole('toolbar', { name: 'Aurelia inspector' });
    expect(await toolbar.getByRole('button').evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label')))).toEqual(['Pick a component on the page', 'Settings']);
    await expect(sidebar.getByText('Not following the Elements selection.')).toHaveCount(0);
    await toolbar.getByRole('button', { name: 'Settings' }).click();
    await sidebar.getByRole('checkbox', { name: 'Follow Elements selection' }).uncheck();
    await sidebar.keyboard.press('Escape');
    await expect(sidebar.getByText('Not following the Elements selection.')).toBeVisible();

    const panel = await context.newPage();
    await openPanel(panel, extensionId);
    await panel.getByRole('button', { name: 'Settings' }).click();
    await expect(panel.getByRole('checkbox', { name: 'Follow Elements selection' })).not.toBeChecked();
    await panel.close();

    await sidebar.getByRole('button', { name: 'Follow again' }).click();
    await expect(sidebar.getByText('Not following the Elements selection.')).toHaveCount(0);
    await expect(sidebar.getByRole('status').filter({ hasText: /^Following the Elements selection$/ })).toHaveCount(1);
    await sidebar.close();
  });

  test('Settings in a 200px pane does not scroll sideways and keeps the gear visible', async ({ context, extensionId }) => {
    const sidebar = await context.newPage();
    await openSidebar(sidebar, extensionId, 200);
    await sidebar.getByRole('button', { name: 'Settings' }).click();
    const page = sidebar.locator('settings-page');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeFocused();
    const sizes = await sidebar.evaluate(() => {
      const host = document.querySelector('settings-page')!;
      return [host.scrollWidth, host.clientWidth, document.documentElement.scrollWidth, document.documentElement.clientWidth];
    });
    expect(sizes[0]).toBeLessThanOrEqual(sizes[1]);
    expect(sizes[2]).toBeLessThanOrEqual(sizes[3]);
    await expect(sidebar.getByRole('button', { name: 'Settings' })).toBeInViewport();
    await sidebar.close();
  });

  for (const width of [200, 260]) test(`sidebar at ${width}px folds the header actions into one menu and has no tree header`, async ({ context, extensionId }) => {
    const sidebar = await context.newPage();
    await openSidebar(sidebar, extensionId, width);

    await expect(sidebar.getByRole('button', { name: 'Reveal in Elements' })).toBeHidden();
    await expect(sidebar.getByRole('button', { name: 'Open in Sources' })).toBeHidden();
    await sidebar.getByRole('button', { name: 'More actions', exact: true }).click();
    const items = sidebar.getByRole('menu', { name: 'More actions' }).getByRole('menuitem');
    await expect(items).toHaveText(['Log to console', 'Open in Sources', 'Open in editor', 'Scroll into view', 'Copy as JSON']);
    expect(await sidebar.getByText('Components', { exact: true }).count()).toBe(0);
    await sidebar.close();
  });

  for (const width of [320, 400]) {
    test(`sidebar at ${width}px shows Sources and Editor as words without overflow and no Elements button`, async ({ context, extensionId }) => {
      const sidebar = await context.newPage();
      await openSidebar(sidebar, extensionId, width);
      const header = sidebar.locator('inspector-view .component-header');
      await expect(header.locator('.header-actions button')).toHaveText(['Sources', 'Editor']);
      for (const name of ['Open in Sources', 'Open in editor']) await expect(header.getByRole('button', { name })).toBeInViewport({ ratio: 1 });
      await expect(header.getByRole('button', { name: 'More actions' })).toBeInViewport({ ratio: 1 });
      expect(await header.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await sidebar.getByRole('button', { name: 'More actions', exact: true }).click();
      await expect(sidebar.getByRole('menu', { name: 'More actions' }).getByRole('menuitem')).toHaveText(['Log to console', 'Scroll into view', 'Copy as JSON']);
      await sidebar.close();
    });
  }
});

test.describe('Aurelia panel detecting, section errors and shortcuts', () => {
  test('shows the detecting notice only after 300ms', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(1000);
    await openPanel(page, extensionId);

    // Without a DevTools window the detection snapshot is null, so the panel stays in "checking".
    await page.clock.runFor(299);
    await expect(page.getByText('Looking for Aurelia…')).toHaveCount(0);
    await page.clock.runFor(1);
    await expect(page.getByText('Looking for Aurelia…')).toBeVisible();
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Settings' })).toBeVisible();
    await page.close();
  });

  test('a failing section shows an inline error and Retry reloads only that section', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await page.evaluate(() => {
      const host = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel.debugHost;
      const w = window as any;
      w.calls = [] as string[];
      for (const name of ['getLifecycleHooks', 'getComputedProperties', 'getEnhancedDISnapshot', 'getRouteInfo', 'getSlotInfo', 'getTemplateSnapshot', 'getScopeChain']) {
        host[name] = async () => {
          w.calls.push(name);
          if (name === 'getEnhancedDISnapshot' && w.calls.filter((c: string) => c === name).length === 1) {
            return { error: 'TypeError: container is undefined' };
          }
          return name === 'getEnhancedDISnapshot'
            ? { version: 2, dependencies: [{ name: 'HttpClient', type: 'service' }], containerHierarchy: null, availableServices: [] }
            : null;
        };
      }
    });
    await detect(page, true);

    const inspector = page.locator('inspector-view');
    await inspector.getByRole('button', { name: /^Internals/ }).click();
    await expect(inspector.getByRole('alert')).toContainText('Could not read dependencies.');
    await expect(inspector).toContainText('TypeError: container is undefined');
    await expect(inspector.getByText('Ana')).toBeVisible();
    const retry = inspector.getByRole('button', { name: 'Retry Dependencies' });
    await expect(retry).toHaveText('Retry');

    const before = await page.evaluate(() => (window as any).calls.length);
    await retry.click();
    await expect(retry).toHaveCount(0);
    expect(await page.evaluate((n) => (window as any).calls.slice(n), before)).toEqual(['getEnhancedDISnapshot']);
    await expect(inspector.getByRole('alert')).toHaveCount(0);
    await expect(inspector.locator('[data-section="dependencies"]')).toBeFocused();
    await page.close();
  });

  test('Alt+] and Alt+[ cycle the tabs from anywhere in the panel', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openPanel(page, extensionId);
    await detect(page);
    await page.evaluate(() => localStorage.removeItem('au-devtools.panel.tab'));
    await page.getByRole('tab', { name: 'Components' }).click();
    await page.locator('body').click({ position: { x: 5, y: 700 } });

    await page.keyboard.press('Alt+BracketRight');
    await expect(page.getByRole('tab', { name: 'Services' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Alt+BracketLeft');
    await page.keyboard.press('Alt+BracketLeft');
    await page.keyboard.press('Alt+BracketLeft');
    await expect(page.getByRole('tab', { name: 'Store' })).toHaveAttribute('aria-selected', 'true');
    await page.close();
  });
});
