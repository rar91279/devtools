import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';

// The cost while not recording, frames, caps and the DevTools-closed stop are unit tests: tests/hook-profiler.spec.ts.
// Aurelia 1 has no Profiler tab: tests/aurelia1-devtools.spec.ts.

const profilerTab = (panel: Page) => panel.locator('#panel-profiler');

test.describe('Profiler tab', () => {
  test('records two increments, draws the counter, ranks it and shows it in Components', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    const tab = profilerTab(panel);
    await expect(tab).toContainText('Press Record, use the app, then press Stop to see which components take time.');

    const record = tab.locator('button.record-btn');
    await expect(record).toHaveText('Record');
    await expect(tab.getByRole('button', { name: 'Clear' })).toBeDisabled();
    await expect(tab.getByRole('button', { name: 'Flame graph' })).toHaveCount(0);
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await expect(record).toHaveText('Stop');
    await expect(record).toHaveAttribute('title', 'Stop recording (Ctrl+E)');
    await clickInPage(app, 'counter button.increment');
    await app.waitForTimeout(150);
    await clickInPage(app, 'counter button.increment');
    await expect(tab.getByRole('status')).toContainText(/Recording… \d+ s, \d+ frames?/);
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'false');

    const frames = tab.getByRole('listbox', { name: 'Frames' }).getByRole('option');
    expect(await frames.count()).toBeGreaterThanOrEqual(1);
    await expect(tab.getByRole('listbox', { name: 'Frames' }).locator('[aria-selected="true"]')).toHaveAttribute('aria-label', /^Frame \d+: [\d.]+ ms, \d+ components?$/);
    const counterBar = tab.getByRole('list', { name: 'Flame graph' }).getByRole('listitem', { name: /^counter update [\d.]+ ms$/ });
    await expect(counterBar.first()).toBeVisible();

    await tab.getByRole('button', { name: 'Ranked' }).click();
    await expect(tab.getByRole('listbox', { name: 'Ranked components' }).getByRole('option').first()).toHaveAttribute('aria-label', /^counter, [\d.]+ ms \(\d+ updates?\), awaited [\d.]+ ms$/);

    await tab.getByRole('button', { name: 'Flame graph' }).click();
    await counterBar.first().click();
    await expect(tab.locator('.profiler-detail-text')).toContainText(/^counter · update · \d+ binding updates? · [\d.]+ ms$/);
    await tab.getByRole('button', { name: 'Select in Components' }).click();
    await expect(panel.locator('#tab-components')).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('#panel-components [role="treeitem"][aria-selected="true"]')).toHaveAttribute('aria-label', /^counter/);
    await app.close();
    await panel.close();
  });

  test('shows the time a hook awaited apart from its work', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler', url: '/?slow' });
    const tab = profilerTab(panel);
    const record = tab.locator('button.record-btn');
    await clickInPage(app, '.toggle-panel-btn');
    await record.click();
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await clickInPage(app, '.toggle-panel-btn');
    await app.waitForTimeout(200);
    await record.click();

    const bar = tab.getByRole('list', { name: 'Flame graph' }).getByRole('listitem', { name: /^toggled-panel activate [\d.]+ ms$/ });
    await expect(bar.locator('.flame-awaited')).toHaveCount(1);
    await expect(bar.locator('title')).toHaveText(/, awaited (\d{2,}|[6-9])\.\d ms/);
    await bar.click();
    await expect(tab.locator('.profiler-detail-text')).toHaveText(/^toggled-panel · activate · wall time [\d.]+ ms · awaited [\d.]+ ms · self [\d.]+ ms · parent app$/);

    await tab.getByRole('button', { name: 'Ranked' }).click();
    await expect(tab.locator('.ranked-head')).toHaveText(/Component\s*Time\s*Awaited/);
    const row = tab.getByRole('listbox', { name: 'Ranked components' }).getByRole('option', { name: /^toggled-panel,/ });
    await expect(row).toHaveAttribute('aria-label', /, awaited (\d{2,}|[6-9])\.\d ms$/);
    await expect(row.locator('.ranked-awaited')).toHaveText(/^[\d.]+ ms$/);
    await app.close();
    await panel.close();
  });

  test('Ctrl+E records only while the Profiler tab is shown', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'profiler' });
    const record = profilerTab(panel).locator('button.record-btn');
    await panel.keyboard.press('Control+e');
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await panel.keyboard.press('Control+e');
    await expect(record).toHaveAttribute('aria-pressed', 'false');
    await expect(profilerTab(panel)).toContainText('No component activity was recorded.');

    await panel.evaluate(() => ((window as any).__vm.activeTab = 'timeline'));
    await panel.keyboard.press('Control+e');
    await expect(panel.locator('#panel-timeline').getByRole('button', { name: 'Stop recording' })).toBeVisible();
    expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().recording)).toBe(false);
    await app.close();
    await panel.close();
  });
});
