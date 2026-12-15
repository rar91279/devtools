import { test, expect } from '@playwright/test';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// Opt-in (TREE_MEASURE=1): on the v2 index.html (no iframes) the add-user button changes the tree READS times; prints the
// panel's inspectedWindow.eval calls per tree read and the median time from the click to the new user-card row.
// Run it on two builds in turn to compare them (round-42-leftovers D7).

const READS = 20;
const CARDS = `[...document.querySelectorAll('#panel-components [role=treeitem]')].filter((r) => r.querySelector('.node-name').textContent.trim() === 'user-card').length`;
const COUNT_EVALS = `(() => {
  const devtools = chrome.devtools.inspectedWindow;
  const eval_ = devtools.eval;
  globalThis.__evals = 0;
  devtools.eval = function (...args) { globalThis.__evals++; return eval_.apply(this, args); };
  return true;
})()`;

test.skip(!process.env.TREE_MEASURE, 'TREE_MEASURE=1 runs the tree read measurement');

test('tree read cost on a page without iframes', async () => {
  test.setTimeout(120000);
  const { context, port } = await launchWithDevTools();
  const app = context.pages()[0] ?? (await context.newPage());
  await app.goto('http://localhost:4192/');
  await expect(app.locator('user-card').nth(1)).toBeVisible();
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<number>(CARDS), { timeout: 15000 }).toBeGreaterThan(1);
  await panel.eval(COUNT_EVALS);
  const times: number[] = [];
  const evals: number[] = [];
  for (let i = 0; i < READS; i++) {
    const before = await panel.eval<number>(CARDS);
    await new Promise((resolve) => setTimeout(resolve, 600));
    await panel.eval('(globalThis.__evals = 0, true)');
    const start = Date.now();
    await app.click('.add-user-btn');
    await expect.poll(() => panel.eval<number>(CARDS), { timeout: 10000, intervals: [5] }).toBe(before + 1);
    times.push(Date.now() - start);
    // Reads that follow the row (update counts, a second tree-changed) land inside this window too
    await new Promise((resolve) => setTimeout(resolve, 400));
    evals.push(await panel.eval<number>('globalThis.__evals'));
  }
  const median = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
  console.log(`TREE_MEASURE evals per read median ${median(evals)} (${evals.join(',')}); click to row median ${median(times)} ms (${times.join(',')})`);
  panel.close();
  await context.close();
});
