import fs from 'fs';
import path from 'path';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

const hookState = () => {
  const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  return hook
    ? { exists: true, prehook: hook.__au_devtools_prehook__, installed: hook.__au_devtools_installed__ ?? null, apps: hook.apps.length, hostTag: hook.apps[0]?.host?.tagName ?? null }
    : { exists: false };
};

test.describe('Main-world pre-hook', () => {
  test('manifest declares the pre-hook as a MAIN-world document_start script', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'dist', 'manifest.json'), 'utf8'));
    const entry = manifest.content_scripts.find((s: any) => s.js.includes('build/prehook.js'));
    expect(entry).toMatchObject({ world: 'MAIN', run_at: 'document_start', all_frames: true, matches: ['<all_urls>'] });
    expect(manifest.minimum_chrome_version).toBe('111');
  });

  test('hook global records the fixture app without DevTools', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/');
    await waitForAureliaDetection(page);

    expect(await page.evaluate(hookState)).toEqual({ exists: true, prehook: 1, installed: null, apps: 1, hostTag: 'APP' });
    await page.close();
  });

  test('records the app when Aurelia hides its element properties', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/?hideProp');
    await page.waitForSelector('h1');
    await waitForAureliaDetection(page);

    expect(await page.evaluate(() => '$aurelia' in document.querySelector('app')!)).toBe(false);
    expect(await page.evaluate(hookState)).toMatchObject({ exists: true, apps: 1 });
    await page.close();
  });

  for (const mode of ['global', 'meta', 'attr']) {
    test(`removes itself on ?optout=${mode}`, async ({ context }) => {
      const page = await context.newPage();
      await page.goto(`/?optout=${mode}`);
      await page.waitForLoadState('load');
      await page.waitForSelector('h1');

      expect(await page.evaluate(hookState)).toEqual({ exists: false });
      expect(await page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_DETECTION_STATE__)).toBe('disabled');
      await page.close();
    });
  }

  test('is silent and inert on a non-Aurelia page', async ({ context }) => {
    const page = await context.newPage();
    const messages: string[] = [];
    page.on('console', (msg) => messages.push(msg.text()));
    page.on('pageerror', (err) => messages.push(err.message));

    await page.goto('about:blank');
    await page.goto('/non-aurelia.html');
    await page.waitForLoadState('load');
    await page.waitForTimeout(500);

    expect(messages).toEqual([]);
    expect(await page.evaluate(hookState)).toMatchObject({ exists: true, apps: 0 });
    expect(await page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__ ?? null)).toBeNull();
    await page.close();
  });

  test('full hook attaches to the pre-hook and taps router events', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/');
    await waitForAureliaDetection(page);

    await page.evaluate(() => { (window as any).__prehookBefore = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__; });
    await injectHook(page);

    const attached = await page.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      return { same: hook === (window as any).__prehookBefore, installed: hook.__au_devtools_installed__, apps: hook.getApps() };
    });
    expect(attached).toEqual({ same: true, installed: true, apps: [{ version: 2, host: 'app', startedAt: expect.any(Number) }] });

    await page.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      hook.startInteractionRecording();
      (window as any).__fixtureEa.publish('au:router:navigation-end', {});
    });
    await expect
      .poll(() => page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getInteractionLog().map((e: any) => e.eventName)), { timeout: 1000 })
      .toContain('au:router:navigation-end');

    const di = await page.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const info = hook.getCustomElementInfo(document.querySelector('app'), false);
      return hook.getEnhancedDISnapshot(info.customElementInfo.instanceId ?? info.customElementInfo.key);
    });
    const rootCount = di.containerHierarchy.ancestors.at(-1)?.registrationCount ?? di.containerHierarchy.current.registrationCount;
    expect(di.unavailableReason).toBeUndefined();
    expect(di.availableServices.map((s: any) => s.name)).toContain('IEventAggregator');
    expect(rootCount).toBeGreaterThan(0);
    await page.close();
  });
});
