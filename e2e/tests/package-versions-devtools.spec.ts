import { test, expect, type BrowserContext } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// The fixtures are bundled, so DevTools shows the major version only. Served at a path that names the
// package and the version their node_modules really hold, the same code proves its exact version.

const fixtureVersion = (fixture: string, name: string): string =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', fixture, 'node_modules', name, 'package.json'), 'utf8')).version;

const FIXTURES = [
  { label: 'Aurelia 2', origin: 'http://localhost:4192', major: 2, entry: '/assets/', fixture: 'aurelia-app', name: 'aurelia', prefix: '/cdn/npm/aurelia@' },
  { label: 'Aurelia 1', origin: 'http://localhost:4175', major: 1, entry: '/dist/', fixture: 'aurelia1-app', name: 'aurelia-framework', prefix: '/jspm_packages/npm/aurelia-framework@' },
] as const;

const HEADER_VERSIONS = `[...document.querySelectorAll('#panel-overview .overview-app .overview-header .overview-muted')].filter((s) => /^Aurelia /.test(s.textContent.trim())).map((s) => [s.textContent.trim(), s.getAttribute('title')])`;
const PAGE_LINE = `(() => { const s = document.querySelectorAll('.settings-about > span')[2]; return s ? [s.textContent.trim(), s.getAttribute('title')] : null; })()`;

test.describe('Exact Aurelia version in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function openOverview(url: string) {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('tab-overview')`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(document.getElementById('tab-overview').click(), true)`);
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-overview .overview-app').length`), { timeout: 15000 }).toBeGreaterThan(0);
    return panel;
  }

  async function openSettings(panel: Awaited<ReturnType<typeof openOverview>>) {
    await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#settings-page .settings-about')`)).toBe(true);
  }

  for (const { label, origin, major, entry, fixture, name, prefix } of FIXTURES) {
    test(`${label} as built: the footer and Overview show the major version only`, async () => {
      const panel = await openOverview(`${origin}/`);
      expect(await panel.eval<string[][]>(HEADER_VERSIONS)).toEqual([]);
      await openSettings(panel);
      await expect.poll(() => panel.eval<string[] | null>(PAGE_LINE)).toEqual([`Aurelia ${major} on this page`, null]);
      panel.close();
    });

    test(`${label} served from a versioned path: the footer and Overview show the exact version and its source`, async () => {
      const version = fixtureVersion(fixture, name);
      const versioned = `${prefix}${version}/`;
      await context.route(`${origin}/`, async (route) => {
        const response = await route.fetch();
        await route.fulfill({ response, body: (await response.text()).replaceAll(`src="${entry}`, `src="${versioned}`) });
      });
      await context.route(`${origin}${versioned}**`, async (route) => {
        const response = await route.fetch({ url: route.request().url().replace(versioned, entry) });
        await route.fulfill({ response });
      });
      const panel = await openOverview(`${origin}/`);
      const source = `From ${name} in ${origin}${versioned}`;
      await expect.poll(() => panel.eval<string[][]>(HEADER_VERSIONS), { timeout: 10000 }).toEqual([[`Aurelia ${version}`, expect.stringContaining(source)]]);
      await openSettings(panel);
      await expect.poll(() => panel.eval<string[] | null>(PAGE_LINE)).toEqual([`Aurelia ${version} on this page`, expect.stringContaining(source)]);
      panel.close();
    });
  }
});
