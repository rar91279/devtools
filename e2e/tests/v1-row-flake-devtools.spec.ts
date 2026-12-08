import { test, expect, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';
import { countTreeChanges, rowDiagnostics, TREE_ROW } from '../helpers/row-wait';

// Opt-in (ROW_LOOP=1): fresh Aurelia 1 panels counted for a missing counter or message-log row (round 25 QA flake).
// ROW_LOOP_THROTTLE=4 slows the page's CPU through its own CDP session.

const V1 = 'http://localhost:4175';
const PANELS = Number(process.env.ROW_LOOP_PANELS ?? 25);
const THROTTLE = Number(process.env.ROW_LOOP_THROTTLE ?? 1);
const TREE_ROWS = `document.querySelectorAll('[role=treeitem][id^="tree-aui-"]').length`;

type Case = { name: string; open: (app: Page, panel: () => Promise<Cdp>) => Promise<Cdp>; rows: string[] };

const aboutVisible = (app: Page) => expect(app.locator('message-log')).toBeVisible();

const CASES: Case[] = [
  {
    name: 'panel opened on /about',
    rows: ['message-log'],
    open: async (app, panel) => {
      await app.goto(`${V1}/about`);
      await aboutVisible(app);
      return panel();
    },
  },
  {
    name: 'about link clicked as the panel opens',
    rows: ['message-log'],
    open: async (app, panel) => {
      await app.goto(`${V1}/`);
      await expect(app.locator('counter').first()).toBeVisible();
      const opened = await panel();
      await app.locator('a.nav-about').click();
      await aboutVisible(app);
      return opened;
    },
  },
  {
    name: 'panel opened after the about link',
    rows: ['counter', 'message-log'],
    open: async (app, panel) => {
      await app.goto(`${V1}/`);
      await expect(app.locator('counter').first()).toBeVisible();
      await app.locator('a.nav-about').click();
      await aboutVisible(app);
      return panel();
    },
  },
  {
    name: 'panel opened as the page navigates',
    rows: ['counter'],
    open: async (app, panel) => {
      await app.goto(`${V1}/`, { waitUntil: 'commit' });
      return panel();
    },
  },
];

async function throttle(app: Page) {
  if (THROTTLE <= 1) return;
  const session = await app.context().newCDPSession(app);
  await session.send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
}

for (const { name, open, rows } of CASES) {
  test(`Aurelia 1 rows: ${name}`, async () => {
    test.skip(!process.env.ROW_LOOP, 'opt-in: ROW_LOOP=1');
    test.setTimeout(PANELS * 40000);
    const missing: string[] = [];
    for (let i = 0; i < PANELS; i++) {
      const { context, port } = await launchWithDevTools();
      try {
        const app = context.pages()[0] ?? (await context.newPage());
        await throttle(app);
        let appsAtOpen = '';
        const panel = await open(app, async () => {
          const p = await showPanel(port, 'Aurelia', '/panel.html');
          await expect.poll(() => p.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
          appsAtOpen = await app.evaluate(() => JSON.stringify((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getApps().map((a: { version: number }) => a.version) ?? null));
          await countTreeChanges(p);
          return p;
        });
        const anyRow = await expect.poll(() => panel.eval<number>(TREE_ROWS), { timeout: 15000 }).toBeGreaterThan(0).then(() => true, () => false);
        if (!anyRow) missing.push(`panel ${i + 1} no rows: apps at open ${appsAtOpen}; ${await rowDiagnostics(panel)}`);
        for (const row of anyRow ? rows : []) {
          const shown = await expect.poll(() => panel.eval<boolean>(`!!${TREE_ROW(row)}`), { timeout: 3000 }).toBe(true).then(() => true, () => false);
          if (!shown) missing.push(`panel ${i + 1} ${row}: apps at open ${appsAtOpen}; ${await rowDiagnostics(panel)}`);
        }
        panel.close();
      } finally {
        await context.close();
      }
    }
    console.log(`Aurelia 1 rows (${name}, throttle ${THROTTLE}): ${missing.length} missing in ${PANELS} panels\n${missing.join('\n')}`);
    expect(missing).toEqual([]);
  });
}
