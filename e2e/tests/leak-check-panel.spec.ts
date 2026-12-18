import { test, expect } from '../helpers/extension-fixture';
import { misplaced, sectionIndents } from '../helpers/indent';
import { openBridgedPanel } from '../helpers/panel-bridge';

test.describe('Leak check result', () => {
  test('Kept for reuse lists its components under its header', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'memory' });
    await panel.locator('#panel-memory').getByRole('button', { name: 'Check for leaks' }).click();
    await expect(panel.locator('#panel-memory .memory-toolbar')).toHaveCount(0);
    await panel.locator('leak-check').evaluate((host: any) => {
      const vm = host.$au['au:resource:custom-element'].viewModel;
      vm.report = { gc: 'full', leaked: [], kept: [{ name: 'toggled-panel', count: 1 }], before: null, after: null };
      vm.step = 'done';
    });
    await panel.getByRole('button', { name: 'Kept for reuse by Aurelia (1)' }).click();
    await expect(panel.locator('.leak-kept-body li')).toHaveText('toggled-panel ×1');
    expect(misplaced(await panel.evaluate(sectionIndents('#panel-memory')))).toEqual([]);
    await app.close();
    await panel.close();
  });
});
