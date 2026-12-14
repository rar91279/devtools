import { test, expect } from '../helpers/extension-fixture';
import { extensionFileStatus } from '../helpers/extension-utils';

test.describe('Background Script', () => {
  test('service worker is running', async ({ context, extensionId }) => {
    const serviceWorker = context.serviceWorkers()[0];
    expect(serviceWorker).toBeTruthy();
    expect(serviceWorker.url()).toContain(extensionId);
    expect(serviceWorker.url()).toContain('background.js');
  });

  test('extension has correct manifest permissions', async ({ context, extensionId }) => {
    const manifestPage = await context.newPage();
    await manifestPage.goto(`chrome-extension://${extensionId}/manifest.json`);

    const manifestText = await manifestPage.locator('body').textContent();
    const manifest = JSON.parse(manifestText || '{}');

    expect(manifest.manifest_version).toBe(3);
    expect(manifest.permissions).toBeUndefined();
    expect(manifest.host_permissions).toEqual(['http://localhost/*', 'http://127.0.0.1/*']);
    expect(manifest.optional_host_permissions).toEqual(['file:///*', 'http://*/*', 'https://*/*']);
    expect(manifest.content_scripts).toHaveLength(3);

    await manifestPage.close();
  });

  test('extension icon files exist', async ({ context, extensionId }) => {
    expect(await extensionFileStatus(context, extensionId, 'images/16.png')).toBe(200);
    expect(await extensionFileStatus(context, extensionId, 'images/16-GREY.png')).toBe(200);
  });

  test('content scripts are defined in manifest', async ({ context, extensionId }) => {
    const manifestPage = await context.newPage();
    await manifestPage.goto(`chrome-extension://${extensionId}/manifest.json`);

    const manifestText = await manifestPage.locator('body').textContent();
    const manifest = JSON.parse(manifestText || '{}');

    const contentScripts = manifest.content_scripts;
    expect(contentScripts).toBeDefined();

    const scriptPaths = contentScripts.flatMap((cs: any) => cs.js);
    expect(scriptPaths).toContain('build/detector.js');
    expect(scriptPaths).toContain('build/contentscript.js');

    await manifestPage.close();
  });
});
