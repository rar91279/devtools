import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';

const tab = (panel: Page) => panel.locator('#panel-messaging');
const tree = (panel: Page) => tab(panel).getByRole('tree', { name: 'Channels and signals' });
const row = (panel: Page, name: string) => tree(panel).locator(`[role="treeitem"][aria-label^="${name},"], [role="treeitem"][aria-label="${name}"]`);
const live = (panel: Page) => panel.locator('.sr-only[role="status"]');
const listeners = (panel: Page) => tab(panel).locator('.messaging-listeners [role="option"]');
const messages = (panel: Page) => tab(panel).getByRole('listbox', { name: 'Messages, newest first' }).getByRole('option');

async function openSubscribers(context: Parameters<typeof openBridgedPanel>[0], extensionId: string, options: Parameters<typeof openBridgedPanel>[2] = {}) {
  const opened = await openBridgedPanel(context, extensionId, { tab: 'messaging', ...options });
  await opened.panel.evaluate(() => ((window as any).__vm.messagingTab.subTab = 'subscribers'));
  // Both views have a "Framework" button. The view changes a moment after subTab does, and a click that found the button of the Messages view would wait for that hidden one until the test ends
  await expect(tab(opened.panel).locator('#panel-messages')).toBeHidden();
  await expect(tab(opened.panel).locator('#panel-subscribers')).toBeVisible();
  return opened;
}

test.describe('Messaging tab (panel bridge)', () => {
  test("renders the groups and shows router channels only with Framework pressed", async ({ context, extensionId }) => {
    const { app, panel } = await openSubscribers(context, extensionId);
    for (const group of ['Channels in Root container', 'Message types', 'Signals']) await expect(row(panel, group)).toHaveCount(1);
    await expect(row(panel, 'Framework channels')).toHaveCount(0);
    await expect(tab(panel)).toContainText('Select a channel or signal to see who is listening.');
    const include = tab(panel).getByRole('button', { name: 'Framework', exact: true });
    await expect(include).toHaveAttribute('aria-pressed', 'false');
    await include.click();
    await expect(row(panel, 'Framework channels')).toHaveCount(1);
    await row(panel, 'Framework channels').locator('.disclosure').click();
    await expect(row(panel, 'au:router:navigation-end')).toHaveCount(1);
    await include.click();
    await expect(tree(panel).locator('[role="treeitem"][aria-label^="au:router:"]')).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('groups start with Framework channels collapsed, and a router channel explains why it has no rows', async ({ context, extensionId }) => {
    const { app, panel } = await openSubscribers(context, extensionId);
    await tab(panel).getByRole('button', { name: 'Framework', exact: true }).click();
    for (const group of ['Channels in Root container', 'Message types', 'Signals']) await expect(row(panel, group)).toHaveAttribute('aria-expanded', 'true');
    await expect(row(panel, 'Framework channels')).toHaveAttribute('aria-expanded', 'false');
    await expect(row(panel, 'Channels in Root container')).toHaveAttribute('title', 'Root container only');
    await expect(row(panel, 'au:router:navigation-end')).toHaveCount(0);

    await row(panel, 'Framework channels').locator('.disclosure').click();
    await row(panel, 'au:router:navigation-end').click();
    await expect(tab(panel)).toContainText(/\d+ subscribers? through the router's event wrapper\. They cannot be named, and Open in Sources would show router code\./);
    await expect(listeners(panel)).toHaveCount(0);
    await expect(tab(panel).getByRole('button', { name: /in Sources$/ })).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('the filter narrows to refresh and Dispatch updates the page', async ({ context, extensionId }) => {
    const { app, panel } = await openSubscribers(context, extensionId);
    await tab(panel).getByRole('searchbox', { name: 'Filter channels and signals' }).fill('refresh');
    await expect(row(panel, 'refresh')).toBeVisible();
    await expect(row(panel, 'wizard:step')).toBeHidden();
    await row(panel, 'refresh').click();
    await expect(listeners(panel).first()).toBeVisible();
    const before = await app.locator('.signal-tick').textContent();
    await tab(panel).getByRole('button', { name: 'Dispatch signal refresh' }).click();
    await expect(live(panel)).toHaveText('Dispatched refresh');
    await expect.poll(() => app.locator('.signal-tick').textContent()).not.toBe(before);
    await app.close();
    await panel.close();
  });

  test('the filter keeps only matching names and their ancestors, including framework names, and a second Escape moves to the tree', async ({ context, extensionId }) => {
    const { app, panel } = await openSubscribers(context, extensionId);
    await tab(panel).getByRole('button', { name: 'Framework', exact: true }).click();
    const filter = tab(panel).getByRole('searchbox', { name: 'Filter channels and signals' });
    const visibleLabels = () => tree(panel).locator('[role="treeitem"]:visible').evaluateAll((rows) => rows.map((el) => el.getAttribute('aria-label')!.split(',')[0]));
    await filter.fill('REFRESH');
    await expect.poll(visibleLabels).toEqual(['Signals', 'refresh']);
    await filter.fill('navigation-end');
    await expect(row(panel, 'au:router:navigation-end')).toBeVisible();
    await filter.fill('zzz');
    await expect(tab(panel)).toContainText('No channels or signals match "zzz".');
    await filter.press('Escape');
    await expect(filter).toHaveValue('');
    await filter.press('Escape');
    await expect(tree(panel).locator('[role="treeitem"]:focus')).toHaveCount(1);
    await app.close();
    await panel.close();
  });

  test('Refresh keeps the selected name and reloads its listeners', async ({ context, extensionId }) => {
    const { app, panel } = await openSubscribers(context, extensionId);
    await row(panel, 'refresh').click();
    await expect(listeners(panel).first()).toBeVisible();
    await panel.locator('footer[aria-label="Status"]').getByRole('button', { name: 'Refresh channels and signals' }).click();
    await expect(row(panel, 'refresh')).toHaveAttribute('aria-selected', 'true');
    await expect(listeners(panel).first()).toBeVisible();
    await app.close();
    await panel.close();
  });

  test('shortcuts do nothing while another tab is visible', async ({ context, extensionId }) => {
    const { app, panel } = await openSubscribers(context, extensionId);
    await row(panel, 'refresh').click();
    await listeners(panel).first().click();
    await panel.locator('#tab-timeline').click();
    const prevented = await panel.evaluate(() => {
      const seen: boolean[] = [];
      window.addEventListener('keydown', (e) => seen.push(e.defaultPrevented));
      for (const key of ['c', 'o', 'l']) document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, code: `Key${key.toUpperCase()}`, altKey: true, bubbles: true, cancelable: true }));
      return seen;
    });
    expect(prevented).toEqual([false, false, false]);
    await panel.keyboard.press('Alt+c');
    await panel.keyboard.press('Alt+o');
    await expect(panel.locator('#tab-timeline')).toHaveAttribute('aria-selected', 'true');
    await expect(live(panel)).not.toHaveText('Open in Sources needs DevTools');
    await app.close();
    await panel.close();
  });

  test('keyboard path from the tab list to the owner in Components', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'timeline' });
    await panel.locator('#tab-timeline').focus();
    await panel.keyboard.press('ArrowRight');
    await expect(panel.locator('#tab-messaging')).toHaveAttribute('aria-selected', 'true');
    await panel.locator('#tab-subscribers').click();
    await expect(row(panel, 'refresh')).toHaveCount(1);
    await panel.keyboard.press('Control+f');
    const filter = tab(panel).getByRole('searchbox', { name: 'Filter channels and signals' });
    await expect(filter).toBeFocused();
    await panel.keyboard.type('refresh');
    await panel.keyboard.press('Escape');
    await expect(filter).toHaveValue('');
    await panel.keyboard.press('Escape');
    for (let i = 0; i < 30; i++) {
      const label = await panel.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? '');
      if (label.startsWith('refresh,')) break;
      await panel.keyboard.press('ArrowDown');
    }
    await expect(row(panel, 'refresh')).toBeFocused();
    await panel.keyboard.press('Enter');
    await expect(panel.locator('.messaging-subscriber-detail')).toBeFocused();
    await panel.keyboard.press('Escape');
    await expect(row(panel, 'refresh')).toBeFocused();
    await panel.keyboard.press('Alt+Enter');
    await expect(listeners(panel).first()).toBeFocused();
    await panel.keyboard.press('Alt+c');
    await expect(panel.locator('#tab-components')).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('#panel-components [role="treeitem"][aria-selected="true"]')).toHaveAttribute('aria-label', /^home-page/);
    await expect(panel.locator('#panel-components [role="treeitem"][aria-selected="true"]')).toBeFocused();
    await app.close();
    await panel.close();
  });

  test('Alt+C works with focus on the tab bar, and Open in Sources needs DevTools', async ({ context, extensionId }) => {
    const { app, panel } = await openSubscribers(context, extensionId);
    await row(panel, 'wizard:step').click();
    await listeners(panel).first().click();
    await expect(tab(panel).getByRole('button', { name: /in Sources$/ })).not.toHaveAttribute('aria-disabled', 'true');
    await tree(panel).locator('[role="treeitem"][title="Class name in this build (may be minified)"], [role="treeitem"][title="Class names are minified in production builds"]').first().click();
    await listeners(panel).first().click();
    await tab(panel).getByRole('button', { name: /^Open .+ in Sources$/ }).click();
    await expect(live(panel)).toHaveText('Open in Sources needs DevTools');

    await row(panel, 'refresh').click();
    await listeners(panel).first().click();
    await panel.locator('#tab-messaging').focus();
    await panel.keyboard.press('Alt+c');
    await expect(panel.locator('#tab-components')).toHaveAttribute('aria-selected', 'true');
    await expect(panel.locator('#panel-components [role="treeitem"][aria-selected="true"]')).toHaveAttribute('aria-label', /^home-page/);
    await app.close();
    await panel.close();
  });

  test('380px keeps every action visible without horizontal scroll', async ({ context, extensionId }) => {
    const { app, panel } = await openSubscribers(context, extensionId, { width: 380 });
    await row(panel, 'refresh').click();
    await expect(tab(panel).getByRole('button', { name: 'Dispatch signal refresh' })).toBeVisible();
    await expect(tab(panel).getByRole('button', { name: 'More actions' })).toBeInViewport({ ratio: 1 });
    await expect(tab(panel).getByRole('button', { name: /^Select in Components(: .+)?$/ })).toBeVisible();
    await expect(tab(panel).getByRole('button', { name: 'Framework', exact: true })).toBeVisible();
    const sizes = await tab(panel).locator('.messaging-tab').evaluate((el) => ({ scroll: el.scrollWidth, client: el.clientWidth }));
    expect(sizes.scroll).toBeLessThanOrEqual(sizes.client);
    const page = await panel.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
    expect(page.scroll).toBeLessThanOrEqual(page.client);
    await app.close();
    await panel.close();
  });

  test('Messages logs a counter publish with its payload and the named subscriber', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'messaging' });
    await expect(panel.locator('#tab-messages')).toHaveAttribute('aria-selected', 'true');
    await clickInPage(app, '.nav-about');
    await expect(app.locator('.about-page')).toBeVisible();
    await clickInPage(app, 'counter .increment');
    const row = messages(panel).filter({ hasText: 'counter:changed' }).first();
    await expect(row).toBeVisible({ timeout: 5000 });
    await expect(row.locator('.messaging-preview')).toContainText('value: ');
    await expect(row.locator('.messaging-delivered')).toHaveText('1');
    await row.click();
    const detail = tab(panel).locator('.messaging-message-detail');
    await expect(detail.locator('.section-title', { hasText: 'Received by' })).toBeVisible();
    await expect(detail).not.toContainText('Delivered to');
    await expect(detail.locator('.messaging-delivered-row')).toHaveCount(1);
    await expect(detail.locator('.messaging-delivered-row')).toContainText('onCounterChanged');
    await expect(detail.locator('.messaging-delivered-row')).not.toContainText('anonymous');
    const pause = tab(panel).getByRole('button', { name: 'Pause', exact: true });
    await pause.click();
    await expect(tab(panel).getByRole('button', { name: 'Resume', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await clickInPage(app, 'counter .increment');
    // a check that a paused log adds no row: give a late row time to show
    await panel.waitForTimeout(1200);
    await expect(messages(panel).filter({ hasText: 'counter:changed' })).toHaveCount(1);
    await app.close();
    await panel.close();
  });

  test('Low and narrow: at 299 x 400 px the detail of a message is at least 96 px high, and Home makes the list 96 px', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'messaging' });
    await clickInPage(app, '.nav-about');
    await expect(app.locator('.about-page')).toBeVisible();
    await clickInPage(app, 'counter .increment');
    await messages(panel).filter({ hasText: 'counter:changed' }).first().click();
    const detail = tab(panel).locator('.messaging-message-detail');
    await expect(detail.locator('.section-title', { hasText: 'Received by' })).toBeVisible();

    await panel.setViewportSize({ width: 299, height: 400 });
    const separator = tab(panel).getByRole('separator', { name: 'Resize message list' });
    await expect(separator).toHaveAttribute('aria-orientation', 'horizontal');
    const height = (part: string) => tab(panel).locator(part).evaluate((el) => el.getBoundingClientRect().height);
    await expect.poll(() => height('.split-end')).toBeGreaterThanOrEqual(96);
    await separator.press('Home');
    await expect.poll(async () => Math.round(await height('.split-start'))).toBe(96);
    await app.close();
    await panel.close();
  });

  test('Ctrl+L clears the Messages view, but not while typing in the filter', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'messaging' });
    await clickInPage(app, '.nav-about');
    await expect(app.locator('.about-page')).toBeVisible();
    await clickInPage(app, 'counter .increment');
    await expect(messages(panel).filter({ hasText: 'counter:changed' }).first()).toBeVisible({ timeout: 5000 });
    await tab(panel).getByRole('searchbox', { name: 'Filter messages' }).focus();
    await panel.keyboard.press('Control+l');
    await expect(messages(panel).filter({ hasText: 'counter:changed' }).first()).toBeVisible();
    await messages(panel).first().click();
    await panel.keyboard.press('Control+l');
    await expect(messages(panel)).toHaveCount(0);
    await expect(live(panel)).toHaveText('Messages cleared');
    await app.close();
    await panel.close();
  });

  test('Publish… sends a JSON payload on a channel and Messages lists it', async ({ context, extensionId }) => {
    const { app, panel } = await openSubscribers(context, extensionId);
    await clickInPage(app, '.nav-about');
    await expect(app.locator('.about-page')).toBeVisible();
    await panel.locator('footer[aria-label="Status"]').getByRole('button', { name: 'Refresh channels and signals' }).click();
    await row(panel, 'counter:changed').click();
    await tab(panel).getByRole('button', { name: 'Publish a message on counter:changed' }).click();
    const payload = tab(panel).getByRole('textbox', { name: 'Payload (JSON)' });
    await expect(payload).toHaveValue('{}');
    await expect(payload).toBeFocused();
    await payload.fill('{value: 42}');
    await tab(panel).getByRole('button', { name: 'Publish', exact: true }).click();
    await expect(tab(panel).locator('.messaging-publish-error')).toContainText('Invalid JSON: ');
    await payload.fill('{"value": 42}');
    await payload.press('Control+Enter');
    await expect(live(panel)).toHaveText('Published on counter:changed');
    await expect(payload).toHaveCount(0);
    await panel.locator('#tab-messages').click();
    const published = messages(panel).filter({ hasText: 'counter:changed' }).first();
    await expect(published.locator('.messaging-preview')).toContainText('value: 42');
    await expect(published.locator('.messaging-delivered')).toHaveText('1');
    await app.close();
    await panel.close();
  });
});
