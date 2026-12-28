import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

// Same bridge as panel-components-live: the panel's hook calls run on a real fixture page,
// and pushed batches come back, with picked and picker-cancelled events routed the way SidebarDebugHost.onHookBatch does
async function openBridgedPanel(context: BrowserContext, extensionId: string) {
  const app = await context.newPage();
  await app.goto('/');
  await waitForAureliaDetection(app);
  await injectHook(app);

  const panel = await context.newPage();
  await panel.setViewportSize({ width: 1280, height: 720 });
  await panel.exposeFunction('__hookCall', (method: string, args: unknown[]) =>
    app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args }));
  await app.exposeFunction('__forwardBatch', (batch: { events: Array<{ kind: string; payload: any }>; dropped: number }) =>
    panel.evaluate((b) => {
      const vm = (window as any).__vm;
      vm?.onHookEvents(b.events, b.dropped);
      for (const event of b.events) {
        if (event.kind === 'picked') vm?.onComponentPicked(event.payload.componentId);
        if (event.kind === 'picker-cancelled') vm?.onPickerCancelled();
      }
    }, batch));
  await app.evaluate(() => {
    window.addEventListener('message', (e) => {
      if (e.data?.source === 'aurelia-devtools-hook') void (window as any).__forwardBatch(e.data);
    });
    (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true);
  });

  await panel.goto(`chrome-extension://${extensionId}/panel.html`);
  await panel.waitForSelector('panel-app', { timeout: 10000 });
  await panel.evaluate(() => {
    const w = window as any;
    const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
    const call = (method: string) => (...args: unknown[]) => w.__hookCall(method, args);
    w.__vm = vm;
    w.__highlights = [];
    Object.assign(vm.debugHost, {
      getComponentTreeV2: call('getComponentTreeV2'),
      watchComponent: (id: string) => call('watchComponent')(id).then((r: unknown) => r === true),
      unwatchComponent: call('unwatchComponent'),
      setPropertyById: call('setPropertyById'),
      revealInElements: async () => true,
      highlight: (componentId: string | null) => {
        w.__highlights.push(componentId);
        return call('highlight')({ componentId });
      },
      startPicker: () => call('startPicker')().then((r: unknown) => r === true),
      stopPicker: call('stopPicker'),
      selectComponentByKey: (key: string) =>
        call('getComponentByKey')(key).then((info: unknown) => vm.onElementPicked(info ? { customElementInfo: info, customAttributesInfo: [] } : null)),
    });
    vm.status.state = 'detected';
  });
  await panel.waitForSelector('[role=tree][aria-label=Components] [role=treeitem]');
  return { app, panel };
}

const idsByName = (app: Page) =>
  app.evaluate(() => {
    const ids: Record<string, string[]> = {};
    const visit = (nodes: any[]) => nodes.forEach((n) => ((ids[n.name] ??= []).push(n.componentId), visit(n.children)));
    visit((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2().apps);
    return ids;
  });

const highlights = (panel: Page) => panel.evaluate(() => (window as any).__highlights as Array<string | null>);

test.describe('Panel hover highlight and picker on the real fixture hook', () => {
  test('hovering and focusing tree rows outline the component; leaving clears it', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const ids = await idsByName(app);
    const counter = ids.counter[0];

    await panel.locator(`#tree-${counter}`).hover();
    await expect.poll(() => highlights(panel)).toContain(counter);
    await expect(app.locator('au-devtools-overlay')).toHaveAttribute('data-component', 'counter');

    await panel.mouse.move(1270, 700);
    await expect.poll(async () => (await highlights(panel)).at(-1)).toBeNull();

    await panel.locator(`#tree-${counter}`).focus();
    await panel.keyboard.press('ArrowDown');
    const next = await panel.evaluate(() => document.activeElement!.id.replace(/^tree-/, ''));
    expect(next).not.toBe(counter);
    await expect.poll(async () => (await highlights(panel)).at(-1)).toBe(next);
  });

  test('with the hover setting off nothing is requested', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const counter = (await idsByName(app)).counter[0];
    await panel.locator('body').click({ position: { x: 1270, y: 700 } });
    await panel.keyboard.press('Alt+KeyH');
    await expect(panel.getByRole('status')).toHaveText('Highlight on hover off');
    await panel.locator(`#tree-${counter}`).hover();
    // a check that hovering requests nothing: give a late request time to show
    await panel.waitForTimeout(100);
    expect(await highlights(panel)).toEqual([]);
  });

  test('picking counter on the page selects and focuses its tree row', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const counter = (await idsByName(app)).counter[0];
    const pick = panel.locator('button[aria-keyshortcuts="Alt+P"]');
    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.locator('.picker-strip[role=status]')).toContainText('Click a component on the page. Shift+click opens it in the editor. Esc to cancel.');

    const button = app.locator('counter').first().locator('button.increment');
    const box = (await button.boundingBox())!;
    await app.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await app.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

    const row = panel.locator(`#tree-${counter}`);
    await expect(row).toHaveAttribute('aria-selected', 'true');
    await expect.poll(() => panel.evaluate(() => document.activeElement?.id)).toBe(`tree-${counter}`);
    await expect(pick).toHaveAttribute('aria-pressed', 'false');
    await expect(panel.locator('inspector-view .component-name')).toHaveText('counter');
  });
});

const lastHighlight = async (panel: Page) => (await highlights(panel)).at(-1);

test.describe('Panel highlight clearing and picker cancel on the real fixture hook', () => {
  test('blur to a non-source clears, and hiding the panel clears the overlay and stops the picker', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const counter = (await idsByName(app)).counter[0];
    const overlay = app.locator('au-devtools-overlay');

    await panel.locator(`#tree-${counter}`).focus();
    await expect(overlay).toHaveAttribute('data-component', 'counter');
    await panel.locator('.tree-search input').focus();
    await expect.poll(() => lastHighlight(panel)).toBeNull();
    await expect(overlay).toHaveCSS('display', 'none');

    await panel.locator(`#tree-${counter}`).hover();
    await expect(overlay).toHaveAttribute('data-component', 'counter');
    const pick = panel.locator('button[aria-keyshortcuts="Alt+P"]');
    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await panel.evaluate(() => window.dispatchEvent(new CustomEvent('au-devtools:visibility', { detail: { visible: false } })));
    await expect.poll(() => lastHighlight(panel)).toBeNull();
    await expect(overlay).toHaveCSS('display', 'none');
    await expect(pick).toHaveAttribute('aria-pressed', 'false');

    const value = app.locator('counter').first().locator('.counter-value');
    const start = Number(await value.textContent());
    await app.locator('counter').first().locator('button.increment').click();
    await expect(value).toHaveText(String(start + 1));
  });

  test('Escape on the page cancels the picker and the next click on pick starts it again', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const pick = panel.locator('button[aria-keyshortcuts="Alt+P"]');
    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.locator('.picker-strip')).toHaveCount(1);

    await app.bringToFront();
    await app.keyboard.press('Escape');
    await expect(pick).toHaveAttribute('aria-pressed', 'false');
    await expect(panel.locator('.picker-strip')).toHaveCount(0);

    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
  });

  test('Escape in the panel cancels the picker without changing the selection', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const note = (await idsByName(app))['plain-note'][0];
    await panel.locator(`#tree-${note}`).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('plain-note');

    const pick = panel.locator('button[aria-keyshortcuts="Alt+P"]');
    const live = panel.locator('[aria-live=polite]');
    await panel.keyboard.press('Alt+KeyP');
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await expect(live).toHaveText('Picker on. Click a component, Esc to cancel');
    // the page can still shift after the box is read, so measure and hover again until the overlay names counter
    await expect(async () => {
      const box = (await app.locator('counter').first().boundingBox())!;
      await app.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await expect(app.locator('au-devtools-overlay')).toHaveAttribute('data-component', 'counter', { timeout: 1000 });
    }).toPass({ timeout: 10000 });

    const search = panel.locator('.tree-search input');
    await search.fill('note');
    await search.focus();
    await panel.mouse.move(1270, 700);
    await panel.keyboard.press('Escape');
    await expect(pick).toHaveAttribute('aria-pressed', 'false');
    await expect(panel.locator('.picker-strip')).toHaveCount(0);
    await expect(live).toHaveText('Picker cancelled');
    await expect(search).toHaveValue('note');
    expect(await app.locator('au-devtools-overlay').boundingBox()).toBeNull();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('plain-note');

    const value = app.locator('counter').first().locator('.counter-value');
    const start = Number(await value.textContent());
    await app.locator('counter').first().locator('button.increment').click();
    await expect(value).toHaveText(String(start + 1));
  });

  test('in-tree search matches and breadcrumb crumbs highlight their component', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const ids = await idsByName(app);

    await panel.locator('.tree-search input').fill('plain');
    const match = panel.locator(`#tree-${ids['plain-note'][0]}`);
    await expect(match.locator('mark')).toHaveText('plain');
    await match.hover();
    await expect.poll(() => lastHighlight(panel)).toBe(ids['plain-note'][0]);
    await expect(app.locator('au-devtools-overlay')).toHaveAttribute('data-component', 'plain-note');

    await panel.locator('.tree-search input').fill('');
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('counter');
    const parent = panel.locator('nav.breadcrumb button.crumb').last();
    const parentName = (await parent.textContent())!.trim();
    await parent.hover();
    await expect.poll(() => lastHighlight(panel)).toBe(ids[parentName][0]);
    await expect(app.locator('au-devtools-overlay')).toHaveAttribute('data-component', parentName);
  });
});

test.describe('Inspector source navigation evals on the real fixture hook', () => {
  // The real SidebarDebugHost evals run on the fixture page, with DevTools' inspect() recorded
  async function bridgeInspect(app: Page, panel: Page) {
    await app.evaluate(() => {
      const w = window as any;
      w.__inspected = [];
      w.inspect = (n: unknown) => w.__inspected.push(n);
    });
    await panel.exposeFunction('__evalOnApp', (code: string) => app.evaluate((c) => (0, eval)(c), code));
    await panel.evaluate(() => {
      const w = window as any;
      delete w.__vm.debugHost.revealInElements;
      w.chrome.devtools = {
        inspectedWindow: {
          eval: (code: string, cb: (r: unknown) => void) => {
            if (code.includes('inspect(')) void w.__evalOnApp(code).then(cb);
          },
        },
      };
    });
  }

  const inspected = (app: Page) =>
    app.evaluate(() => {
      const counter = document.querySelector('counter') as any;
      const type = counter.$au['au:resource:custom-element'].viewModel.constructor;
      return (window as any).__inspected.map((n: unknown) => (n === counter ? 'counter-host' : n === type ? 'counter-type' : String(n)));
    });

  test('double click, Reveal in Elements and Open in Sources inspect the host and the class', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    await bridgeInspect(app, panel);
    const counter = (await idsByName(app)).counter[0];

    await panel.locator(`#tree-${counter}`).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText("counter");
    expect(await inspected(app)).toEqual([]);
    await panel.locator(`#tree-${counter}`).dblclick();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('counter');
    await expect.poll(() => inspected(app)).toEqual(['counter-host']);

    const reveal = panel.locator('inspector-view button[aria-keyshortcuts="Alt+E"]');
    await expect(reveal).toHaveAttribute('title', 'Reveal the host element in the Elements panel (Alt+E)');
    await reveal.click();
    await expect.poll(() => inspected(app)).toEqual(['counter-host', 'counter-host']);

    const open = panel.locator('inspector-view button[aria-keyshortcuts="Alt+O"]');
    await expect(open).toHaveAttribute('title', 'Open the component class in Sources (Alt+O)');
    await panel.keyboard.press('Alt+KeyO');
    await expect.poll(() => inspected(app)).toEqual(['counter-host', 'counter-host', 'counter-type']);
    await expect(panel.locator('inspector-view .notice-error')).toHaveCount(0);
  });

  test('Reveal for the containerless component inspects its first rendered element', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    await bridgeInspect(app, panel);
    await panel.locator(`#tree-${(await idsByName(app))['plain-note'][0]}`).dblclick();
    await expect.poll(() => app.evaluate(() => (window as any).__inspected.map((n: Element) => n.className))).toEqual(['plain-note']);
  });
});
