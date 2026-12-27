import fs from 'fs';
import path from 'path';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import '../helpers/node-location';
import { SidebarDebugHost } from '../../src/sidebar/sidebar-debug-host';
import type { Page } from '@playwright/test';

// Runs the real DevTools detection reply against the page, with inspectedWindow.eval bridged to page.evaluate.
async function detectionReply(page: Page) {
  (globalThis as any).chrome = {
    devtools: { inspectedWindow: { eval: (expr: string, cb: (r: unknown) => void) => { page.evaluate(expr).then(cb); } } },
  };
  try {
    return await new SidebarDebugHost().getDetectionState();
  } finally {
    delete (globalThis as any).chrome;
  }
}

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
    expect(manifest.minimum_chrome_version).toBe('151');
    expect(fs.statSync(path.join(__dirname, '..', '..', 'dist', 'build', 'prehook.js')).size).toBeLessThanOrEqual(4096);
  });

  test('sources use no au-started selectors and no private DI names', () => {
    const src = path.join(__dirname, '..', '..', 'src');
    // aurelia-dependency-injection (Aurelia 1) ships _resolvers unmangled, so only the v1 module may read it
    const read = (dir: string, skip: string[] = []) => fs.readdirSync(path.join(src, dir), { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && !skip.includes(e.name)).map((e) => fs.readFileSync(path.join(e.parentPath, e.name), 'utf8')).join('\n');

    expect(['detector', 'contentscript', 'devtools'].map((dir) => read(dir)).join('\n')).not.toContain('[au-started]');
    expect(read('hook', ['v1.ts'])).not.toMatch(/_resolvers?\b/);
  });

  test('hook global records the fixture app without DevTools', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/');
    await waitForAureliaDetection(page);

    expect(await page.evaluate(hookState)).toEqual({ exists: true, prehook: 1, installed: null, apps: 1, hostTag: 'APP' });
    expect(await page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.buffer.map((e: any) => e.kind))).toContain('app-started');
    await page.close();
  });

  test('detection reply reports the pre-hook on the fixture', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/');
    await waitForAureliaDetection(page);

    expect(await detectionReply(page)).toEqual({ state: 'detected', version: 2, hasPreHook: true, hookBuild: null });
    await page.close();
  });

  test('detection reply on an opted-out page is disabled without a pre-hook', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/?optout=meta');
    await page.waitForSelector('h1');

    expect(await detectionReply(page)).toEqual({ state: 'disabled', version: null, hasPreHook: false, hookBuild: null });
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
    await expect.poll(() => page.evaluate(hookState)).toMatchObject({ exists: true, apps: 0 });

    expect(messages).toEqual([]);
    expect(await page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_DETECTED_VERSION__ ?? null)).toBeNull();
    await page.close();
  });

  test('stands down on a non-Aurelia page 4 s after load', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/non-aurelia.html');
    await page.waitForLoadState('load');
    const patched = () => ({
      trap: !!Object.getOwnPropertyDescriptor(Object.prototype, 'eventLookup'),
      redux: (window as any).__REDUX_DEVTOOLS_EXTENSION__ !== undefined,
    });
    expect(await page.evaluate(patched)).toEqual({ trap: true, redux: true });
    await expect.poll(() => page.evaluate(patched), { timeout: 6000 }).toEqual({ trap: false, redux: false });
    expect(await page.evaluate(hookState)).toMatchObject({ exists: true, apps: 0 });
    await page.close();
  });

  test('full hook attaches to the pre-hook and records router channels in the timeline', async ({ context }) => {
    const page = await context.newPage();
    await page.goto('/');
    await waitForAureliaDetection(page);

    await page.evaluate(() => { (window as any).__prehookBefore = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__; });
    await injectHook(page);

    const attached = await page.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      return { same: hook === (window as any).__prehookBefore, installed: hook.__au_devtools_installed__, apps: hook.getApps() };
    });
    expect(attached).toEqual({ same: true, installed: expect.stringMatching(/^[0-9a-f]{8}$/), apps: [{ version: 2, host: 'app', startedAt: expect.any(Number), rootId: 'aui-1', router: true, stores: ['default'], plugins: [] }] });

    await page.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      hook.configureTimeline({ recording: true, layers: ['navigation'] });
      // The fixture's real router handles its own channels, so a real navigation publishes them
      (document.querySelector('a.nav-about') as HTMLElement).click();
    });
    await expect
      .poll(() => page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline().rows.map((r: any) => `${r.layer}:${r.title}`)), { timeout: 1000 })
      .toContain('navigation:Navigated to /about');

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
