import { test, expect } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const FOCUSED = `document.activeElement?.getAttribute('aria-label')`;

// A trusted / that types the character unless the page prevents the default
async function slash(cdp: Cdp) {
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: '/', code: 'Slash', text: '/', windowsVirtualKeyCode: 191 });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: '/', code: 'Slash', windowsVirtualKeyCode: 191 });
}

async function openPanel(url: string, ready: string) {
  const { context, port } = await launchWithDevTools();
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(url);
  await expect(app.locator(ready).first()).toBeVisible();
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-components [role=treeitem]')`), { timeout: 15000 }).toBe(true);
  return { context, app, panel };
}

for (const { name, url } of [
  { name: 'Slash on a tree row', url: 'http://localhost:4190/' },
  { name: 'Aurelia 1 slash', url: 'http://localhost:4175/' },
]) {
  test(`${name}: / moves the focus to Find component and types nothing`, async () => {
    test.setTimeout(90_000);
    const { context, panel } = await openPanel(url, 'counter');
    try {
      await panel.eval(`(document.querySelector('#panel-components [role=treeitem]').focus(), true)`);
      await slash(panel);
      await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('Find component');
      expect(await panel.eval<string>(`document.activeElement.value`)).toBe('');
      await slash(panel);
      await expect.poll(() => panel.eval<string>(`document.activeElement.value`)).toBe('/');
      panel.close();
    } finally {
      await context.close();
    }
  });
}

test('Slash on the Timeline list: / moves the focus to the Timeline filter', async () => {
  test.setTimeout(90_000);
  const { context, app, panel } = await openPanel('http://localhost:4190/', 'counter .increment');
  try {
    await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    await app.locator('counter .increment').first().click();
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-timeline [role="option"]').length`)).toBeGreaterThan(0);
    await panel.eval(`(document.querySelector('#panel-timeline [role="option"]').focus(), true)`);
    await slash(panel);
    await expect.poll(() => panel.eval<string>(FOCUSED)).toBe('Filter events');
    expect(await panel.eval<string>(`document.activeElement.value`)).toBe('');
    panel.close();
  } finally {
    await context.close();
  }
});
