import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

// Same bridge as panel-components-live: the panel's hook calls run on a real fixture page,
// and pushed batches come back, with picked events routed the way SidebarDebugHost.onHookBatch does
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
      for (const event of b.events) if (event.kind === 'picked') vm?.onComponentPicked(event.payload.componentId);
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
    vm.detectionState = 'detected';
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
    await panel.locator('button[aria-keyshortcuts="Alt+H"]').click();
    await expect(panel.locator('button[aria-keyshortcuts="Alt+H"]')).toHaveAttribute('aria-pressed', 'false');
    await panel.locator(`#tree-${counter}`).hover();
    await panel.waitForTimeout(100);
    expect(await highlights(panel)).toEqual([]);
  });

  test('picking counter on the page selects and focuses its tree row', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const counter = (await idsByName(app)).counter[0];
    const pick = panel.locator('button[aria-keyshortcuts="Alt+P"]');
    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await expect(panel.locator('.picker-strip[role=status]')).toContainText('Click a component on the page. Esc to cancel.');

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
