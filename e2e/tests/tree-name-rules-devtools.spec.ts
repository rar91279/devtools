import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { inspectInElements, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Settings > Components tree > Hide components whose name matches, in the real DevTools panel.
// NAME_RULE_MEASURE=1 prints the Components search time on ?many=1000 with and without a rule.

const js = JSON.stringify;
const SHELL = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const TAB = `${SHELL}.componentsTab`;
const ROWS = `[...document.querySelectorAll('#component-tree [role=treeitem]')].map((r) => [r.querySelector('.node-name').textContent.trim(), Number(r.getAttribute('aria-level'))])`;
const levelOf = (rows: [string, number][], name: string) => rows.find(([n]) => n === name)?.[1];

async function openSettings(panel: Cdp) {
  await panel.eval(`(document.querySelector('#settings-page') || document.querySelector('button[aria-label="Settings"]').click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#settings-page')`)).toBe(true);
}

async function setRule(panel: Cdp, pattern: string) {
  await openSettings(panel);
  await panel.eval(`(() => {
    const field = document.querySelector('#settings-page input[aria-label="Name pattern"]');
    field.value = ${js(pattern)};
    field.dispatchEvent(new Event('input', { bubbles: true }));
    const box = [...document.querySelectorAll('#settings-page label')].find((l) => l.textContent.trim() === 'Hide components whose name matches').querySelector('input');
    if (!box.checked) box.click();
    return true;
  })()`);
  await expect.poll(async () => JSON.parse((await panel.eval<string | null>(`localStorage.getItem('au-devtools.tree.hide')`)) ?? '{}')).toMatchObject({ names: pattern, namesOn: true });
  await panel.eval(`(document.querySelector('#settings-page .settings-back').click(), true)`);
}

test.describe('Components tree name rule in real DevTools', () => {
  let context: BrowserContext;
  let port: string;
  let app: Page;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
    app = context.pages()[0] ?? (await context.newPage());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4192/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`Aurelia ${version} rule hides shadow-card and moves shadow-child up${version === 2 ? ', and Show it brings it back' : ''}`, async () => {
      await app.goto(url);
      await expect(app.locator('shadow-card')).toBeVisible();
      let panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<[string, number][]>(ROWS), { timeout: 15000 }).toContainEqual(['shadow-child', expect.any(Number)]);
      const before = await panel.eval<[string, number][]>(ROWS);

      await setRule(panel, '^SHADOW-card$');
      await expect.poll(async () => (await panel.eval<[string, number][]>(ROWS)).some(([n]) => n === 'shadow-card')).toBe(false);
      const after = await panel.eval<[string, number][]>(ROWS);
      expect(levelOf(after, 'shadow-child')).toBe(levelOf(before, 'shadow-child')! - 1);
      if (version === 1) {
        panel.close();
        return;
      }

      panel.close();
      const devtools = await inspectInElements(port, 'shadow-card');
      devtools.close();
      panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<string>(`document.querySelector('.tree-hidden-note')?.textContent.trim() ?? ''`), { timeout: 10000 }).toBe('The selected component is hidden by a tree setting. Show it');
      await panel.eval(`(document.querySelector('.tree-hidden-note button[aria-label="Show it: the selected component in the tree"]').click(), true)`);
      await expect.poll(() => panel.eval<string>(`document.activeElement?.querySelector('.node-name')?.textContent.trim()`)).toBe('shadow-card');
      expect(JSON.parse(await panel.eval<string>(`localStorage.getItem('au-devtools.tree.hide')`))).toMatchObject({ names: '^SHADOW-card$', namesOn: false });
      panel.close();
    });
  }

  test('measure: Components search time on ?many=1000 with and without a rule', async () => {
    test.skip(!process.env.NAME_RULE_MEASURE);
    test.setTimeout(600000);
    await app.goto('http://localhost:4192/?many=1000');
    await expect(app.locator('last-item')).toBeAttached();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(`${TAB}?.componentTreeCount ?? 0`), { timeout: 15000 }).toBeGreaterThan(1000);
    const search = (text: string) => `(async () => {
      const tab = ${TAB};
      const start = performance.now();
      tab.filter = ${js(text)};
      await Promise.resolve();
      void document.querySelector('#component-tree').getBoundingClientRect();
      const took = performance.now() - start;
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
      return took;
    })()`;
    const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
    const series = async () => {
      const times: number[] = [];
      for (let i = 0; i < 7; i++) {
        times.push(await panel.eval<number>(search('item')));
        await panel.eval<number>(search(''));
      }
      return median(times);
    };
    const none = { templateControllers: false, attributes: false, framework: false };
    for (const [label, rule] of [
      ['no rule', { ...none, names: '', namesOn: false }],
      ['rule matching no row', { ...none, names: '^zzz-', namesOn: true }],
      ['rule matching 1000 many-item rows', { ...none, names: '^many-item$', namesOn: true }],
    ] as const) {
      await panel.eval(`(${SHELL}.applySetting('treeHide', ${js(rule)}), true)`);
      const runs = [await series(), await series(), await series()];
      console.log(`${label}: median of 7, three runs (ms):`, runs.map((t) => t.toFixed(1)).join(' / '));
    }
    panel.close();
  });
});
