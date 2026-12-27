import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

// The sidebar's real SidebarDebugHost eval strings run on a fixture page; pushed picked and picker-cancelled events are routed
// the way SidebarDebugHost.onHookBatch does
async function openBridgedSidebar(context: BrowserContext, extensionId: string) {
  const app = await context.newPage();
  await app.goto('/');
  await waitForAureliaDetection(app);
  await injectHook(app);
  await app.evaluate(() => {
    const w = window as any;
    w.__inspected = [];
    w.inspect = (n: unknown) => w.__inspected.push(n);
  });

  const sidebar = await context.newPage();
  await sidebar.exposeFunction('__evalOnApp', (code: string) => app.evaluate((c) => (0, eval)(c), code).catch(() => undefined));
  await app.exposeFunction('__forwardBatch', (batch: { events: Array<{ kind: string; payload: any }> }) =>
    sidebar.evaluate((b) => {
      for (const event of b.events) {
        if (event.kind === 'picked') (window as any).__vm?.onComponentPicked(event.payload.componentId);
        if (event.kind === 'picker-cancelled') (window as any).__vm?.onPickerCancelled();
      }
    }, batch));
  await app.evaluate(() => {
    window.addEventListener('message', (e) => {
      if (e.data?.source === 'aurelia-devtools-hook') void (window as any).__forwardBatch(e.data);
    });
    (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true);
  });

  await sidebar.goto(`chrome-extension://${extensionId}/sidebar.html`);
  await sidebar.waitForSelector('sidebar-app', { timeout: 10000 });
  await sidebar.evaluate(() => {
    const w = window as any;
    w.__vm = (document.querySelector('sidebar-app') as any).$au['au:resource:custom-element'].viewModel;
    w.chrome.devtools = {
      inspectedWindow: { eval: (code: string, cb?: (r: unknown) => void) => void w.__evalOnApp(code).then((r: unknown) => cb?.(r)) },
    };
    w.__vm.status.state = 'detected';
  });
  return { app, sidebar };
}

const overlay = (app: Page) => app.locator('au-devtools-overlay');

test.describe('Sidebar highlight and picker on the real fixture hook', () => {
  test('search options highlight on hover and on the active descendant, and closing the list clears', async ({ context, extensionId }) => {
    const { app, sidebar } = await openBridgedSidebar(context, extensionId);
    const input = sidebar.getByRole('combobox', { name: 'Find component' });
    await input.fill('counter');
    const options = sidebar.getByRole('option');
    await expect(options.first()).toContainText('counter');

    await options.first().hover();
    await expect(overlay(app)).toHaveAttribute('data-component', 'counter');
    expect((await overlay(app).boundingBox())!.width).toBeGreaterThan(0);

    await sidebar.mouse.move(5, 400);
    await expect(overlay(app)).toHaveCSS('display', 'none');

    await input.fill('user');
    await expect(options.first()).toContainText('user-card');
    await input.press('ArrowDown');
    await input.press('ArrowUp');
    await expect(input).toHaveAttribute('aria-activedescendant', /search-opt-/);
    await expect(overlay(app)).toHaveAttribute('data-component', 'user-card');

    await input.press('Escape');
    await expect(options).toHaveCount(0);
    await expect(overlay(app)).toHaveCSS('display', 'none');
  });

  test('a search with no match says so outside the listbox', async ({ context, extensionId }) => {
    const { sidebar } = await openBridgedSidebar(context, extensionId);
    const input = sidebar.getByRole('combobox', { name: 'Find component' });
    await input.fill('zzz-no-such');
    await expect(sidebar.locator('component-search [role="status"]')).toContainText('No components match "zzz-no-such".');
    await expect(sidebar.getByRole('option')).toHaveCount(0);
    await sidebar.getByRole('button', { name: 'Clear search' }).click();
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    await expect(sidebar.locator('component-search [role="status"]')).toHaveText('');
  });

  test('starting the picker in the pane dismisses the panel first-run hint', async ({ context, extensionId }) => {
    const { sidebar } = await openBridgedSidebar(context, extensionId);
    await sidebar.evaluate(() => localStorage.removeItem('au-devtools.panel.first-run-hint'));
    await sidebar.locator('button[aria-keyshortcuts="Alt+P"]').click();
    await expect.poll(() => sidebar.evaluate(() => localStorage.getItem('au-devtools.panel.first-run-hint'))).toBe('false');
  });

  test('Escape on the page cancels the picker and clears the strip', async ({ context, extensionId }) => {
    const { app, sidebar } = await openBridgedSidebar(context, extensionId);
    const pick = sidebar.locator('button[aria-keyshortcuts="Alt+P"]');
    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await expect(sidebar.locator('.picker-strip')).toBeVisible();

    await app.bringToFront();
    await app.keyboard.press('Escape');
    await expect(pick).toHaveAttribute('aria-pressed', 'false');
    await expect(sidebar.locator('.picker-strip')).toHaveCount(0);

    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
  });

  test('picking on the page selects the component; hiding the pane stops the picker', async ({ context, extensionId }) => {
    const { app, sidebar } = await openBridgedSidebar(context, extensionId);
    const pick = sidebar.locator('button[aria-keyshortcuts="Alt+P"]');

    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await expect(sidebar.locator('.picker-strip[role=status]')).toBeVisible();
    const button = app.locator('counter').first().locator('button.increment');
    const box = (await button.boundingBox())!;
    await app.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(overlay(app)).toHaveAttribute('data-component', 'counter');
    await app.mouse.click(box.x + box.width / 2, box.y + box.height / 2);

    await expect(sidebar.locator('inspector-view .component-name')).toHaveText('counter');
    await expect(pick).toHaveAttribute('aria-pressed', 'false');
    expect(await overlay(app).boundingBox()).toBeNull();

    await pick.click();
    await expect(pick).toHaveAttribute('aria-pressed', 'true');
    await app.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await expect(overlay(app)).toHaveAttribute('data-component', 'counter');
    await sidebar.evaluate(() => window.dispatchEvent(new CustomEvent('au-devtools:visibility', { detail: { visible: false } })));
    await expect(pick).toHaveAttribute('aria-pressed', 'false');
    await expect(overlay(app)).toHaveCSS('display', 'none');

    const value = app.locator('counter').first().locator('.counter-value');
    const start = Number(await value.textContent());
    await button.click();
    await expect(value).toHaveText(String(start + 1));
  });
});
