import { test as base, chromium, BrowserContext } from '@playwright/test';
import path from 'path';

export type ExtensionFixtures = {
  context: BrowserContext;
  extensionId: string;
};

export const test = base.extend<ExtensionFixtures>({
  // eslint-disable-next-line no-empty-pattern -- Playwright requires a destructured first argument
  context: async ({}, use) => {
    const extensionPath = path.join(__dirname, '..', '..', 'dist');

    const args = [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
      '--no-first-run',
      '--disable-default-apps',
      '--disable-gpu',
      '--disable-dev-shm-usage',
    ];

    if (!process.env.HEADED) {
      args.push('--headless=new');
    }

    const context = await chromium.launchPersistentContext('', {
      headless: false,
      args,
    });

    // A fresh panel opens on Overview; most specs start on Components (a spec that wants a fresh panel removes the key in its own init script)
    await context.addInitScript(() => {
      if (location.pathname === '/panel.html' && !localStorage.getItem('au-devtools.panel.tab')) localStorage.setItem('au-devtools.panel.tab', 'components');
    });
    // Settings scans the JetBrains ports 63342-63352; never reach a real IDE on this machine
    await context.route(/^https?:\/\/(localhost|127\.0\.0\.1):633[45]\d\//, (route) => route.abort('connectionrefused'));
    await use(context);
    await context.close();
  },

  extensionId: async ({ context }, use) => {
    let serviceWorker = context.serviceWorkers()[0];
    if (!serviceWorker) {
      serviceWorker = await context.waitForEvent('serviceworker', { timeout: 30000 });
    }

    const extensionId = serviceWorker.url().split('/')[2];
    await use(extensionId);
  },
});

export { expect } from '@playwright/test';
