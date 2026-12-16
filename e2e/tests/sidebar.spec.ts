import { test, expect } from '../helpers/extension-fixture';
import { extensionFileStatus } from '../helpers/extension-utils';

test.describe('Sidebar Panel', () => {
  test('sidebar HTML loads correctly', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    const root = await page.locator('sidebar-app');
    await expect(root).toBeVisible();

    await page.close();
  });

  test('sidebar CSS is loaded', async ({ context, extensionId }) => {
    expect(await extensionFileStatus(context, extensionId, 'build/sidebar.css')).toBe(200);
  });

  test('sidebar JS is loaded', async ({ context, extensionId }) => {
    expect(await extensionFileStatus(context, extensionId, 'build/sidebar.js')).toBe(200);
  });

  test('sidebar shows detection state initially', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });
    await page.waitForTimeout(1000);

    const checkingState = await page.locator('text=Looking for Aurelia').count();
    const notFoundState = await page.locator('.notice-title', { hasText: /No Aurelia app/ }).count();
    const detectedContent = await page.locator('.sidebar-content').count();

    expect(checkingState + notFoundState + detectedContent).toBeGreaterThan(0);

    await page.close();
  });

  test('sidebar has toolbar when Aurelia detected', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    await page.evaluate(() => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
      }
    });

    await page.waitForTimeout(500);

    const toolbar = page.locator('.toolbar');
    await expect(toolbar).toBeVisible();

    await page.close();
  });

  test('sidebar has search input', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    await page.evaluate(() => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
      }
    });

    await page.waitForTimeout(500);

    const searchInput = page.locator('.search-input');
    await expect(searchInput).toBeVisible();

    await page.close();
  });

  test('sidebar search is a combobox with an active descendant', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);
    await page.waitForSelector('sidebar-app', { timeout: 10000 });
    await page.evaluate(() => {
      const app = (document.querySelector('sidebar-app') as any).$au['au:resource:custom-element'].viewModel;
      app.debugHost.searchComponents = async () => [
        { key: 'aui-1', name: 'user-card', type: 'custom-element' },
        { key: 'aui-2', name: 'user-card', type: 'custom-element' },
      ];
      app.status.state = 'detected';
    });

    const input = page.getByRole('combobox', { name: 'Find component' });
    await input.fill('user');
    await expect(page.getByRole('option')).toHaveCount(2);
    await input.press('ArrowDown');

    await expect(input).toBeFocused();
    const active = await input.getAttribute('aria-activedescendant');
    expect(active).toBe('search-opt-aui-2');
    await expect(page.locator(`#${active}`)).toHaveAttribute('role', 'option');
    await page.close();
  });

  test('search options with containerless and shadow badges fit a 200px pane', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.setViewportSize({ width: 200, height: 600 });
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);
    await page.waitForSelector('sidebar-app', { timeout: 10000 });
    await page.evaluate(() => {
      const app = (document.querySelector('sidebar-app') as any).$au['au:resource:custom-element'].viewModel;
      app.debugHost.searchComponents = async () => [
        { key: 'aui-1', name: 'plain-note-with-a-long-name', type: 'custom-element', containerless: true },
        { key: 'aui-2', name: 'shadow-child-with-a-long-name', type: 'custom-element', inShadowRoot: true },
      ];
      app.status.state = 'detected';
    });

    await page.getByRole('combobox', { name: 'Find component' }).fill('n');
    await expect(page.getByRole('option')).toHaveCount(2);
    await expect(page.getByRole('option').first().locator('.node-kind')).toHaveText('no host element');
    await expect(page.getByRole('option').nth(1).locator('.node-kind')).toHaveText('shadow DOM');
    const overflow = await page.evaluate(() => [document.documentElement, document.querySelector('.search-dropdown')!]
      .map((el) => el.scrollWidth - el.clientWidth));
    expect(overflow).toEqual([0, 0]);
    await page.close();
  });

  test('sidebar shows empty state when no element selected', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    await page.evaluate(() => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
        app.selectedElement = null;
      }
    });

    await page.waitForTimeout(500);

    const emptyState = page.locator('.empty');
    await expect(emptyState).toBeVisible();

    await page.close();
  });

  test('sidebar displays component info when element is selected', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    const mockComponent = {
      name: 'my-component',
      key: 'au:resource:custom-element:my-component',
      bindables: [
        { name: 'value', value: 42, type: 'number' },
        { name: 'label', value: 'Test', type: 'string' },
      ],
      properties: [
        { name: 'count', value: 10, type: 'number' },
      ],
    };

    await page.evaluate((component) => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
        app.selectedElement = component;
        app.selectedNodeType = 'custom-element';
      }
    }, mockComponent);

    await page.waitForTimeout(500);

    const componentName = page.locator('.component-name');
    await expect(componentName).toHaveText('my-component');

    await page.close();
  });

  test('sidebar sections can be expanded and collapsed', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    const mockComponent = {
      name: 'test-component',
      key: 'au:resource:custom-element:test-component',
      bindables: [{ name: 'value', value: 1, type: 'number' }],
      properties: [{ name: 'prop', value: 'test', type: 'string' }],
    };

    await page.evaluate((component) => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
        app.selectedElement = component;
        app.selectedNodeType = 'custom-element';
      }
    }, mockComponent);

    await page.waitForTimeout(500);

    const bindablesSection = page.locator('.section-header:has-text("Bindables")');
    await expect(bindablesSection).toBeVisible();

    await bindablesSection.click();
    await page.waitForTimeout(200);

    await bindablesSection.click();
    await page.waitForTimeout(200);

    await page.close();
  });

  test('sidebar displays property values correctly', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    const mockComponent = {
      name: 'prop-test',
      key: 'au:resource:custom-element:prop-test',
      bindables: [
        { name: 'stringVal', value: 'hello', type: 'string' },
        { name: 'numberVal', value: 42, type: 'number' },
        { name: 'boolVal', value: true, type: 'boolean' },
      ],
      properties: [],
    };

    await page.evaluate((component) => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
        app.selectedElement = component;
        app.selectedNodeType = 'custom-element';
      }
    }, mockComponent);

    await page.waitForTimeout(500);

    const stringProperty = page.locator('.property-name:has-text("stringVal")');
    await expect(stringProperty).toBeVisible();

    const numberProperty = page.locator('.property-name:has-text("numberVal")');
    await expect(numberProperty).toBeVisible();

    const boolProperty = page.locator('.property-name:has-text("boolVal")');
    await expect(boolProperty).toBeVisible();

    await page.close();
  });

  test('sidebar shows binding context indicator for non-component elements', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    const mockComponent = {
      name: 'parent-component',
      key: 'au:resource:custom-element:parent-component',
      bindables: [],
      properties: [],
    };

    await page.evaluate((component) => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
        app.selectedElement = component;
        app.selectedNodeType = 'custom-element';
        app.selectedElementTagName = 'div';
        app.isShowingBindingContext = true;
      }
    }, mockComponent);

    await page.waitForTimeout(500);

    const bindingContextLabel = page.locator('.context-note');
    await expect(bindingContextLabel).toBeVisible();

    const selectedElement = page.locator('.context-tag');
    await expect(selectedElement).toContainText('div');

    await page.close();
  });

  test('sidebar shows extension invalidated state', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    await page.evaluate(() => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.invalidated = true;
      }
    });

    await page.waitForTimeout(500);

    const invalidatedMessage = page.locator('.notice-error');
    await expect(invalidatedMessage).toBeVisible();

    const reloadText = page.locator('text=reopen DevTools');
    await expect(reloadText).toBeVisible();

    await page.close();
  });

  test('sidebar element picker button exists', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    await page.evaluate(() => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
      }
    });

    await page.waitForTimeout(500);

    const pickerButton = page.locator('.tool-btn').first();
    await expect(pickerButton).toBeVisible();

    await page.close();
  });

  test('sidebar follow selection button exists', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    await page.evaluate(() => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
      }
    });

    await page.waitForTimeout(500);

    const toolButtons = await page.locator('.tool-btn').count();
    expect(toolButtons).toBeGreaterThanOrEqual(2);

    await page.close();
  });
});

test.describe('Sidebar Expression Evaluator', () => {
  test('expression evaluator section exists', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    const mockComponent = {
      name: 'eval-test',
      key: 'au:resource:custom-element:eval-test',
      bindables: [],
      properties: [],
    };

    await page.evaluate((component) => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
        app.selectedElement = component;
        app.selectedNodeType = 'custom-element';
      }
    }, mockComponent);

    await page.waitForTimeout(500);

    const evaluateSection = page.locator('.section-header:has-text("Evaluate")');
    await expect(evaluateSection).toBeVisible();

    await page.close();
  });

  test('expression input and run button exist', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);

    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    const mockComponent = {
      name: 'eval-test',
      key: 'au:resource:custom-element:eval-test',
      bindables: [],
      properties: [],
    };

    await page.evaluate((component) => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      if (app) {
        app.status.state = 'detected';
        app.aureliaDetected = true;
        app.selectedElement = component;
        app.selectedNodeType = 'custom-element';
      }
    }, mockComponent);

    await page.waitForTimeout(500);
    await page.locator('.section-header:has-text("Evaluate")').click();

    const expressionInput = page.locator('.expression-input');
    await expect(expressionInput).toBeVisible();

    const runButton = page.locator('.run-btn');
    await expect(runButton).toBeVisible();

    await page.close();
  });

  test('variant B notice fits a 200px sidebar next to the one persistent status region', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.setViewportSize({ width: 200, height: 600 });
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);
    await page.waitForSelector('sidebar-app', { timeout: 10000 });

    const setState = (state: string) => page.evaluate((next) => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$controller?.viewModel || appElement?.$au?.['au:resource:custom-element']?.viewModel;
      app.status.hasPreHook = false;
      app.status.state = next;
    }, state);

    await setState('checking');
    expect(await page.locator('[aria-live]').count()).toBe(1);
    const liveRegion = await page.$('[role="status"][aria-live="polite"]');
    expect(liveRegion).not.toBeNull();

    await setState('not-found');
    const reload = page.getByRole('button', { name: 'Reload page' });
    await expect(reload).toBeVisible();

    expect(await page.locator('[aria-live]').count()).toBe(1);
    expect(await liveRegion!.evaluate((el) => el.isConnected)).toBe(true);
    expect(await page.locator('.notice[aria-live]').count()).toBe(0);
    expect(await page.locator('[role="alert"]').count()).toBe(0);
    expect(await reload.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

    await setState('detected');
    expect(await page.locator('[aria-live]').count()).toBe(1);
    expect(await liveRegion!.evaluate((el) => el.isConnected)).toBe(true);

    await page.close();
  });
});

test.describe('Sidebar theme contrast', () => {
  for (const theme of ['light', 'dark']) {
    test(`selected-row secondary text and pressed toolbar buttons use --text (${theme})`, async ({ context, extensionId }) => {
      const page = await context.newPage();
      await page.goto(`chrome-extension://${extensionId}/sidebar.html`);
      await page.waitForSelector('sidebar-app', { timeout: 10000 });

      const colors = await page.evaluate((cls) => {
        document.documentElement.className = cls;
        const probe = document.createElement('div');
        probe.innerHTML = `
          <div class="tree-node selected"><span class="node-kind">attr</span></div>
          <div class="search-result active"><span class="result-kind">el</span></div>
          <div class="toolbar"><button type="button" class="tool-btn active" aria-pressed="true">x</button></div>
          <span class="text-probe" style="color: var(--text)"></span>`;
        document.body.appendChild(probe);
        const color = (selector: string) => getComputedStyle(probe.querySelector(selector)!).color;
        return {
          text: color('.text-probe'),
          kind: color('.node-kind'),
          result: color('.result-kind'),
          pressed: color('[aria-pressed="true"]'),
        };
      }, theme);

      expect(colors.kind).toBe(colors.text);
      expect(colors.result).toBe(colors.text);
      expect(colors.pressed).toBe(colors.text);

      await page.close();
    });
  }
});

test.describe('Sidebar quick inspector', () => {
  const longComponent = {
    name: 'a-very-long-custom-element-name-that-keeps-going-and-going',
    key: 'au:resource:custom-element:a-very-long-custom-element-name-that-keeps-going-and-going',
    instanceId: 'aui-7',
    bindables: [
      { name: 'anExtremelyLongBindablePropertyNameForTesting', value: 'a value that is much longer than two hundred pixels of sidebar width', type: 'string' },
    ],
    properties: [
      { name: 'count', value: 10, type: 'number' },
      { name: 'selectedItem', value: 'first', type: 'string' },
    ],
  };

  function nameFit(page: any, name: string) {
    return page.evaluate((wanted: string) => {
      const nameEl = [...document.querySelectorAll('.property-name')].find((el) => el.textContent?.trim() === wanted) as HTMLElement;
      const row = nameEl.closest('.property-row') as HTMLElement;
      const right = row.getBoundingClientRect().right + 0.5;
      const parts = [row.querySelector('.property-value'), ...row.querySelectorAll('button')].filter(Boolean) as HTMLElement[];
      return {
        cut: nameEl.scrollWidth > nameEl.clientWidth,
        nameWidth: nameEl.clientWidth,
        inside: parts.every((el) => el.getBoundingClientRect().right <= right),
        buttons: row.querySelectorAll('button').length,
      };
    }, name);
  }

  async function openDetected(page: any, extensionId: string, width = 400) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto(`chrome-extension://${extensionId}/sidebar.html`);
    await page.waitForSelector('sidebar-app', { timeout: 10000 });
    await page.evaluate((component: unknown) => {
      const appElement = document.querySelector('sidebar-app') as any;
      const app = appElement?.$au?.['au:resource:custom-element']?.viewModel;
      app.status.state = 'detected';
      app.componentTree = [{ key: 'app', name: 'my-app', tagName: 'my-app', type: 'custom-element', hasChildren: false, childCount: 0 }];
      app.selectedElement = component;
      app.selectedNodeType = 'custom-element';
    }, longComponent);
    await page.waitForTimeout(300);
  }

  test('shows the inspector without a tree or timeline', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openDetected(page, extensionId);

    expect(await page.getByRole('tree').count()).toBe(0);
    expect(await page.getByText('Timeline', { exact: true }).count()).toBe(0);
    expect(await page.getByRole('button', { name: 'Start recording' }).count()).toBe(0);
    expect(await page.getByRole('listbox', { name: /^Actions for store/ }).count()).toBe(0);
    expect(await page.locator('store-tab').count()).toBe(0);
    expect(await page.locator('inspector-view').count()).toBeGreaterThanOrEqual(1);
    expect(await page.getByRole('link', { name: 'Open in Aurelia panel' }).count()).toBe(0);
    expect(await page.locator('.open-panel-bar').count()).toBe(0);

    await page.close();
  });

  test('fits 200px without horizontal scroll', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openDetected(page, extensionId, 200);

    const overflowing = await page.evaluate(() => {
      const scrollers = [document.scrollingElement!, ...document.querySelectorAll('*')].filter((el) => {
        if (el === document.scrollingElement) return true;
        const { overflowX, overflow } = getComputedStyle(el);
        return ['auto', 'scroll'].includes(overflowX) || ['auto', 'scroll'].includes(overflow);
      });
      return scrollers.filter((el) => el.scrollWidth > el.clientWidth).map((el) => el.className || el.tagName);
    });
    expect(overflowing).toEqual([]);

    await expect(page.getByRole('button', { name: 'More actions', exact: true })).toBeVisible();

    const long = await nameFit(page, 'anExtremelyLongBindablePropertyNameForTesting');
    expect(long.cut).toBe(true);
    expect(long.nameWidth).toBeGreaterThan(0);
    expect(long.inside).toBe(true);
    expect(long.buttons).toBeGreaterThan(0);

    await page.close();
  });

  test('shows a 12-character property name in full at 400px', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await openDetected(page, extensionId, 400);

    const short = await nameFit(page, 'selectedItem');
    expect(short.cut).toBe(false);
    expect(short.inside).toBe(true);

    await page.close();
  });
});
