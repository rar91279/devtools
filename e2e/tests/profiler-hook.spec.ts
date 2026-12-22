import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { ProfileSnapshotV3, WaterfallSpan } from '../../src/shared/types';

// The hook's profiler against real Aurelia 2: typed spans, activities and restore at Stop.
// Activity rules, caps and the cost while off are unit tests: tests/hook-profiler.spec.ts.

const hookCall = <T>(page: Page, method: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

const userDetailLoading = (page: Page) =>
  page.evaluate(() => {
    const vm = (document.querySelector('user-detail') as any).$au['au:resource:custom-element'].viewModel;
    return Object.getPrototypeOf(vm).loading.toString();
  });

const spansOf = (snap: ProfileSnapshotV3): WaterfallSpan[] => snap.activities.flatMap((activity) => activity.spans);

test.describe('Profiler hook on Aurelia 2', () => {
  test('records a navigation with its router hook, compile, render and activation spans and restores the hooks', async ({ context }) => {
    const app = await context.newPage();
    await app.goto('http://localhost:4192/');
    await waitForAureliaDetection(app);
    await injectHook(app);

    expect(await hookCall(app, 'startProfiling')).toEqual({ recording: true, activities: 0, spans: 0, truncated: false });
    await hookCall(app, 'routerLoad', 'users/1');
    await expect(app.locator('p.user-detail')).toHaveText('User 1');
    await expect(app.locator('home-page')).toHaveCount(0);
    const snap = await hookCall<ProfileSnapshotV3>(app, 'stopProfiling');

    expect(snap).toMatchObject({ version: 3, truncated: false, otherRequests: [] });
    expect(snap.timeOrigin).toBeGreaterThan(0);
    const navigation = snap.activities.find((activity) => activity.trigger.kind === 'navigation')!;
    expect(navigation.trigger.text).toBe('Navigation to /users/1');
    const spans = spansOf(snap);
    const nav = spans.find((span) => span.kind === 'navigation')!;
    expect(nav.label).toBe('/users/1');
    expect(spans.find((span) => span.kind === 'router-hook' && span.label === 'loading')).toMatchObject({ name: 'user-detail', parent: nav.id });
    expect(spans.find((span) => span.kind === 'router-hook' && span.label === 'canLoad')).toMatchObject({ name: 'user-detail' });
    expect(spans.filter((span) => span.kind === 'compile').map((span) => span.label)).toContain('user-detail template compiled');
    expect(spans.find((span) => span.kind === 'render' && span.name === 'user-detail')).toMatchObject({ label: 'user-detail rendered' });
    expect(spans.find((span) => span.kind === 'activate' && span.name === 'user-detail')).toBeTruthy();
    expect(spans.find((span) => span.kind === 'deactivate' && span.name === 'home-page')).toBeTruthy();
    for (const span of spans) expect(span.end).toBeGreaterThanOrEqual(span.start);

    expect(await userDetailLoading(app)).toContain('could not be loaded');
    expect(await hookCall(app, 'getProfilingStatus')).toEqual({ recording: false, activities: 0, spans: 0, truncated: false });
    await app.close();
  });

  test('records the user-detail fetch as a request owned by its loading hook and restores fetch', async ({ context }) => {
    const app = await context.newPage();
    await app.goto('http://localhost:4192/');
    await waitForAureliaDetection(app);
    await injectHook(app);

    await hookCall(app, 'startProfiling');
    await hookCall(app, 'routerLoad', 'users/1');
    await expect(app.locator('p.user-name')).toHaveText('Ada Lovelace');
    const snap = await hookCall<ProfileSnapshotV3>(app, 'stopProfiling');

    const navigation = snap.activities.find((activity) => activity.trigger.text === 'Navigation to /users/1')!;
    const request = navigation.spans.find((span) => span.kind === 'request')!;
    const loading = navigation.spans.find((span) => span.id === request.request?.by?.spanId)!;
    expect(request).toMatchObject({ label: 'GET /users/1.json', parent: loading.id, request: { method: 'GET', url: 'http://localhost:4192/users/1.json', status: 200, via: 'http-client', by: { how: 'in' } } });
    expect(loading).toMatchObject({ kind: 'router-hook', label: 'loading', name: 'user-detail' });
    expect(navigation.spans.filter((span) => span.kind === 'request')).toHaveLength(1);
    expect(request.request).toMatchObject({ endsAt: 'response-end', timing: { waitingForServer: expect.any(Number) } });
    expect(request.end).toBeGreaterThanOrEqual(request.start);
    expect(navigation.end).toBeGreaterThanOrEqual(request.end);
    expect(snap.otherRequests).toEqual([]);
    expect(await app.evaluate(() => window.fetch.toString())).toContain('[native code]');
    await app.close();
  });

  test('keeps a waiting binding hook and its activation in one activity', async ({ context }) => {
    const app = await context.newPage();
    await app.goto('http://localhost:4192/');
    await waitForAureliaDetection(app);
    await injectHook(app);

    await hookCall(app, 'startProfiling');
    await app.locator('.show-slow-btn').click();
    await expect.poll(() => hookCall<{ spans: number }>(app, 'getProfilingStatus').then((status) => status.spans)).toBeGreaterThan(0);
    // the measured wait: binding() must be pending longer than the 200 ms the test asserts below
    await app.waitForTimeout(300);
    await app.locator('.finish-loading-btn').click();
    await expect(app.locator('.slow-panel')).toHaveText('Slow panel loaded');
    const snap = await hookCall<ProfileSnapshotV3>(app, 'stopProfiling');

    const activity = snap.activities.find((a) => a.spans.some((span) => span.kind === 'hook' && span.label === 'binding' && span.name === 'slow-panel'))!;
    const binding = activity.spans.find((span) => span.kind === 'hook' && span.label === 'binding' && span.name === 'slow-panel')!;
    const activate = activity.spans.find((span) => span.id === binding.parent)!;
    expect(activate).toMatchObject({ kind: 'activate', name: 'slow-panel' });
    expect(binding.waiting).toBeGreaterThan(200);
    expect(activity.trigger.kind).toBe('event');
    await app.close();
  });
});
