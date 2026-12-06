import { BrowserContext, Page } from '@playwright/test';
import path from 'path';

export async function getExtensionPopup(
  context: BrowserContext,
  extensionId: string,
  popupPath: string
): Promise<Page> {
  const popupUrl = `chrome-extension://${extensionId}/${popupPath}`;
  const page = await context.newPage();
  await page.goto(popupUrl);
  return page;
}

export async function waitForAureliaDetection(
  page: Page,
  expectedVersion: number = 2,
  timeout: number = 10000
): Promise<void> {
  await page.waitForFunction(
    (version) => (window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__ === version,
    expectedVersion,
    { timeout }
  );
}

export async function getDetectionState(page: Page): Promise<{
  version: number | null;
  state: string | null;
}> {
  return page.evaluate(() => ({
    version: (window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__ ?? null,
    state: (window as any).__AURELIA_DEVTOOLS_DETECTION_STATE__ ?? null,
  }));
}

export async function waitForPageLoad(page: Page): Promise<void> {
  await page.waitForLoadState('domcontentloaded');
  await page.waitForLoadState('networkidle');
}

export async function injectHook(page: Page): Promise<void> {
  await page.addScriptTag({ path: path.join(__dirname, '..', '..', 'dist', 'build', 'hook.js') });
}

/** The popup the extension service worker has set for the tab showing `url` (null when no tab matches). */
export async function getTabPopup(context: BrowserContext, url: string): Promise<string | null> {
  const worker = context.serviceWorkers()[0] ?? (await context.waitForEvent('serviceworker'));
  return worker.evaluate(async (target) => {
    const tabs = await chrome.tabs.query({});
    const tab = tabs.find((t) => t.url === target);
    return tab?.id == null ? null : chrome.action.getPopup({ tabId: tab.id });
  }, url);
}

/** Status of an extension file fetched from an extension page; the fixture's context.route leaves page.goto without a response for chrome-extension URLs. */
export async function extensionFileStatus(context: BrowserContext, extensionId: string, file: string): Promise<number> {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/manifest.json`);
  const status = await page.evaluate((f) => fetch(f).then((r) => r.status), `/${file}`);
  await page.close();
  return status;
}
