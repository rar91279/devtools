import { test, expect } from '../helpers/extension-fixture';
import { waitForAureliaDetection, getDetectionState, waitForPageLoad, getTabPopup } from '../helpers/extension-utils';

test.describe('Aurelia Detection Flow', () => {
  test('Aurelia fixture app renders correctly', async ({ context }) => {
    const page = await context.newPage();

    page.on('console', msg => console.log('PAGE LOG:', msg.text()));
    page.on('pageerror', err => console.log('PAGE ERROR:', err.message));

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await page.waitForSelector('h1', { timeout: 15000 });
    const heading = await page.locator('h1').textContent();
    expect(heading).toBe('Aurelia 2 E2E Test App');

    await page.close();
  });

  test('Aurelia 2 app has $au property on custom element', async ({ context }) => {
    const page = await context.newPage();

    await page.goto('/');
    await waitForPageLoad(page);

    await expect.poll(() => page.evaluate(() => {
      const app = document.querySelector('app');
      return !!app && '$au' in app;
    })).toBe(true);

    await page.close();
  });

  test('Aurelia 2 bootstraps successfully', async ({ context }) => {
    const page = await context.newPage();

    await page.goto('/');
    await waitForPageLoad(page);

    const isBootstrapped = await page.evaluate(() => {
      const app = document.querySelector('app');
      return app && ('$au' in app || '$aurelia' in app);
    });

    expect(isBootstrapped).toBe(true);

    await page.close();
  });

  test('does not detect Aurelia on non-Aurelia page', async ({ context }) => {
    const page = await context.newPage();

    await page.goto('about:blank');
    // a check that nothing is detected: give a late detection time to show
    await page.waitForTimeout(1000);

    const state = await getDetectionState(page);
    expect(state.version).toBeNull();

    await page.close();
  });

  for (const query of ['', '?hideProp']) {
    test(`colours the toolbar popup for /${query} with DevTools closed`, async ({ context }) => {
      const page = await context.newPage();
      await page.goto(`/${query}`);

      await expect.poll(() => getTabPopup(context, page.url()), { timeout: 5000 }).toContain('popups/enabled-v2.html');
      expect(await page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__)).toBe(2);

      await page.close();
    });
  }

  test('detects an app that starts late without reload', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/?delayStart=2000');
    await page.waitForLoadState('load');

    expect(await getDetectionState(page)).toEqual({ version: null, state: null });
    expect(await getTabPopup(context, page.url())).toContain('popups/missing.html');

    await waitForAureliaDetection(page, 2, 10000);
    expect(await getDetectionState(page)).toEqual({ version: 2, state: 'detected' });
    await expect.poll(() => getTabPopup(context, page.url()), { timeout: 5000 }).toContain('popups/enabled-v2.html');

    await page.close();
  });

  for (const url of ['/?optout=global', '/non-aurelia.html']) {
    test(`keeps the grey popup on ${url}`, async ({ context }) => {
      const page = await context.newPage();
      await page.goto(url);
      await page.waitForLoadState('load');
      // a check that the popup stays grey: give a late detection time to show
      await page.waitForTimeout(1500);

      expect(await getTabPopup(context, page.url())).toContain('popups/missing.html');

      await page.close();
    });
  }
});
