import { defineConfig } from '@playwright/test';
import path from 'path';
import { e2eReporter } from './reporter';

const fixtureAppPath = path.join(__dirname, 'fixtures', 'aurelia-app');

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: e2eReporter(!!process.env.CI, process.env.SHARD),
  timeout: 30000,
  globalSetup: path.join(__dirname, 'global-setup.ts'),

  use: {
    baseURL: 'http://localhost:4192',
    trace: 'on-first-retry',
  },

  webServer: [
    {
      command: 'bun run build && bun x vite preview --port 4192 --strictPort',
      cwd: fixtureAppPath,
      url: 'http://localhost:4192',
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
    },
    {
      command: 'bun run build:prod && bun run preview:prod',
      cwd: fixtureAppPath,
      url: 'http://localhost:4174',
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
    },
    {
      command: 'bun install --frozen-lockfile && bun run build && bun server.ts',
      cwd: path.join(__dirname, 'fixtures', 'aurelia1-app'),
      url: 'http://localhost:4175',
      reuseExistingServer: !process.env.CI,
      timeout: 120000,
    },
  ],

  projects: [
    {
      name: 'chromium-extension',
      use: {
        browserName: 'chromium',
      },
    },
  ],
});
