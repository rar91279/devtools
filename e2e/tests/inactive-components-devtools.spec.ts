import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Settings "Show hidden (cached) components" lists what an if keeps while hidden, as muted read-only rows.
// INACTIVE_MEASURE=1 prints the tree read time on 1,000 components with the setting off and on.

const TAB = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.componentsTab`;

const READ = `(async () => {
  const tab = ${TAB};
  const start = performance.now();
  await tab.loadComponentTree();
  return performance.now() - start;
})()`;

const js = JSON.stringify;
const ROWS = `[...document.querySelectorAll('#component-tree [role=treeitem]')].map((r) => r.getAttribute('aria-label'))`;
const rowEl = (name: string) => `[...document.querySelectorAll('#component-tree [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;

interface Row { label: string; inactive: boolean; parent: string | null }

const row = (name: string) => `(() => {
  const el = ${rowEl(name)};
  if (!el) return null;
  const rows = [...document.querySelectorAll('#component-tree [role=treeitem]')];
  const level = Number(el.getAttribute('aria-level'));
  const parent = rows.slice(0, rows.indexOf(el)).reverse().find((r) => Number(r.getAttribute('aria-level')) === level - 1);
  return { label: el.getAttribute('aria-label'), inactive: el.classList.contains('inactive'), parent: parent?.querySelector('.node-name').textContent.trim() ?? null };
})()`;

async function toggleSetting(panel: Cdp, label: string) {
  await panel.eval(`(document.querySelector('#settings-page') || document.querySelector('button[aria-label="Settings"]').click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#settings-page')`)).toBe(true);
  await panel.eval(`([...document.querySelectorAll('#settings-page label')].find((l) => l.textContent.trim() === ${js(label)}).querySelector('input').click(), true)`);
  await panel.eval(`(document.querySelector('#settings-page .settings-back').click(), true)`);
}

const median =(values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function reads(panel: Cdp): Promise<number> {
  const times: number[] = [];
  for (let i = 0; i < 9; i++) times.push(await panel.eval<number>(READ));
  return median(times.slice(2));
}

test.describe('Cached components in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of [
    { version: 1, url: 'http://localhost:4175/?leak' },
    { version: 2, url: 'http://localhost:4190/?leak' },
  ]) {
    test(`Aurelia ${version} toggled panel: stays as a muted cached row under its if, read-only, and turns normal when shown again`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('toggled-panel')).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string[]>(ROWS), { timeout: 15000 }).toContainEqual(expect.stringMatching(/^toggled-panel/));

      await toggleSetting(panel, 'Show hidden (cached) components');
      expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.tree.cached')`)).toBe('true');

      await app.locator('.toggle-panel-btn').click();
      await expect.poll(() => panel.eval<Row | null>(row('toggled-panel'))).toMatchObject({ inactive: true, label: 'toggled-panel, cached' });
      const panelRow = (await panel.eval<Row>(row('toggled-panel')))!;
      expect(panelRow.parent).toBe('if');

      await panel.eval(`(${rowEl('toggled-panel')}.querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components .inspector-note')?.textContent.trim() ?? ''`)).toBe('Hidden by if: shows again when its condition is true.');
      expect(await panel.eval<boolean>(`!!document.querySelector('#panel-components inspector-view button[aria-label="Reveal in Elements panel"]')`)).toBe(false);
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-components inspector-view .property-row').length`)).toBeGreaterThan(0);
      expect(await panel.eval<number>(`document.querySelectorAll('#panel-components inspector-view .property-value.editable, #panel-components inspector-view [aria-label^="Edit "]').length`)).toBe(0);

      expect(await panel.eval<string[]>(`(${TAB}.filter = 'is:cached', ${TAB}.treeView.matchIds.map((id) => ${TAB}.treeView.rows.find((r) => r.id === id).label))`)).toEqual(['toggled-panel']);
      await panel.eval(`(${TAB}.filter = '', true)`);

      if (version === 2) {
        await app.locator('.toggle-leaky').click();
        await expect(app.locator('leaky-panel')).toHaveCount(0);
      }
      await app.locator('.toggle-panel-btn').click();
      await expect.poll(() => panel.eval<Row | null>(row('toggled-panel'))).toMatchObject({ inactive: false, label: 'toggled-panel' });
      expect(await panel.eval<string>(`document.querySelector('#panel-components .inspector-note')?.textContent.trim() ?? ''`)).toBe('');
      if (version === 2) expect(await panel.eval<Row | null>(row('leaky-panel'))).toBeNull();
      panel.close();
    });
  }

  test('Aurelia 2 switch case and promise branch: the role-chip of the one no longer shown stays as a cached row', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4190/?branches');
    await expect(app.locator('.branches role-chip')).toHaveCount(2);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string[]>(ROWS), { timeout: 15000 }).toContainEqual(expect.stringMatching(/^toggled-panel/));
    await toggleSetting(panel, 'Show hidden (cached) components');
    const cachedChipParents = `(() => { const rows = ${TAB}.treeView.rows; return rows.filter((r) => r.label === 'role-chip' && r.ariaLabel.endsWith(', cached')).map((r) => rows.find((p) => p.id === r.parentId)?.label ?? null); })()`;
    await expect.poll(() => panel.eval<boolean>(`${TAB}.treeView.rows.some((r) => r.label === 'role-chip')`)).toBe(true);
    expect(await panel.eval<string[]>(cachedChipParents)).toEqual([]);

    await app.locator('.next-case-btn').click();
    await expect.poll(() => panel.eval<string[]>(cachedChipParents)).toEqual(['case']);
    await app.locator('.resolve-branch-btn').click();
    await expect(app.locator('.branches role-chip').last()).toHaveText('branch resolved');
    await expect.poll(() => panel.eval<string[]>(cachedChipParents)).toEqual(['case', 'pending']);
    panel.close();
  });

  test('measure: tree read time with the setting off and on', async () => {
    test.skip(!process.env.INACTIVE_MEASURE);
    test.setTimeout(600000);
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4190/?many=1000');
    await expect(app.locator('last-item')).toBeAttached();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(`${TAB}?.componentTreeCount ?? 0`), { timeout: 15000 }).toBeGreaterThan(1000);
    for (let run = 1; run <= 3; run++) {
      await panel.eval(`(${TAB}.shell.treeCached = false, true)`);
      const off = await reads(panel);
      await panel.eval(`(${TAB}.shell.treeCached = true, true)`);
      const on = await reads(panel);
      console.log(`run ${run}: off ${off.toFixed(1)} ms, on ${on.toFixed(1)} ms`);
    }
    panel.close();
  });
});
