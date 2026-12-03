import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

const PROD_URL = 'http://localhost:4174/';

const hook = (app: Page, method: string, ...args: unknown[]) =>
  app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

async function openApp(context: BrowserContext) {
  const app = await context.newPage();
  await app.goto(PROD_URL);
  await waitForAureliaDetection(app);
  await injectHook(app);
  await expect(app.locator('.home-page')).toBeVisible();
  return app;
}

const channel = async (app: Page, name: string) => {
  const snapshot = (await hook(app, 'getMessagingSnapshot')) as any;
  return snapshot.apps[0].channels.find((c: any) => c.name === name);
};

test.describe('Messaging hook (production build)', () => {
  test('counter:changed is subscribed while the about page is attached and disposed after leaving for a user page, on every round trip', async ({ context }) => {
    const app = await openApp(context);
    for (let round = 0; round < 2; round++) {
      await app.click('.nav-about');
      await expect(app.locator('.about-page')).toBeVisible();
      await expect.poll(async () => (await channel(app, 'counter:changed'))?.count).toBe(1);
      await app.click('.nav-user');
      await expect(app.locator('.user-detail')).toBeVisible();
      await expect.poll(async () => (await channel(app, 'counter:changed'))?.count).toBe(0);
    }
    await app.close();
  });

  test('router channels are framework and opaque', async ({ context }) => {
    const app = await openApp(context);
    expect(await channel(app, 'au:router:navigation-end')).toMatchObject({ framework: true, opaque: true });
    expect(await hook(app, 'getMessagingListeners', 0, 'channel', 'au:router:navigation-end')).toEqual({ opaque: true, rows: [] });
    await app.close();
  });

  test('signal listeners carry kind, expression and the routed owner', async ({ context }) => {
    const app = await openApp(context);
    const snapshot = (await hook(app, 'getMessagingSnapshot')) as any;
    expect(snapshot.apps[0].signals).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'refresh' }), expect.objectContaining({ name: 'locale' })]));

    const refresh = (await hook(app, 'getMessagingListeners', 0, 'signal', 'refresh')) as any;
    expect(refresh.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ kind: 'text', label: "tick()&signal:'refresh'", ownerName: 'home-page', ownerId: expect.stringMatching(/^aui-\d+$/) }),
      expect.objectContaining({ kind: 'interp', ownerName: 'home-page' }),
    ]));
    const locale = (await hook(app, 'getMessagingListeners', 0, 'signal', 'locale')) as any;
    expect(locale.rows).toEqual([expect.objectContaining({ kind: 'vc', ownerName: 'home-page' })]);
    await app.close();
  });

  test('dispatchSignal refreshes the signalled text', async ({ context }) => {
    const app = await openApp(context);
    const before = await app.locator('.signal-tick').textContent();
    expect(await hook(app, 'dispatchSignal', 0, 'refresh')).toEqual({ ok: true });
    await expect.poll(() => app.locator('.signal-tick').textContent()).not.toBe(before);
    await app.close();
  });
});
