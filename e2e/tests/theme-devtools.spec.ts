import { test, expect, type BrowserContext } from '@playwright/test';
import { frontend, launchWithDevTools, showPanel } from '../helpers/devtools-cdp';

// Settings > Appearance > Theme changes while DevTools is open must reach the panel without reopening DevTools.

const SET_THEME = (theme: string) => `(async () => {
  const Common = await import('./core/common/common.js');
  const settings = Common.Settings.Settings.instance();
  const setting = ['ui-theme', 'uiTheme'].map((name) => { try { return settings.moduleSetting(name); } catch { return null; } }).find(Boolean);
  setting.set(${JSON.stringify(theme)});
  return true;
})()`;

test.describe('Theme in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('the panel follows a forced DevTools theme live', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${baseURL}/`);
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
    expect(await panel.eval<string>('typeof chrome.devtools.panels.setThemeChangeHandler')).toBe('function');

    const devtools = await frontend(port);
    await devtools.eval(SET_THEME('dark'));
    await expect.poll(() => panel.eval<string>('document.documentElement.className')).toBe('dark');
    await devtools.eval(SET_THEME('default'));
    await expect.poll(() => panel.eval<string>('document.documentElement.className')).toBe('light');
    devtools.close();
    panel.close();
  });
});
