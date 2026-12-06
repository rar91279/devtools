import { defineConfig } from '@playwright/test';
import path from 'path';

// Separate from the default run: installs AURELIA_TAG (latest by default) from npm and needs the network.
// AURELIA_TAG=dev bun x playwright test --config=e2e/compat/playwright.config.ts
export default defineConfig({
  testDir: '.',
  testMatch: 'smoke.spec.ts',
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  timeout: 60000,
  use: {
    baseURL: 'http://localhost:4177',
  },
  webServer: {
    command: 'bun ../../compat/prepare.ts && bun install && bun run build && bun run preview',
    cwd: path.join(__dirname, '..', 'fixtures', 'aurelia-app-compat'),
    url: 'http://localhost:4177',
    reuseExistingServer: false,
    timeout: 300000,
    stdout: 'pipe',
  },
  projects: [{ name: 'chromium-extension', use: { browserName: 'chromium' } }],
});
