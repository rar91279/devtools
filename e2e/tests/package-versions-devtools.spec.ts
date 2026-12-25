import { test, expect, type BrowserContext } from '@playwright/test';
import fs from 'fs';
import http from 'http';
import type { AddressInfo } from 'net';
import path from 'path';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// The fixtures are bundled, so DevTools shows the major version only. Served at a path that names the
// package and the version their node_modules really hold, the same code proves its exact version.
// A Vite dev server answers with the installed package.json instead; a small server plays that part, since the
// extension page asks it and context.route does not see requests of the DevTools panel.

const fixtureVersion = (fixture: string, name: string): string =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', fixture, 'node_modules', name, 'package.json'), 'utf8')).version;

const FIXTURES = [
  { label: 'Aurelia 2', origin: 'http://localhost:4192', major: 2, entry: '/assets/', fixture: 'aurelia-app', name: 'aurelia', prefix: '/cdn/npm/aurelia@' },
  { label: 'Aurelia 1', origin: 'http://localhost:4175', major: 1, entry: '/dist/', fixture: 'aurelia1-app', name: 'aurelia-framework', prefix: '/jspm_packages/npm/aurelia-framework@' },
] as const;

const NO_PROOF = 'No loaded file path or Vite dev server names one exact version.';
const LIBRARIES = `document.querySelector('#panel-overview .overview-libraries')?.textContent.replace(/\\s+/g, ' ').trim() ?? null`;
const TILE_PLACES = `[...document.querySelectorAll('#panel-overview .overview-tile')].map((t) => { const r = t.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(' '); })`;
// The panel is just high enough without the libraries, so they bring the scrollbar
const TILES_WITH_SCROLLBAR = `(() => {
  const app = document.querySelector('panel-app');
  const tab = document.querySelector('#panel-overview .overview-tab');
  const libraries = tab.querySelector('.overview-libraries');
  const look = () => ({ scrolls: tab.scrollHeight > tab.clientHeight, tiles: ${TILE_PLACES} });
  libraries.style.display = 'none';
  app.style.height = '300px';
  app.style.height = 301 - tab.clientHeight + tab.scrollHeight + 'px';
  const before = look();
  libraries.style.display = '';
  return { before, after: look() };
})()`;

/** The fixture behind the URLs of a Vite dev server: its client, pre-bundled deps and package.json files; HTML for unknown packages */
async function viteLike(origin: string, deps: string[], installed: Record<string, string>, client = true, delay = 0) {
  const asked: string[] = [];
  const server = http.createServer(async (request, response) => {
    const url = request.url ?? '/';
    if (url === '/@vite/client' || url.startsWith('/node_modules/.vite/deps/')) {
      response.setHeader('Content-Type', 'text/javascript');
      return response.end('export {};');
    }
    const name = /^\/node_modules\/(.+)\/package\.json$/.exec(url)?.[1];
    if (name) {
      asked.push(name);
      await new Promise((done) => setTimeout(done, delay));
      response.setHeader('Content-Type', installed[name] ? 'application/json' : 'text/html');
      return response.end(installed[name] ? JSON.stringify({ name, version: installed[name] }) : '<!doctype html>');
    }
    const answer = await fetch(origin + url);
    const type = answer.headers.get('Content-Type') ?? '';
    response.statusCode = answer.status;
    response.setHeader('Content-Type', type);
    if (!client || !type.includes('text/html')) return response.end(Buffer.from(await answer.arrayBuffer()));
    const scripts = ['/@vite/client', ...deps.map((file) => `/node_modules/.vite/deps/${file}.js?v=1a2b3c4d`)].map((src) => `<script type="module" src="${src}"></script>`).join('');
    response.end((await answer.text()).replace('</head>', `${scripts}</head>`));
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  return { url: `http://localhost:${(server.address() as AddressInfo).port}/`, asked, close: () => { server.closeAllConnections(); server.close(); } };
}

const HEADER_VERSIONS = `[...document.querySelectorAll('#panel-overview h1')].map((s) => [s.textContent.trim(), s.getAttribute('title')])`;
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
    test(`${label} as built: the footer and Overview show the major version and why`, async () => {
      const panel = await openOverview(`${origin}/`);
      await expect.poll(() => panel.eval<string[][]>(HEADER_VERSIONS), { timeout: 10000 }).toEqual([[`Aurelia ${major}`, NO_PROOF]]);
      expect(await panel.eval<string | null>(LIBRARIES)).toBeNull();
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

  for (const { label, origin, deps, installed, asked, version, libraries } of [
    { label: 'Aurelia 2', origin: 'http://localhost:4192', deps: ['aurelia_development', '@aurelia_state', '@aurelia_router_development', '@aurelia_dialog'], installed: { aurelia: '2.0.0', '@aurelia/state': '2.0.0', '@aurelia/router': '2.0.0-rc.2' }, asked: ['@aurelia/dialog', '@aurelia/router', '@aurelia/state', 'aurelia'], version: ['Aurelia 2.0.0', 'Installed: aurelia 2.0.0'], libraries: 'Libraries (2) router 2.0.0-rc.2 state' },
    { label: 'Aurelia 1', origin: 'http://localhost:4175', deps: ['aurelia-i18n', 'aurelia-store'], installed: { 'aurelia-framework': '1.4.1', 'aurelia-i18n': '4.0.4', 'aurelia-store': '1.7.0' }, asked: ['aurelia-framework', 'aurelia-i18n', 'aurelia-store'], version: ['Aurelia 1.4.1', 'Installed: aurelia-framework 1.4.1'], libraries: 'Libraries (2) i18n 4.0.4 store 1.7.0' },
  ] as Array<{ label: string; origin: string; deps: string[]; installed: Record<string, string>; asked: string[]; version: string[]; libraries: string }>) {
    test(`${label} on a Vite dev server: the installed versions show, each asked once`, async () => {
      const server = await viteLike(origin, deps, installed);
      try {
        const panel = await openOverview(server.url);
        await expect.poll(() => panel.eval<string[][]>(HEADER_VERSIONS), { timeout: 10000 }).toEqual([version]);
        expect(await panel.eval<string | null>(LIBRARIES)).toBe(libraries);
        expect(await panel.eval<string>(`document.querySelector('#panel-overview .overview-tab').textContent`)).not.toMatch(/Vite|localhost/);
        await openSettings(panel);
        await expect.poll(() => panel.eval<string[] | null>(PAGE_LINE)).toEqual([`${version[0]} on this page`, version[1]]);
        expect([...server.asked].sort()).toEqual(asked);
        const app = context.pages()[0];
        expect(await app.evaluate(() => performance.getEntriesByType('resource').filter((entry) => entry.name.endsWith('/package.json')).length)).toBe(0);
        panel.close();
      } finally {
        server.close();
      }
    });

    test(`${label}: versions that arrive late move no tile; the libraries stand beside the tiles, below them when narrow`, async () => {
      const server = await viteLike(origin, deps, installed, true, 1000);
      try {
        const panel = await openOverview(server.url);
        await panel.eval(`(document.querySelector('panel-app').style.width = '900px', true)`);
        await expect.poll(() => panel.eval<number>(`document.querySelector('#panel-overview .overview-tab').clientWidth`)).toBeGreaterThan(850);
        const before = await panel.eval<string[]>(TILE_PLACES);
        await expect.poll(() => panel.eval<string | null>(LIBRARIES), { timeout: 10000 }).toBe(libraries);
        // Mixed versions are a problem, so a Problems tile can join at the end
        expect((await panel.eval<string[]>(TILE_PLACES)).slice(0, before.length)).toEqual(before);
        const beside = `(() => { const libraries = document.querySelector('#panel-overview .overview-libraries').getBoundingClientRect(); const main = document.querySelector('#panel-overview .overview-main').getBoundingClientRect(); return [libraries.left >= main.right, libraries.top >= main.bottom]; })()`;
        expect(await panel.eval<boolean[]>(beside)).toEqual([true, false]);
        await panel.eval(`(document.querySelector('panel-app').style.width = '500px', true)`);
        await expect.poll(() => panel.eval<boolean[]>(beside)).toEqual([false, true]);
        const narrow = await panel.eval<Record<'before' | 'after', { scrolls: boolean; tiles: string[] }>>(TILES_WITH_SCROLLBAR);
        expect([narrow.before.scrolls, narrow.after.scrolls]).toEqual([false, true]);
        expect(narrow.after.tiles).toEqual(narrow.before.tiles);
        panel.close();
      } finally {
        server.close();
      }
    });

    test(`${label} without a Vite client: no package.json is asked for`, async () => {
      const server = await viteLike(origin, deps, installed, false);
      try {
        const panel = await openOverview(server.url);
        await expect.poll(() => panel.eval<string[][]>(HEADER_VERSIONS), { timeout: 10000 }).toEqual([[`${label}`, NO_PROOF]]);
        await openSettings(panel);
        await expect.poll(() => panel.eval<string[] | null>(PAGE_LINE)).toEqual([`${label} on this page`, null]);
        expect(server.asked).toEqual([]);
        panel.close();
      } finally {
        server.close();
      }
    });
  }
});
