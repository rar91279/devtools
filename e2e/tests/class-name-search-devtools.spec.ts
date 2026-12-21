import { test, expect } from '@playwright/test';
import { connectSidebar, inspectInElements, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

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

      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-components [role=treeitem]')`), { timeout: 15000 }).toBe(true);
      await panel.eval(type('#panel-components input[aria-label="Find component"]', 'UserCard'));
      await expect.poll(() => panel.eval<string[]>(MARKS), { timeout: 10000 }).toContain('user-card');
      panel.close();

      (await inspectInElements(port, 'user-card')).close();
      const sidebar: Cdp = await connectSidebar(port);
      await sidebar.eval(type('component-search input', 'UserCard'));
      await expect.poll(() => sidebar.eval<string[]>(OPTIONS), { timeout: 10000 }).toEqual(expect.arrayContaining(['user-card']));
      sidebar.close();
    } finally {
      await context.close();
    }
  });
}
