import type { Locator, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';

// The Timeline's Save and Load stand in the toolbar or in More actions, the Profiler's Save, Load and Compare… always in More actions, and no control of the head lies over another

const FIXTURES = [
  { version: 2, url: '/' },
  { version: 1, url: 'http://localhost:4175/' },
];
const TABS = [
  { tab: 'timeline', record: 'Start recording', reload: 'Reload and record', clear: 'Clear timeline', files: ['Save', 'Load'], menuAt: [280, 360] },
  { tab: 'profiler', record: 'Record', reload: 'Reload and profile', clear: 'Clear', files: ['Save', 'Load', 'Compare…'], menuAt: [280, 360, 700, 1280] },
];

const shownButtons = (toolbar: Locator) =>
  toolbar.locator('button').evaluateAll((all) => all.filter((b) => b.checkVisibility()).map((b) => b.getAttribute('aria-label') ?? b.textContent!.replace(/\s+/g, ' ').trim()));

const overlaps = (panel: Page, tab: string) =>
  panel.locator(`#panel-${tab}`).evaluate((root) => {
    const controls = [...root.querySelectorAll('.pane-toolbar button, .timeline-layers button, search-row input')].filter((el) => el.checkVisibility());
    const name = (el: Element) => el.getAttribute('aria-label') ?? el.textContent!.trim();
    return controls.flatMap((a, i) =>
      controls.slice(i + 1).filter((b) => {
        const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
        return p.left < q.right - 0.5 && q.left < p.right - 0.5 && p.top < q.bottom - 0.5 && q.top < p.bottom - 0.5;
      }).map((b) => `${name(a)} / ${name(b)}`));
  });

for (const fixture of FIXTURES) {
  for (const { tab, record, reload, clear, files, menuAt } of TABS) {
    test(`${tab} toolbar on Aurelia ${fixture.version}: files stand in the toolbar or in More actions, once in the tab order`, async ({ context, extensionId }) => {
      const { app, panel } = await openBridgedPanel(context, extensionId, { ...fixture, tab });
      const root = panel.locator(`#panel-${tab}`);
      const toolbar = root.locator(`.${tab}-toolbar`);
      const toggle = toolbar.locator('.record-btn');
      await toggle.click();
      await expect(toggle).toHaveAttribute('aria-pressed', 'true');
      await clickInPage(app, 'counter button.increment');
      if (tab === 'timeline') await expect(root.getByRole('option').first()).toBeVisible();
      else await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getProfilingStatus().activities as number)).toBeGreaterThan(0);
      await toggle.click();
      await expect(root.getByRole('option').first()).toBeVisible();

      for (const width of [280, 360, 700, 1280]) {
        await panel.setViewportSize({ width, height: 420 });
        const inMenu = menuAt.includes(width);
        await expect(toolbar.getByRole('button', { name: 'More actions' })).toBeVisible({ visible: inMenu });
        const shown = await shownButtons(toolbar);
        expect(shown.slice(0, 3)).toEqual([record, reload, clear]);
        expect(shown.filter((name) => files.includes(name))).toEqual(inMenu ? [] : files);
        expect(await overlaps(panel, tab)).toEqual([]);
        expect(await toolbar.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        if (!inMenu) continue;

        await toolbar.getByRole('button', { name: clear, exact: true }).focus();
        await panel.keyboard.press('Tab');
        await expect(toolbar.getByRole('button', { name: 'More actions' })).toBeFocused();
        await panel.keyboard.press('Enter');
        await expect(toolbar.getByRole('menuitem')).toHaveText(files);
        await expect(toolbar.getByRole('menuitem').first()).toBeFocused();
        const menu = (await toolbar.getByRole('menu').boundingBox())!;
        expect(menu.x).toBeGreaterThanOrEqual(0);
        await panel.keyboard.press('Escape');
        await expect(toolbar.getByRole('menu')).toHaveCount(0);
        await expect(toolbar.getByRole('button', { name: 'More actions' })).toBeFocused();
      }

      await panel.setViewportSize({ width: 280, height: 720 });
      await toolbar.getByRole('button', { name: 'More actions' }).click();
      await expect(toolbar.getByRole('menuitem').first()).toBeFocused();
      const [download] = await Promise.all([panel.waitForEvent('download'), panel.keyboard.press('Enter')]);
      expect(download.suggestedFilename()).toMatch(new RegExp(`^aurelia-${tab === 'timeline' ? 'timeline' : 'profile'}-.+\\.json$`));
      await expect(toolbar.getByRole('button', { name: 'More actions' })).toBeFocused();
      await toolbar.getByRole('button', { name: 'More actions' }).click();
      await expect(toolbar.getByRole('menuitem').first()).toBeFocused();
      // asked for early: Chrome opens its own dialog when the key comes before Playwright listens
      const choosing = panel.waitForEvent('filechooser');
      await panel.keyboard.press('ArrowDown');
      await expect(toolbar.getByRole('menuitem').nth(1)).toBeFocused();
      await panel.keyboard.press('Enter');
      const chooser = await choosing;
      await chooser.setFiles((await download.path())!);
      await expect(root.locator(`.${tab}-loaded`)).toBeVisible();
      await app.close();
      await panel.close();
    });
  }
}

test('the Timeline hides Duration before Name falls below 12 letters', async ({ context, extensionId }) => {
  const { app, panel } = await openBridgedPanel(context, extensionId, { tab: 'timeline', width: 280 });
  const header = panel.locator('#panel-timeline .timeline-header');
  const duration = header.locator('.timeline-duration');
  const nameRoom = () =>
    header.locator('.timeline-title').evaluate((el) => {
      const probe = document.createElement('span');
      probe.textContent = '0'.repeat(12);
      el.append(probe);
      const needed = probe.getBoundingClientRect().width;
      probe.remove();
      return el.getBoundingClientRect().width - needed;
    });
  const toggleColumn = async (name: string) => {
    await header.getByRole('button', { name: 'Columns', exact: true }).click();
    await header.getByRole('menuitemcheckbox', { name, exact: true }).click();
  };
  for (const [width, shown] of [[280, false], [360, true], [480, false], [600, true]] as const) {
    await panel.setViewportSize({ width, height: 720 });
    await expect(duration).toBeVisible({ visible: shown });
    expect(await nameRoom()).toBeGreaterThanOrEqual(0);
  }

  await panel.setViewportSize({ width: 480, height: 720 });
  await expect(duration).toBeHidden();
  await toggleColumn('Component');
  await expect(duration).toBeVisible();
  expect(await nameRoom()).toBeGreaterThanOrEqual(0);
  await toggleColumn('Duration');
  await expect(duration).toBeHidden();
  await toggleColumn('Duration');
  await expect(duration).toBeVisible();
  await app.close();
  await panel.close();
});
