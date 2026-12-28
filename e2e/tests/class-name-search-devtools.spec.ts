import { test, expect } from '@playwright/test';
import { connectSidebar, inspectInElements, launchWithDevTools, openPanelReady, type Cdp } from '../helpers/devtools-cdp';

const type = (selector: string, text: string) => `(() => {
  const input = document.querySelector(${JSON.stringify(selector)});
  input.focus();
  input.value = ${JSON.stringify(text)};
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
})()`;

const MARKS = `[...document.querySelectorAll('#panel-components [role=treeitem] mark')].map((m) => m.textContent)`;
const OPTIONS = `[...document.querySelectorAll('component-search [role=option]')].map((o) => o.textContent.replace(/\\s+/g, ' ').trim())`;

for (const { name, url } of [
  { name: 'Class name in Chrome', url: 'http://localhost:4192/' },
  { name: 'Aurelia 1 class name in Chrome', url: 'http://localhost:4175/' },
]) {
  test(`${name}: UserCard finds user-card in Components and in the Elements pane`, async () => {
    test.setTimeout(90_000);
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();

      const panel = await openPanelReady(port, app);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-components [role=treeitem]')`), { timeout: 15000 }).toBe(true);
      await panel.eval(type('#panel-components input[aria-label="Find component"]', 'UserCard'));
      await expect.poll(() => panel.eval<string[]>(MARKS), { timeout: 10000 }).toContain('user-card');
      panel.close();

      (await inspectInElements(port, 'user-card')).close();
      const sidebar: Cdp = await connectSidebar(port);
      // Chrome can load the pane's page once more right after it opened, and the text is gone with the first one
      const search = async () => {
        if ((await sidebar.eval<string | undefined>(`document.querySelector('component-search input')?.value`)) === '') await sidebar.eval(type('component-search input', 'UserCard'));
        return sidebar.eval<string[]>(OPTIONS);
      };
      await expect.poll(search, { timeout: 10000 }).toEqual(expect.arrayContaining(['user-card']));
      sidebar.close();
    } finally {
      await context.close();
    }
  });
}
