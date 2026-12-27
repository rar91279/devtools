import { test, expect, type BrowserContext } from '@playwright/test';
import fs from 'fs';
import path from 'path';
import { launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// Real DevTools: on a page without Aurelia the panel's notice opens a saved profile, shows it in the Profiler alone,
// and Close profile goes back to the notice.

const PROFILE = fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'saved-profile.json'), 'utf8');
const NOTICE_TITLE = `document.querySelector('state-notice .notice-title')?.textContent.trim() ?? null`;
const TABS = `[...document.querySelectorAll('.panel-bar [role="tab"]')].map((tab) => tab.textContent.trim())`;
const ACTIVITIES = `[...document.querySelectorAll('[role="listbox"][aria-label="Activities"] .profiler-activity-text')].map((a) => a.textContent.trim())`;
const BUTTONS = `[...document.querySelectorAll('.profiler-toolbar button')].map((b) => (b.querySelector('.btn-text') ?? b).textContent.trim())`;
const clickButton = (name: string) => `[...document.querySelectorAll('button')].find((b) => b.textContent.trim() === ${JSON.stringify(name)}).click()`;
const chooseFile = (text: string, name: string) => `(() => {
  const input = document.querySelector('state-notice input[type="file"]');
  const files = new DataTransfer();
  files.items.add(new File([${JSON.stringify(text)}], ${JSON.stringify(name)}, { type: 'application/json' }));
  input.files = files.files;
  input.dispatchEvent(new Event('change'));
  return true;
})()`;

test.describe('Saved profile without an app in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Open a saved profile on a plain page lists its activities and Close profile returns to the notice', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/non-aurelia.html`);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<string | null>(NOTICE_TITLE), { timeout: 10000 }).toBe('No Aurelia app on this page yet');

    await panel.eval(chooseFile('nope', 'x.json'));
    await expect.poll(() => panel.eval<string | null>(`document.querySelector('state-notice [role="alert"]')?.textContent.trim() ?? null`)).toBe('This file is not an Aurelia DevTools profile.');

    await panel.eval(chooseFile(PROFILE, 'saved-profile.json'));
    await expect.poll(() => panel.eval<string[]>(ACTIVITIES), { timeout: 5000 }).toEqual(['All activities', 'click → increment()', 'Navigation to /users']);
    expect(await panel.eval<string[]>(TABS)).toEqual(['Profiler']);
    expect(await panel.eval<string[]>(BUTTONS)).toEqual(['Load', 'Compare…', 'Close profile', 'Waterfall', 'Ranked']);
    expect(await panel.eval<string>(`document.querySelector('.profiler-loaded [role="status"]').textContent.trim()`)).toMatch(/^Loaded from saved-profile.json/);

    // a file saved by an older version has everything the Ranked table shows
    await panel.eval(`(document.querySelector('#profiler-activity-all').click(), true)`);
    const ranked = `[...document.querySelectorAll('[aria-label="Ranked components"] [role="option"]')].map((o) => o.getAttribute('aria-label'))`;
    await expect.poll(async () => (await panel.eval<string[]>(ranked)).length).toBeGreaterThan(0);
    for (const name of await panel.eval<string[]>(ranked)) expect(name).toMatch(/^[\w-]+, \d+ instances?, total <?[\d.,]+ ms/);

    await panel.eval(clickButton('Close profile'));
    await expect.poll(() => panel.eval<string | null>(NOTICE_TITLE)).toBe('No Aurelia app on this page yet');
    expect(await panel.eval<string[]>(TABS)).toEqual([]);
    panel.close();
  });
});
