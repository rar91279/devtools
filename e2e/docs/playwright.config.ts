import path from 'path';
import { defineConfig } from '@playwright/test';
import base from '../playwright.config';

// Screenshots for the Antora user docs; not part of the default e2e run (its testDir is e2e/tests).
// The v2 fixture is built without minification so class names stay readable.
// bun run build && bun x playwright test --config=e2e/docs/playwright.config.ts
export default defineConfig({
  ...base,
  testDir: '.',
  reporter: 'list',
  timeout: 90000,
  globalSetup: path.join(__dirname, 'global-setup.ts'),
  use: { ...base.use, baseURL: 'http://localhost:4176' },
  webServer: [
    {
      command: 'bun x vite build --minify false --outDir dist-docs && bun x vite preview --outDir dist-docs --port 4176 --strictPort',
      cwd: path.join(__dirname, '..', 'fixtures', 'aurelia-app'),
      url: 'http://localhost:4176',
      reuseExistingServer: true,
      timeout: 120000,
    },
    ...(base.webServer as object[]).slice(2),
  ],
});
