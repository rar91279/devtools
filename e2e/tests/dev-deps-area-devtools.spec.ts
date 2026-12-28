import { test, expect, type BrowserContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';
import { FRAMEWORK_URL, frameworkArea, parseStack, siteKey } from '../../src/shared/stack';

// Record creations names the Aurelia area of framework-only stacks on a Vite dev server, whose deps chunks name no package (round 56 item 3).
// Port 4194 is started and stopped here. DEPS_MEASURE=1 prints each framework-only stack's frames.

const DEV_PORT = 4194;
const FIXTURE_V2 = path.join(__dirname, '..', 'fixtures', 'aurelia-app');
const js = JSON.stringify;
const TAB = '#panel-memory';
const RECORD = `document.querySelector('${TAB} .memory-record-btn')`;
const MEMORY_VM = `document.querySelector('memory-tab').$au['au:resource:custom-element'].viewModel`;
const CELLS = `[...document.querySelectorAll('${TAB} creation-flame [role=treeitem]')]`;

const FIXTURES = [
  ['Aurelia 2 dev server', `http://localhost:${DEV_PORT}/`],
  ['Aurelia 2 production', 'http://localhost:4174/'],
  ['Aurelia 1', 'http://localhost:4175/'],
] as const;

let dev: ChildProcess;

test.beforeAll(async () => {
  test.setTimeout(90000);
  dev = spawn('bun', ['x', 'vite', '--port', String(DEV_PORT), '--strictPort'], { cwd: FIXTURE_V2, stdio: 'ignore', env: { ...process.env, VITE_CACHE_DIR: 'node_modules/.vite-e2e' } });
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch(FIXTURES[0][1], { signal: AbortSignal.timeout(1000) })).ok) return;
    } catch { /* not up yet */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Vite dev server on ${DEV_PORT} did not start`);
});

test.afterAll(() => {
  if (!dev.pid) return;
  if (process.platform === 'win32') spawnSync('taskkill', ['/pid', String(dev.pid), '/T', '/F'], { stdio: 'ignore' });
  else dev.kill();
});

interface Recorded { stacks: Array<{ kind: string; stack: string; count: number }>; origins: Array<[string, string]> | null }

test.describe('Framework area of creation stacks in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [name, url] of FIXTURES) {
    test(`${name}: every framework-only stack is mapped and its cell names an area`, async () => {
      test.setTimeout(60000);
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${url}?profile`);
      await expect(app.locator('user-card').first()).toBeVisible({ timeout: 20000 });
      const panel: Cdp = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`[...document.querySelectorAll('[role=tab]')].some((t) => t.textContent.trim() === 'Memory')`), { timeout: 15000 }).toBe(true);
      await panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === 'Memory').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${RECORD}`)).toBe(true);
      await panel.eval(`(${RECORD}.click(), true)`);
      await expect.poll(() => panel.eval<string | null>(`${RECORD}.getAttribute('aria-pressed')`)).toBe('true');
      await app.locator('.profile-card-btn').scrollIntoViewIfNeeded();
      await app.click('.profile-card-btn');
      for (let i = 0; i < 3; i++) await app.click('.add-user-btn');
      await panel.eval(`(${RECORD}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${TAB} creation-flame')`), { timeout: 20000 }).toBe(true);

      const recorded = await panel.eval<Recorded>(`({ stacks: ${MEMORY_VM}.creations.stacks, origins: ${MEMORY_VM}.creationOrigins && [...${MEMORY_VM}.creationOrigins].map(([key, { url }]) => [key, url]) })`);
      const origins = new Map(recorded.origins ?? []);
      const frameworkOnly = recorded.stacks.map(({ stack, count }) => ({
        count,
        frames: parseStack(stack).filter(({ site }) => site).map(({ fn, site }) => {
          const where = origins.get(siteKey(site!)) ?? site!.url;
          return { fn, url: site!.url, origin: origins.get(siteKey(site!)) ?? null, framework: FRAMEWORK_URL.test(where), area: frameworkArea(where) };
        }),
      })).filter(({ frames }) => frames.length && frames.every((frame) => frame.framework));
      if (process.env.DEPS_MEASURE) {
        console.log(`${name}: ${recorded.stacks.length} stacks, ${origins.size} origins, ${frameworkOnly.length} framework-only`);
        for (const { count, frames } of frameworkOnly.slice(0, 8)) {
          console.log(`  stack x${count}, innermost framework area ${frames[0].area}, any area ${frames.map((f) => f.area).find(Boolean) ?? null}`);
          for (const frame of frames.slice(0, 6)) console.log(`    ${frame.fn} ${frame.url} -> ${frame.origin} [${frame.area}]`);
        }
      }

      await panel.eval(`(document.querySelector('${TAB} .flame-framework-chip').getAttribute('aria-pressed') === 'false' || document.querySelector('${TAB} .flame-framework-chip').click(), true)`);
      const cells = await panel.eval<string[]>(`${CELLS}.filter((c) => c.classList.contains('flame-framework')).map((c) => c.dataset.name)`);
      const everyStackHasArea = frameworkOnly.every(({ frames }) => frames.some((frame) => frame.area));
      if (process.env.DEPS_MEASURE) console.log(`  framework cells: ${js(cells)}`);
      expect(frameworkOnly.length).toBeGreaterThan(0);
      expect(origins.size).toBeGreaterThan(0);
      expect(everyStackHasArea).toBe(true);
      expect(cells).not.toContain('Framework');
      panel.close();
    });
  }

  test('Aurelia 2 dev server: the Overview still names the installed versions after a reload', async () => {
    test.setTimeout(60000);
    const { version } = JSON.parse(readFileSync(path.join(FIXTURE_V2, 'node_modules', 'aurelia', 'package.json'), 'utf8'));
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(FIXTURES[0][1]);
    const panel: Cdp = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('tab-overview')`), { timeout: 15000 }).toBe(true);
    await panel.eval(`(document.getElementById('tab-overview').click(), true)`);
    const overview = () => panel.eval<string>(`document.querySelector('#panel-overview .overview-tab')?.textContent ?? ''`);
    const expectVersions = async () => {
      await expect.poll(overview, { timeout: 15000 }).toContain(`Aurelia ${version}`);
      expect(await overview()).toContain('Libraries');
    };
    await expectVersions();
    await app.reload();
    await expect(app.locator('user-card').first()).toBeVisible({ timeout: 20000 });
    await panel.eval(`document.querySelector('overview-tab').$au['au:resource:custom-element'].viewModel.refresh().then(() => true)`);
    await expectVersions();
    panel.close();
  });
});
