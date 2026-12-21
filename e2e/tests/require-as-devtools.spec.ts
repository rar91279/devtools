import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openInternals, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The Aurelia 1 about page requires user-card as person-card, and the Aurelia 2 ?branches section imports role-chip as team-chip:
// their rows and the inspector header read the written tag with the registered name after it.
// REQUIRE_AS_MEASURE=1 prints the tree read time on 1,000 Aurelia 2 components and on the Aurelia 1 home page.

const TAB = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.componentsTab`;

const READ = `(async () => {
  const tab = ${TAB};
  const start = performance.now();
  await tab.loadComponentTree();
  return performance.now() - start;
})()`;

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const rowOf = (tag: string) => `[...document.querySelectorAll('#component-tree [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(tag)})`;
const rowText = (tag: string) => `(() => { const r = ${rowOf(tag)}; return r ? [r.querySelector('.node-name').textContent.trim(), r.querySelector('.registered-name')?.textContent.trim() ?? null, r.getAttribute('aria-label')] : null; })()`;
const HEADER = `[document.querySelector('${INSPECTOR} .component-name')?.textContent.trim(), document.querySelector('${INSPECTOR} .registered-name')?.textContent.trim() ?? null]`;
const search = (panel: Cdp, text: string) =>
  panel.eval(`(() => { const input = document.querySelector('#panel-components input[aria-label="Find component"]'); input.value = ${js(text)}; input.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
const select = (panel: Cdp, tag: string) => panel.eval(`(${rowOf(tag)}.querySelector('.node-name').click(), true)`);

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function reads(panel: Cdp): Promise<number> {
  const times: number[] = [];
  for (let i = 0; i < 9; i++) times.push(await panel.eval<number>(READ));
  return median(times.slice(2));
}

test.describe('Components under another name in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Aurelia 1 row, Search selects it, Header and Registered resources: a require as reads person-card as user-card', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('counter').first()).toBeVisible();
    await app.locator('a.nav-about').click();
    await expect(app.locator('person-card')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval(rowText('person-card')), { timeout: 15000 }).toEqual(['person-card', 'as user-card', 'person-card, registered as user-card']);

    for (const text of ['person-card', 'user-card']) {
      await search(panel, text);
      await expect.poll(() => panel.eval<boolean>(`${rowOf('person-card')}?.checkVisibility() ?? false`)).toBe(true);
    }
    await search(panel, 'person-card');
    await select(panel, 'person-card');
    await expect.poll(() => panel.eval(HEADER)).toEqual(['person-card', 'as user-card']);

    await search(panel, '');
    await select(panel, 'about-page');
    await expect.poll(() => panel.eval(HEADER)).toEqual(['about-page', null]);
    await panel.eval(openInternals(INSPECTOR));
    await panel.eval(`(() => { const h = document.querySelector(${js(`${INSPECTOR} [data-section="definition"]`)}); if (h.getAttribute('aria-expanded') !== 'true') h.click(); return true; })()`);
    const dependencies = `[...document.querySelectorAll(${js(`${INSPECTOR} .definition-row`)})].find((r) => r.textContent.includes('Registered resources'))?.title ?? ''`;
    await expect.poll(() => panel.eval<string>(dependencies)).toContain('person-card (user-card)');
    panel.close();
  });

  test('Aurelia 1 Find marks the registered name, and a star on person-card leaves plain user-card rows unstarred', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/');
    await expect(app.locator('counter').first()).toBeVisible();
    await app.locator('a.nav-about').click();
    await expect(app.locator('person-card')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval(rowText('person-card')), { timeout: 15000 }).not.toBeNull();

    await search(panel, 'user-card');
    const marks = `(() => { const r = ${rowOf('person-card')}; return [r.querySelectorAll('.node-name mark').length, [...r.querySelectorAll('.registered-name mark')].map((m) => m.textContent)]; })()`;
    await expect.poll(() => panel.eval(marks)).toEqual([0, ['user-card']]);

    await search(panel, '');
    await select(panel, 'person-card');
    await expect.poll(() => panel.eval(HEADER)).toEqual(['person-card', 'as user-card']);
    const STAR = `document.querySelector('${INSPECTOR} .component-header .star-btn')`;
    await panel.eval(`(${STAR}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${STAR}.getAttribute('aria-pressed')`)).toBe('true');
    await search(panel, 'is:starred');
    const shown = `[...document.querySelectorAll('#component-tree [role=treeitem]')].filter((r) => r.checkVisibility() && r.querySelector('.node-kind.starred')).map((r) => r.querySelector('.node-name').textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(shown)).toEqual(['person-card']);

    await search(panel, '');
    await app.locator('a.nav-home').click();
    await expect.poll(() => panel.eval<boolean>(`!!${rowOf('user-card')}`), { timeout: 15000 }).toBe(true);
    const starred = `[...document.querySelectorAll('#component-tree [role=treeitem]')].filter((r) => r.querySelector('.node-kind.starred')).map((r) => r.querySelector('.node-name').textContent.trim())`;
    await expect.poll(() => panel.eval<string[]>(starred)).toEqual([]);
    panel.close();
  });

  test('Aurelia 2 row: an element imported as another name reads team-chip as role-chip', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?branches');
    await expect(app.locator('team-chip')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval(rowText('team-chip')), { timeout: 15000 }).toEqual(['team-chip', 'as role-chip', 'team-chip, registered as role-chip']);
    expect(await panel.eval(rowText('role-chip'))).toEqual(['role-chip', null, 'role-chip']);
    panel.close();
  });

  test('measure: tree read time on Aurelia 2 ?many=1000 and the Aurelia 1 home page', async () => {
    test.skip(!process.env.REQUIRE_AS_MEASURE);
    test.setTimeout(600000);
    const app = context.pages()[0] ?? (await context.newPage());
    for (const { name, url, ready, min } of [
      { name: 'v2 many=1000', url: 'http://localhost:4192/?many=1000', ready: 'last-item', min: 1000 },
      { name: 'v1 home', url: 'http://localhost:4175/', ready: 'counter', min: 5 },
    ]) {
      await app.goto(url);
      await expect(app.locator(ready).first()).toBeAttached();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<number>(`${TAB}?.componentTreeCount ?? 0`), { timeout: 15000 }).toBeGreaterThan(min);
      const runs: string[] = [];
      for (let run = 1; run <= 3; run++) runs.push((await reads(panel)).toFixed(1));
      console.log(`${name}: ${runs.join(' / ')} ms`);
      panel.close();
    }
  });
});
