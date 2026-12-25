import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { JOBS, MAX_CALLS, MAX_CHARACTERS } from '../helpers/agent-jobs';
import { runTool } from '../helpers/agent-tool';
import { launchWithDevTools, showPanel, waitForHook } from '../helpers/devtools-cdp';

// The shortest way to the answer of each debugging job; the printed numbers go into docs/team/agent-jobs-2026-12.md

test.describe('Debugging jobs of an agent', () => {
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
    for (const { fault, job, shows, lacks, solve, answer, gap } of JOBS) {
      const missing = gap?.version === version ? gap.missing : undefined;
      test(`job ${fault} "${job}" is ${missing ? 'not solved, a known gap,' : 'solved with few calls'} on Aurelia ${version}`, async () => {
        test.setTimeout(60_000);
        await app.goto(`${url}?fault=${fault}`);
        await expect(app.locator('h1')).toBeVisible();
        await waitForHook(app);
        let calls = 0;
        let characters = 0;
        let last = '';
        const attempt = async () => {
          calls = characters = 0;
          await solve({
            version,
            click: async (selector) => {
              await app.locator(selector).first().click();
              // the app may answer the click later, as a store or a route does
              await app.waitForTimeout(300);
            },
            // a page that hangs is told from a slow one only by waiting
            wait: (ms) => app.waitForTimeout(ms),
            tool: async (name, args) => {
              const result = await runTool(app, name, args);
              last = JSON.stringify(result);
              calls++;
              characters += last.length;
              return result;
            },
          });
        };
        await attempt();
        // Chrome can keep a removed component without a holder past one collection, as the guide says
        if (last.includes('No reason the extension can see')) await attempt();
        console.log(`Aurelia ${version} job ${fault} ${job}: ${calls} calls, ${characters} characters${missing ? `, NOT SOLVED: ${missing}` : ''}`);

        for (const words of answer(version)) expect(last).toMatch(words);
        if (shows) await expect(app.locator('body')).toContainText(shows);
        if (lacks) await expect(app.locator('body')).not.toContainText(lacks);
        expect(calls).toBeLessThanOrEqual(MAX_CALLS);
        expect(characters).toBeLessThanOrEqual(MAX_CHARACTERS);
      });
    }

    test(`without a fault aurelia_issues is empty and there is no Problems tab on Aurelia ${version}`, async () => {
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await waitForHook(app);
      expect((await runTool(app, 'aurelia_issues')).issues).toEqual([]);
      await expect.poll(() => panel.eval<boolean>(`!!document.getElementById('tab-components')`), { timeout: 10_000 }).toBe(true);
      expect(await panel.eval<boolean>(`!!document.getElementById('tab-problems')`)).toBe(false);
    });
  }
});
