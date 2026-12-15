import { test, expect } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// SELECT_MEASURE=1 prints the time from a picker click on the far row of ?many=1000 to the frame after the panel inspector shows it, median of 7 after two warm-ups, three runs per fixture.

const js = JSON.stringify;
const TAB = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.componentsTab`;
const ROW = (name: string) => `[...document.querySelectorAll('#component-tree [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const NAME = `document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`;
const PICKER = `document.querySelector('button[aria-keyshortcuts="Alt+P"]')`;
const WATCH = `(window.__selectedAt = 0, new MutationObserver((_, observer) => {
  if (${NAME} !== 'last-item') return;
  observer.disconnect();
  requestAnimationFrame(() => (window.__selectedAt = Date.now()));
}).observe(document.body, { subtree: true, childList: true, characterData: true }), true)`;

const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192' },
  { name: 'Aurelia 1', url: 'http://localhost:4175' },
];

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

for (const fixture of FIXTURES) test(`${fixture.name}: measure picking the far row on 1,000 components`, async () => {
  test.skip(!process.env.SELECT_MEASURE, 'measurement only');
  test.setTimeout(300000);
  const { context, port } = await launchWithDevTools();
  try {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${fixture.url}/?many=1000`);
    await expect(app.locator('last-item')).toBeAttached();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(`${TAB}?.componentTreeCount ?? 0`), { timeout: 15000 }).toBeGreaterThan(1000);
    const pick = async () => {
      await panel.eval(`(document.querySelector('#component-tree').$au['au:resource:custom-element'].viewModel.scroller.scrollTop = 0, true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${ROW('app')}`)).toBe(true);
      await panel.eval(`(${ROW('app')}.click(), true)`);
      await expect.poll(() => panel.eval<string>(NAME)).toBe('app');
      await panel.eval(`(${PICKER}.click(), true)`);
      await expect.poll(() => panel.eval<string>(`${PICKER}.getAttribute('aria-pressed')`)).toBe('true');
      await app.locator('last-item').scrollIntoViewIfNeeded();
      const last = (await app.locator('.last-item').boundingBox())!;
      await app.mouse.move(last.x + 2, last.y + 2);
      await expect.poll(() => panel.eval<boolean>(`!!${ROW('last-item')}?.classList.contains('picker-hover')`)).toBe(true);
      await panel.eval(WATCH);
      const start = Date.now();
      await app.mouse.click(last.x + 2, last.y + 2);
      await expect.poll(() => panel.eval<number>('window.__selectedAt'), { intervals: [20] }).toBeGreaterThan(0);
      return (await panel.eval<number>('window.__selectedAt')) - start;
    };
    for (let run = 1; run <= 3; run++) {
      const times: number[] = [];
      for (let i = 0; i < 9; i++) times.push(await pick());
      const measured = times.slice(2);
      console.log(`${fixture.name} pick far row run ${run}: median ${median(measured)} ms ${js(measured)}`);
    }
    panel.close();
  } finally {
    await context.close();
  }
});
