import { test, expect } from '../helpers/extension-fixture';
import { getExtensionPopup } from '../helpers/extension-utils';

test.describe('Extension Popup', () => {
  test('shows "Aurelia not detected" popup by default', async ({ context, extensionId }) => {
    const popup = await getExtensionPopup(context, extensionId, 'popups/missing.html');

    const content = await popup.locator('h3').textContent();
    expect(content).toContain('Aurelia not detected');
    await expect(popup.locator('p')).toHaveText([
      'Opened the page before installing the extension? Reload the page.',
      'Production build? Some builds remove what DevTools needs to find the app.',
    ]);
    expect(await popup.locator('html').getAttribute('lang')).toBe('en');

    await popup.close();
  });

  test('enabled-v2 popup has correct content', async ({ context, extensionId }) => {
    const popup = await getExtensionPopup(context, extensionId, 'popups/enabled-v2.html');

    await expect(popup.locator('h3')).toHaveText('Aurelia 2 detected on this page.');
    await expect(popup.locator('p')).toHaveText('Open DevTools (F12, or Cmd+Option+I on macOS) and select the Aurelia panel. The Elements panel also has an Aurelia pane.');
    expect((await popup.locator('body').textContent())?.toLowerCase()).not.toContain('reload');

    await popup.close();
  });
});
