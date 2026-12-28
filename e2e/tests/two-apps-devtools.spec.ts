import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, openInternals, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

// Two Aurelia apps in one document (?twoApps, both fixtures): the second app starts after the first, has no router and no store

const FIXTURES = [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']];
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
// Each tree row as "<level> <name>", the name being the aria-label up to the first comma
const ROWS = (panel: string) =>
  `[...document.querySelectorAll('#panel-${panel} [role=treeitem]')].map((r) => r.getAttribute('aria-level') + ' ' + r.getAttribute('aria-label').split(',')[0].trim())`;

async function openApp(context: BrowserContext, base: string, query: string): Promise<Page> {
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto(`${base}${query}`);
  await expect(app.locator('p.home-page')).toBeVisible();
  if (query) await expect(app.locator('.second-note')).toBeVisible();
  return app;
}

const INSPECTOR = '#panel-components inspector-view';
// Each Injected services row as "<field> <key> | <facts: kind · lifetime · owner>"
const INJECTED = `[...document.querySelectorAll('${INSPECTOR} .dep-row')].map((r) => [r.querySelector('.dep-field')?.textContent.trim() ?? '-', r.querySelector('.dep-link, .dep-name, .dep-key')?.textContent.trim()].join(' ') + ' | ' + (r.querySelector('.dep-facts')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''))`;
const DI_TEXT = `document.querySelector('${INSPECTOR} [data-section="dependencies"]')?.closest('section')?.innerText.replace(/\\s+/g, ' ') ?? ''`;

async function selectComponent(panel: Cdp, name: string) {
  const row = `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name')?.textContent.trim() === ${JSON.stringify(name)})`;
  await expect.poll(() => panel.eval<boolean>(`!!${row}`), { timeout: 15000 }).toBe(true);
  await panel.eval(`(${row}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

// Rows from `from` up to the next row at `from`'s level or above
function subtree(rows: string[], name: string): string[] {
  const start = rows.findIndex((r) => r.split(' ').slice(1).join(' ') === name);
  if (start < 0) return [];
  const level = Number(rows[start].split(' ')[0]);
  const end = rows.findIndex((r, i) => i > start && Number(r.split(' ')[0]) <= level);
  return rows.slice(start + 1, end < 0 ? undefined : end);
}

test.describe('Two apps in one document in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const [label, base] of FIXTURES) {
    test(`Two apps (${label}): Components shows two top-level app roots`, async () => {
      const app = await openApp(context, base, '?twoApps');
      const panel = await openPanelReady(port, app);
      const top = () => panel.eval<string[]>(`${ROWS('components')}.filter((r) => r.startsWith('1 '))`);
      await expect.poll(top, { timeout: 15000 }).toEqual(['1 app', '1 second-app']);
      await expect.poll(async () => subtree(await panel.eval<string[]>(ROWS('components')), 'second-app'), { timeout: 10000 }).toContain('2 second-note');
      expect((await panel.eval<string[]>(ROWS('components'))).filter((r) => r.endsWith(' second-note'))).toHaveLength(1);
      panel.close();
    });

    test(`Two apps (${label}): Messaging shows one top level per app and second:ping under second-app`, async () => {
      const app = await openApp(context, base, '?twoApps');
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'subscribers', true)`);
      const rows = () => panel.eval<string[]>(ROWS('messaging'));
      await expect.poll(async () => (await rows()).filter((r) => r.startsWith('1 ')), { timeout: 15000 }).toEqual(['1 app', '1 second-app']);
      await expect.poll(async () => subtree(await rows(), 'second-app').some((r) => r.endsWith(' second:ping')), { timeout: 10000 }).toBe(true);
      expect(subtree(await rows(), 'app').some((r) => r.endsWith(' second:ping'))).toBe(false);
      panel.close();
    });

    test(`Two apps (${label}): Services lists one root container per app`, async () => {
      const app = await openApp(context, base, '?twoApps');
      const name = await app.evaluate(() => ((window as any).__fixtureServiceNames?.SecondService ?? 'SecondService') as string);
      const panel = await openPanelReady(port, app);
      await panel.eval(`(document.getElementById('tab-services').click(), true)`);
      const rows = () => panel.eval<string[]>(ROWS('services'));
      await expect.poll(async () => (await rows()).filter((r) => / Root container/.test(r)), { timeout: 15000 }).toEqual(['1 Root container', '1 Root container (app 2)']);
      const second = `[...document.querySelectorAll('#panel-services [role=treeitem]')].find((r) => r.getAttribute('aria-label').startsWith('Root container (app 2),'))`;
      await panel.eval(`(${second}.click(), true)`);
      const option = `document.querySelector('#panel-services [role=option][aria-label^=${JSON.stringify(name + ',')}]')?.getAttribute('aria-label') ?? ''`;
      await expect.poll(() => panel.eval<string>(option), { timeout: 10000 }).toContain('singleton');
      panel.close();
    });

    test(`Two apps (${label}): Dependency injection lists services found in fields and is hidden when nothing is injected`, async () => {
      const app = await openApp(context, base, '?twoApps');
      const service = await app.evaluate(() => ((window as any).__fixtureServiceNames?.SecondService ?? 'SecondService') as string);
      const ea = label === 'Aurelia 2' ? 'IEventAggregator' : 'EventAggregator';
      const eaKind = label === 'Aurelia 2' ? 'interface' : 'class';
      const panel = await openPanelReady(port, app);
      await selectComponent(panel, 'second-note');
      await panel.eval(openInternals(INSPECTOR));
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('${INSPECTOR} [data-section="definition"]') && !document.querySelector('${INSPECTOR} [data-section="dependencies"]')`), { timeout: 10000 }).toBe(true);

      await selectComponent(panel, 'second-app');
      const di = `document.querySelector('${INSPECTOR} [data-section="dependencies"]')`;
      await expect.poll(() => panel.eval<string | null>(`${di}?.getAttribute('aria-expanded') ?? null`), { timeout: 10000 }).toBe('false');
      await panel.eval(`(${di}.click(), true)`);
      if (label === 'Aurelia 2') {
        await expect.poll(() => panel.eval<string>(DI_TEXT), { timeout: 10000 }).toContain('Container hierarchy Root container second-app');
        const tree = `document.querySelector('${INSPECTOR} .container-tree')`;
        expect(await panel.eval<boolean>(`${tree}.getBoundingClientRect().height < 2 * ${tree}.querySelector('.current').getBoundingClientRect().height`)).toBe(true);
      }
      await expect.poll(() => panel.eval<string[]>(INJECTED), { timeout: 10000 }).toEqual(expect.arrayContaining([
        `service ${service} | class · singleton · Root container`,
        `events ${ea} | ${eaKind} · singleton · Root container`,
      ]));
      await panel.eval(`(document.querySelector('${INSPECTOR} button[aria-label="Show ${ea} in Services"]').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.getElementById('tab-services').getAttribute('aria-selected')`)).toBe('true');
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-services [role=tree] [role=treeitem][aria-selected=true]')?.getAttribute('aria-label') ?? ''`), { timeout: 10000 }).toMatch(/^Root container \(app 2\),/);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-services [role=listbox] [role=option][aria-selected=true]')?.getAttribute('aria-label') ?? ''`)).toMatch(new RegExp(`^${ea},`));

      await panel.eval(`(document.getElementById('tab-components').click(), true)`);
      await selectComponent(panel, 'counter');
      await expect.poll(() => panel.eval<string[]>(INJECTED), { timeout: 10000 }).toContain(`ea ${ea} | ${eaKind} · singleton · Root container`);
      panel.close();
    });

    test(`Two apps (${label}): Router shows the first app routes although the second app has no router`, async () => {
      const routes = async (query: string) => {
        const app = await openApp(context, base, query);
        const panel = await openPanelReady(port, app);
        await panel.eval(`(${VM}.activeTab = 'router', true)`);
        const rows = () => panel.eval<string[]>(ROWS('router'));
        await expect.poll(async () => (await rows()).length, { timeout: 15000 }).toBeGreaterThan(1);
        const shown = await rows();
        panel.close();
        return shown;
      };
      const single = await routes('');
      expect(await routes('?twoApps')).toEqual(single);
    });
  }
});
